import json
import uuid
from datetime import datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import PositionGuard
from app.schemas.position import (
    CreatePositionRequest,
    ClosePositionRequest,
    EntryHorizonSnapshot,
    PositionResponse,
    ClosedPositionItem,
    PositionHistoryResponse,
)
from app.services.exit_guard import evaluate_position_exit_guard
from app.services.forecast_engine import compute_calibrated_forecast
from app.services.market_provider import market_provider

router = APIRouter(prefix="/positions", tags=["Position Exit Guard"])


def _parse_horizon_json(raw: Optional[str]) -> Optional[EntryHorizonSnapshot]:
    if not raw:
        return None
    try:
        data = json.loads(raw)
        if not isinstance(data, dict):
            return None
        return EntryHorizonSnapshot(
            direction=str(data.get("direction", "SIDEWAYS")),
            target_price=float(data.get("target_price", 0.0)),
            expected_change_pct=float(data.get("expected_change_pct", 0.0)),
            confidence_pct=float(data.get("confidence_pct", 50.0)),
            target_time=data.get("target_time"),
            badge_tag=data.get("badge_tag") or data.get("tag"),
            tag=data.get("tag") or data.get("badge_tag"),
        )
    except Exception:
        return None


def _extract_entry_horizons(pos: PositionGuard) -> Optional[Dict[str, EntryHorizonSnapshot]]:
    mapping = {
        "5m": _parse_horizon_json(pos.entry_horizon_5m),
        "15m": _parse_horizon_json(pos.entry_horizon_15m),
        "30m": _parse_horizon_json(pos.entry_horizon_30m),
        "60m": _parse_horizon_json(pos.entry_horizon_60m),
    }
    valid = {k: v for k, v in mapping.items() if v is not None}
    return valid if valid else None


def _verify_ai_direction(
    pos: PositionGuard, horizons: Optional[Dict[str, EntryHorizonSnapshot]]
) -> Optional[bool]:
    """Checks whether the actual exit move matched the AI forecast direction captured at entry."""
    if pos.exit_price is None or pos.entry_price <= 0 or not horizons:
        return None

    diff = float(pos.exit_price) - float(pos.entry_price)
    if diff > 0:
        actual_dir = "UP"
    elif diff < 0:
        actual_dir = "DOWN"
    else:
        actual_dir = "SIDEWAYS"

    move_abs_pct = abs(diff / float(pos.entry_price)) * 100.0

    # Determine representative AI direction across saved entry horizons
    up_votes = sum(1 for h in horizons.values() if h.direction == "UP")
    down_votes = sum(1 for h in horizons.values() if h.direction == "DOWN")
    sideways_votes = sum(1 for h in horizons.values() if h.direction == "SIDEWAYS")

    if up_votes > down_votes:
        predicted_dir = "UP"
    elif down_votes > up_votes:
        predicted_dir = "DOWN"
    elif sideways_votes > 0:
        predicted_dir = "SIDEWAYS"
    elif pos.entry_mtf_bias in ("UP", "DOWN"):
        predicted_dir = pos.entry_mtf_bias
    else:
        predicted_dir = "SIDEWAYS"

    if predicted_dir == "SIDEWAYS":
        if move_abs_pct <= 0.25:
            return True
        return bool((pos.realized_pnl or 0.0) > 0 and pos.entry_mtf_bias == actual_dir)

    if actual_dir == predicted_dir:
        return True

    # Also treat as verified if any of the intraday horizons (15m/30m/60m/5m) specifically aligned with move
    # AND the trade finished profitably in the trade side direction
    if (pos.realized_pnl or 0.0) > 0 and any(h.direction == actual_dir for h in horizons.values()):
        return True

    return False


def _capture_entry_forecast_snapshot(symbol: str, entry_price: float) -> Dict[str, Optional[object]]:
    """Computes live 4-horizon AI forecast (5m, 15m, 30m, 60m) at the moment of position start."""
    result: Dict[str, Optional[object]] = {
        "5m": None,
        "15m": None,
        "30m": None,
        "60m": None,
        "mtf_bias": None,
        "rvol": None,
    }
    try:
        full_data = market_provider.get_candles_full(symbol, interval="5m", count=250)
        candles = full_data.get("candles", []) if isinstance(full_data, dict) else []
        chg_pct = full_data.get("change_pct") if isinstance(full_data, dict) else None
        anchor_ts = candles[-1]["timestamp"] if candles else ""

        fc = compute_calibrated_forecast(
            symbol=symbol,
            anchor_timestamp=anchor_ts,
            price=float(entry_price),
            candles=candles,
            session_change_pct=chg_pct,
            interval="5m",
            respect_live_market_close=True,
        )

        result["mtf_bias"] = fc.get("mtf_1h_bias")
        result["rvol"] = fc.get("rvol")

        key_map = {"5m": "5m", "15m": "15m", "30m": "30m", "1h": "60m", "60m": "60m"}
        for h in fc.get("horizons", []):
            h_key = key_map.get(str(h.get("horizon_key", "")).lower())
            if not h_key:
                mins = h.get("minutes")
                if mins in (5, 15, 30, 60):
                    h_key = f"{mins}m"
            if h_key in ("5m", "15m", "30m", "60m"):
                tag_val = h.get("tag") or h.get("badge_tag")
                payload = {
                    "direction": h.get("direction", "SIDEWAYS"),
                    "target_price": round(float(h.get("target_price", entry_price)), 2),
                    "expected_change_pct": round(float(h.get("move_pct", 0.0)), 2),
                    "confidence_pct": round(float(h.get("confidence_pct", 50.0)), 1),
                    "target_time": h.get("target_time"),
                    "badge_tag": tag_val,
                    "tag": tag_val,
                }
                result[h_key] = json.dumps(payload)
    except Exception as e:
        print(f"[PositionsAPI] Entry forecast snapshot error for {symbol}: {e}")

    return result


def _build_active_response(pos: PositionGuard) -> PositionResponse:
    eval_res = evaluate_position_exit_guard(
        pos.id, pos.symbol, pos.side, pos.entry_price, pos.quantity
    )
    return PositionResponse(
        id=pos.id,
        symbol=pos.symbol,
        side=pos.side,
        entry_price=pos.entry_price,
        quantity=pos.quantity,
        is_active=pos.is_active,
        started_at=pos.started_at,
        closed_at=pos.closed_at,
        exit_price=pos.exit_price,
        realized_pnl=pos.realized_pnl,
        pnl_pct=pos.pnl_pct,
        current_price=eval_res["current_price"],
        current_pnl=eval_res["current_pnl"],
        current_pnl_pct=eval_res["current_pnl_pct"],
        exhaustion_score=eval_res["exhaustion_score"],
        exit_urgency=eval_res["exit_urgency"],
        exit_alert_triggered=eval_res["exit_alert_triggered"],
        exit_reason=eval_res["exit_reason"],
        entered_at=pos.started_at,
        status="OPEN" if pos.is_active else "CLOSED",
        entry_horizons=_extract_entry_horizons(pos),
        entry_mtf_bias=pos.entry_mtf_bias,
        entry_rvol=pos.entry_rvol,
    )


def _build_closed_item(pos: PositionGuard) -> ClosedPositionItem:
    horizons = _extract_entry_horizons(pos)
    return ClosedPositionItem(
        id=pos.id,
        symbol=pos.symbol,
        side=pos.side,
        entry_price=pos.entry_price,
        quantity=pos.quantity,
        is_active=pos.is_active,
        started_at=pos.started_at,
        closed_at=pos.closed_at,
        exit_price=pos.exit_price,
        realized_pnl=round(float(pos.realized_pnl or 0.0), 2),
        pnl_pct=round(float(pos.pnl_pct or 0.0), 2),
        entry_horizons=horizons,
        entry_mtf_bias=pos.entry_mtf_bias,
        entry_rvol=pos.entry_rvol,
        ai_direction_verified=_verify_ai_direction(pos, horizons),
    )


def _create_guard(req: CreatePositionRequest, db: Session) -> PositionResponse:
    clean_symbol = req.symbol.strip()
    clean_entry = round(float(req.entry_price), 2)
    snapshot = _capture_entry_forecast_snapshot(clean_symbol, clean_entry)

    pos = PositionGuard(
        id=str(uuid.uuid4()),
        symbol=clean_symbol,
        side=req.side.upper(),
        entry_price=clean_entry,
        quantity=int(req.quantity),
        is_active=True,
        started_at=datetime.utcnow(),
        entry_horizon_5m=snapshot["5m"],      # type: ignore[arg-type]
        entry_horizon_15m=snapshot["15m"],    # type: ignore[arg-type]
        entry_horizon_30m=snapshot["30m"],    # type: ignore[arg-type]
        entry_horizon_60m=snapshot["60m"],    # type: ignore[arg-type]
        entry_mtf_bias=snapshot["mtf_bias"],  # type: ignore[arg-type]
        entry_rvol=snapshot["rvol"],          # type: ignore[arg-type]
    )
    db.add(pos)
    db.commit()
    db.refresh(pos)
    return _build_active_response(pos)


def _close_guard(position_id: str, exit_price_override: Optional[float], db: Session) -> ClosedPositionItem:
    pos = db.query(PositionGuard).filter(PositionGuard.id == position_id).first()
    if not pos:
        raise HTTPException(status_code=404, detail="Position not found")

    if pos.is_active:
        resolved_exit = float(exit_price_override) if (exit_price_override and exit_price_override > 0) else 0.0
        if resolved_exit <= 0:
            try:
                quote = market_provider.get_quote(pos.symbol)
                resolved_exit = float(quote.get("spot_price", 0.0)) if quote else 0.0
            except Exception:
                resolved_exit = 0.0
        if resolved_exit <= 0:
            try:
                candles = market_provider.get_candles(pos.symbol, interval="5m", count=5)
                if candles:
                    resolved_exit = float(candles[-1]["close"])
            except Exception:
                resolved_exit = 0.0
        if resolved_exit <= 0:
            resolved_exit = pos.entry_price

        delta = (resolved_exit - pos.entry_price) if pos.side == "LONG" else (pos.entry_price - resolved_exit)
        realized_pnl = round(delta * pos.quantity, 2)
        pnl_pct = round((delta / pos.entry_price) * 100.0, 2) if pos.entry_price > 0 else 0.0

        pos.is_active = False
        pos.closed_at = datetime.utcnow()
        pos.exit_price = round(resolved_exit, 2)
        pos.realized_pnl = realized_pnl
        pos.pnl_pct = pnl_pct
        db.commit()
        db.refresh(pos)

    return _build_closed_item(pos)


@router.get("", response_model=List[PositionResponse])
@router.get("/active", response_model=List[PositionResponse])
def get_active_positions(db: Session = Depends(get_db)):
    positions = (
        db.query(PositionGuard)
        .filter(PositionGuard.is_active == True)  # noqa: E712
        .order_by(PositionGuard.started_at.desc())
        .all()
    )
    return [_build_active_response(pos) for pos in positions]


@router.post("/start", response_model=PositionResponse)
def start_position_guard(req: CreatePositionRequest, db: Session = Depends(get_db)):
    return _create_guard(req, db)


@router.post("", response_model=PositionResponse)
def log_position(req: CreatePositionRequest, db: Session = Depends(get_db)):
    return _create_guard(req, db)


@router.post("/{position_id}/close", response_model=ClosedPositionItem)
def close_position_guard(
    position_id: str,
    req: Optional[ClosePositionRequest] = Body(default=None),
    db: Session = Depends(get_db),
):
    return _close_guard(position_id, req.exit_price if req else None, db)


@router.delete("/{position_id}")
def close_position_legacy(position_id: str, db: Session = Depends(get_db)):
    closed = _close_guard(position_id, None, db)
    return {"status": "SUCCESS", "message": f"Position {position_id} closed", "trade": closed}


@router.get("/history", response_model=PositionHistoryResponse)
def get_position_history(db: Session = Depends(get_db)):
    closed_positions = (
        db.query(PositionGuard)
        .filter(PositionGuard.is_active == False)  # noqa: E712
        .order_by(PositionGuard.closed_at.desc())
        .all()
    )

    total_trades = len(closed_positions)
    winning_trades = sum(1 for p in closed_positions if (p.realized_pnl or 0.0) > 0)
    losing_trades = sum(1 for p in closed_positions if (p.realized_pnl or 0.0) < 0)
    win_rate_pct = round((winning_trades / total_trades) * 100.0, 1) if total_trades > 0 else 0.0
    total_realized_pnl = round(sum(float(p.realized_pnl or 0.0) for p in closed_positions), 2)
    avg_pnl_pct = round(sum(float(p.pnl_pct or 0.0) for p in closed_positions) / total_trades, 2) if total_trades > 0 else 0.0

    trades = [_build_closed_item(p) for p in closed_positions]

    return PositionHistoryResponse(
        total_trades=total_trades,
        winning_trades=winning_trades,
        losing_trades=losing_trades,
        win_rate_pct=win_rate_pct,
        total_realized_pnl=total_realized_pnl,
        avg_pnl_pct=avg_pnl_pct,
        trades=trades,
    )

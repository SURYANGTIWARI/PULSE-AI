import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.prediction import PredictionRecord
from app.schemas.forecast import TapForecastRequest, ForecastResponse
from app.services.market_provider import market_provider, resolve_symbol
from app.services.forecast_engine import compute_calibrated_forecast
from app.ml.inference import run_tap_ml_inference

router = APIRouter(prefix="/forecast", tags=["Forecast Engine"])

@router.post("/tap", response_model=ForecastResponse)
def tap_to_forecast(req: TapForecastRequest, db: Session = Depends(get_db)):
    resolved_symbol = resolve_symbol(req.symbol)
    # If historical candles were not provided in request, fetch from market provider
    candles = req.historical_candles
    if not candles or len(candles) < 15:
        candles = market_provider.get_candles(resolved_symbol, interval="5m", count=150)

    try:
        inf = run_tap_ml_inference(
            symbol=resolved_symbol,
            anchor_timestamp=req.candle_timestamp,
            price=req.price,
            candles=candles
        )
        if not inf.get("horizons"):
            cal = compute_calibrated_forecast(
                symbol=resolved_symbol,
                anchor_timestamp=req.candle_timestamp,
                price=req.price,
                candles=candles,
                respect_live_market_close=not bool(inf.get("is_historical_replay", False)),
            )
            inf["horizons"] = cal.get("horizons")
            inf["rvol"] = cal.get("rvol")
            inf["mtf_1h_bias"] = cal.get("mtf_1h_bias")
            inf["high_volatility_window"] = cal.get("high_volatility_window", False)
            inf["volatility_window_label"] = cal.get("volatility_window_label")
    except Exception as e:
        print(f"ML inference error: {e}, using calibrated statistical forecast")
        inf = compute_calibrated_forecast(
            symbol=resolved_symbol,
            anchor_timestamp=req.candle_timestamp,
            price=req.price,
            candles=candles,
            respect_live_market_close=True,
        )
        inf["is_historical_replay"] = False
        inf["historical_actual"] = None

    record_id = str(uuid.uuid4())
    cone = inf["trajectory_cone"]
    upper_target = cone[1]["upper"] if len(cone) > 1 else req.price * 1.01
    median_target = cone[1]["median"] if len(cone) > 1 else req.price
    lower_stop = cone[1]["lower"] if len(cone) > 1 else req.price * 0.99

    # Save auditable record to database
    db_record = PredictionRecord(
        id=record_id,
        symbol=resolved_symbol,
        anchor_timestamp=req.candle_timestamp,
        entry_price=req.price,
        direction=inf["direction"],
        prob_up=inf["prob_up"],
        prob_neutral=inf["prob_neutral"],
        prob_down=inf["prob_down"],
        upper_target=upper_target,
        median_target=median_target,
        lower_stop=lower_stop,
        expected_movement_pct=inf["expected_movement_pct"],
        risk_level=inf["risk_level"],
        model_agreement=inf["model_agreement"],
        contributing_factors=inf["contributing_factors"],
        is_historical_replay=inf["is_historical_replay"],
        status="PENDING" if not inf["historical_actual"] else ("CORRECT" if inf["historical_actual"]["was_correct"] else "INCORRECT"),
        realized_delta_pct=inf["historical_actual"]["realized_delta_pct"] if inf["historical_actual"] else None
    )
    db.add(db_record)
    db.commit()

    return ForecastResponse(
        id=record_id,
        symbol=req.symbol,
        anchor_timestamp=req.candle_timestamp,
        direction=inf["direction"],
        confidence_pct=inf["confidence_pct"],
        prob_up=inf["prob_up"],
        prob_neutral=inf["prob_neutral"],
        prob_down=inf["prob_down"],
        drop_risk_score=inf.get("drop_risk_score"),
        model_agreement=inf["model_agreement"],
        risk_level=inf["risk_level"],
        expected_movement_pct=inf["expected_movement_pct"],
        trajectory_cone=inf["trajectory_cone"],
        horizons=inf.get("horizons"),
        rvol=inf.get("rvol"),
        mtf_1h_bias=inf.get("mtf_1h_bias"),
        high_volatility_window=inf.get("high_volatility_window", False),
        volatility_window_label=inf.get("volatility_window_label"),
        contributing_factors=inf["contributing_factors"],
        upper_target=inf.get("upper_target", upper_target),
        expected_median=inf.get("expected_median", median_target),
        risk_lower=inf.get("risk_lower", lower_stop),
        is_historical_replay=inf["is_historical_replay"],
        historical_actual=inf["historical_actual"]
    )

@router.get("/history")
def get_prediction_history(limit: int = 25, db: Session = Depends(get_db)):
    records = db.query(PredictionRecord).order_by(PredictionRecord.created_at.desc()).limit(limit).all()
    return records

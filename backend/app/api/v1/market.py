from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
from app.services.market_provider import market_provider, check_indian_market_status, get_ist_now, resolve_symbol
from app.schemas.market import InstrumentSchema, MarketDataResponse, CandleSchema

router = APIRouter(prefix="/market", tags=["Market Data"])

@router.get("/status")
def get_market_status():
    is_open, status_str = check_indian_market_status()
    now_ist = get_ist_now()
    return {
        "is_market_open": is_open,
        "session_status": status_str,
        "ist_time": now_ist.strftime("%Y-%m-%d %H:%M:%S IST"),
        "market_hours": "09:15 - 15:30 IST (Mon - Fri)",
        "disclaimer": "Probabilistic AI analytics for educational & paper-trading evaluation only. Not SEBI-registered investment advice."
    }

@router.get("/overview", response_model=List[InstrumentSchema])
@router.get("/instruments", response_model=List[InstrumentSchema])
def get_instruments():
    return market_provider.get_instruments()

@router.get("/search")
def search_instruments(
    q: str = Query("", description="Search term for ticker, symbol or company name"),
    limit: int = Query(30, ge=1, le=100),
    category: Optional[str] = Query(None, description="Filter category: indices, large_cap, mid_cap, etc.")
):
    return market_provider.search_instruments(q=q, limit=limit, category=category)

def _build_market_data_response(raw_symbol: str, interval: str, count: int) -> MarketDataResponse:
    full_data = market_provider.get_candles_full(raw_symbol, interval=interval, count=count)
    candles = full_data.get("candles", [])
    if not candles:
        candles = market_provider._load_fallback_continuous_candles(full_data.get("symbol", raw_symbol), count=count, interval=interval)

    is_open, status_str = check_indian_market_status()

    return MarketDataResponse(
        symbol=full_data["symbol"],
        display_name=full_data.get("display_name", full_data["symbol"]),
        interval=interval,
        effective_interval=full_data.get("effective_interval", interval.upper()),
        fallback_reason=full_data.get("fallback_reason"),
        data_source_type="REAL_NSE_EXCHANGE",
        is_market_open=is_open,
        session_status=status_str,
        ref_spot_price=full_data["ref_spot_price"],
        change=full_data.get("change"),
        change_pct=full_data["change_pct"],
        previous_close=full_data.get("previous_close"),
        candles=[CandleSchema(**c) for c in candles],
        forecast=full_data.get("forecast")
    )

@router.get("/candles", response_model=MarketDataResponse)
def get_candles_query(
    symbol: str = Query("^NSEI"),
    interval: str = Query("5m"),
    timeframe: Optional[str] = Query(None),
    count: int = Query(250, ge=10, le=1000)
):
    actual_interval = timeframe if timeframe else interval
    return _build_market_data_response(symbol, actual_interval, count)

@router.get("/{symbol:path}/candles", response_model=MarketDataResponse)
def get_symbol_candles_path(
    symbol: str,
    interval: str = Query("5m"),
    timeframe: Optional[str] = Query(None),
    count: int = Query(250, ge=10, le=1000)
):
    actual_interval = timeframe if timeframe else interval
    return _build_market_data_response(symbol, actual_interval, count)

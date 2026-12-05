from pydantic import BaseModel
from typing import List, Optional, Union

class CandleSchema(BaseModel):
    timestamp: str                         # e.g., "2026-11-28 14:35:00 IST"
    time: Union[int, str]                  # Unix timestamp in seconds (for intraday) or "YYYY-MM-DD" (for daily)
    open: float
    high: float
    low: float
    close: float
    volume: float

class InstrumentSchema(BaseModel):
    symbol: str
    display_name: str
    sector: str
    asset_type: str
    last_price: Optional[float] = None
    change_pct: Optional[float] = None
    session_status: Optional[str] = "MARKET CLOSED"

class MarketDataResponse(BaseModel):
    symbol: str
    display_name: str
    interval: str
    effective_interval: Optional[str] = None
    fallback_reason: Optional[str] = None
    data_source_type: str = "REAL_NSE_EXCHANGE"
    is_market_open: bool = False
    session_status: str = "MARKET CLOSED"
    ref_spot_price: float
    change: Optional[float] = None
    change_pct: float
    previous_close: Optional[float] = None
    candles: List[CandleSchema]
    forecast: Optional[dict] = None

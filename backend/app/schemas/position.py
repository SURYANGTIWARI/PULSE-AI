from pydantic import BaseModel, Field
from typing import Optional, List, Dict
from datetime import datetime


class CreatePositionRequest(BaseModel):
    symbol: str
    side: str = Field("LONG", pattern="^(LONG|SHORT|long|short)$")
    entry_price: float = Field(..., gt=0)
    quantity: int = Field(1, ge=1)


class ClosePositionRequest(BaseModel):
    exit_price: Optional[float] = None


class EntryHorizonSnapshot(BaseModel):
    direction: str
    target_price: float
    expected_change_pct: float
    confidence_pct: float
    target_time: Optional[str] = None
    badge_tag: Optional[str] = None
    tag: Optional[str] = None


class PositionResponse(BaseModel):
    id: str
    symbol: str
    side: str
    entry_price: float
    quantity: int
    is_active: bool = True
    started_at: datetime
    closed_at: Optional[datetime] = None
    exit_price: Optional[float] = None
    realized_pnl: Optional[float] = None
    pnl_pct: Optional[float] = None
    current_price: float
    current_pnl: float
    current_pnl_pct: float
    exhaustion_score: float            # 0 to 100
    exit_urgency: str                  # NORMAL | CAUTION | OPTIMAL_EXIT_WINDOW
    exit_alert_triggered: bool
    exit_reason: Optional[str] = None
    entered_at: datetime
    status: str
    entry_horizons: Optional[Dict[str, EntryHorizonSnapshot]] = None
    entry_mtf_bias: Optional[str] = None
    entry_rvol: Optional[float] = None


class ClosedPositionItem(BaseModel):
    id: str
    symbol: str
    side: str
    entry_price: float
    quantity: int
    is_active: bool = False
    started_at: datetime
    closed_at: Optional[datetime] = None
    exit_price: Optional[float] = None
    realized_pnl: float = 0.0
    pnl_pct: float = 0.0
    entry_horizons: Optional[Dict[str, EntryHorizonSnapshot]] = None
    entry_mtf_bias: Optional[str] = None
    entry_rvol: Optional[float] = None
    ai_direction_verified: Optional[bool] = None


class PositionHistoryResponse(BaseModel):
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate_pct: float
    total_realized_pnl: float
    avg_pnl_pct: float
    trades: List[ClosedPositionItem]

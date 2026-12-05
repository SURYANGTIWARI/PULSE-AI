import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, Boolean, DateTime, Integer, Text
from app.db.database import Base


class PositionGuard(Base):
    """Single-user persistent local SQLite model for simultaneous Active Position Guards."""
    __tablename__ = "position_guards"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    symbol = Column(String, index=True, nullable=False)
    side = Column(String, nullable=False, default="LONG")  # LONG | SHORT
    entry_price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    is_active = Column(Boolean, default=True, index=True, nullable=False)
    started_at = Column(DateTime, default=datetime.utcnow, index=True, nullable=False)
    closed_at = Column(DateTime, nullable=True)
    exit_price = Column(Float, nullable=True)
    realized_pnl = Column(Float, nullable=True)
    pnl_pct = Column(Float, nullable=True)

    # AI 4-Horizon Forecast Snapshot captured at moment of entry
    entry_horizon_5m = Column(Text, nullable=True)
    entry_horizon_15m = Column(Text, nullable=True)
    entry_horizon_30m = Column(Text, nullable=True)
    entry_horizon_60m = Column(Text, nullable=True)
    entry_mtf_bias = Column(String, nullable=True)
    entry_rvol = Column(Float, nullable=True)

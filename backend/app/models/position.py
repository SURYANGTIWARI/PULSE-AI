import uuid
from sqlalchemy import Column, String, Float, Boolean, DateTime, Integer
from datetime import datetime
from app.core.database import Base

class UserPosition(Base):
    __tablename__ = "user_positions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    symbol = Column(String, index=True)
    side = Column(String)                          # LONG or SHORT
    entry_price = Column(Float)
    current_price = Column(Float, nullable=True)
    quantity = Column(Integer)
    entered_at = Column(DateTime, default=datetime.utcnow)
    current_pnl = Column(Float, default=0.0)
    current_pnl_pct = Column(Float, default=0.0)
    reversal_risk_score = Column(Float, default=0.0)
    exit_alert_triggered = Column(Boolean, default=False)
    exit_urgency = Column(String, default="HOLD") # HOLD | PREPARE_EXIT | OPTIMAL_EXIT_WINDOW
    exit_reason = Column(String, nullable=True)
    status = Column(String, default="OPEN")        # OPEN or CLOSED

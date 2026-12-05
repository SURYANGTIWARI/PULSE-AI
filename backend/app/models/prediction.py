import uuid
from sqlalchemy import Column, String, Float, Boolean, DateTime, JSON
from datetime import datetime
from app.core.database import Base

class PredictionRecord(Base):
    __tablename__ = "prediction_records"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    symbol = Column(String, index=True)
    anchor_timestamp = Column(String, index=True) # The exact candle timestamp tapped by user
    entry_price = Column(Float)
    direction = Column(String)                    # UP | DOWN | NEUTRAL | NO_SIGNAL
    prob_up = Column(Float)                       # e.g., 64.0
    prob_neutral = Column(Float)                  # e.g., 22.0
    prob_down = Column(Float)                     # e.g., 14.0
    upper_target = Column(Float)
    median_target = Column(Float)
    lower_stop = Column(Float)
    expected_movement_pct = Column(Float)
    risk_level = Column(String)                   # LOW | MODERATE | HIGH | EXTREME
    model_agreement = Column(String)              # e.g., 4/5 Models
    contributing_factors = Column(JSON)           # Array of rationales
    is_historical_replay = Column(Boolean, default=False)
    status = Column(String, default="PENDING")    # PENDING | CORRECT | INCORRECT | INCONCLUSIVE
    realized_delta_pct = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

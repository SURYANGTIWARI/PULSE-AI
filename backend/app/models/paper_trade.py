import uuid
from sqlalchemy import Column, String, Float, Integer, DateTime
from datetime import datetime
from app.core.database import Base

class PaperPortfolio(Base):
    __tablename__ = "paper_portfolio"

    id = Column(String, primary_key=True, default="default")
    virtual_balance = Column(Float, default=1000000.0)
    starting_balance = Column(Float, default=1000000.0)
    realized_pnl = Column(Float, default=0.0)
    updated_at = Column(DateTime, default=datetime.utcnow)

class PaperPosition(Base):
    __tablename__ = "paper_positions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    symbol = Column(String, index=True)
    side = Column(String)                        # BUY | SELL
    entry_price = Column(Float)
    quantity = Column(Integer)
    current_price = Column(Float)
    unrealized_pnl = Column(Float, default=0.0)
    realized_pnl = Column(Float, default=0.0)
    status = Column(String, default="OPEN")      # OPEN | CLOSED
    created_at = Column(DateTime, default=datetime.utcnow)
    closed_at = Column(DateTime, nullable=True)

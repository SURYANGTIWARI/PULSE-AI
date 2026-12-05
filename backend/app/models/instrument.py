from sqlalchemy import Column, String, Boolean, DateTime
from datetime import datetime
from app.core.database import Base

class Instrument(Base):
    __tablename__ = "instruments"

    symbol = Column(String, primary_key=True, index=True) # e.g. ^NSEI, RELIANCE.NS
    display_name = Column(String, index=True)              # e.g. NIFTY 50, Reliance Industries
    short_code = Column(String, index=True)                # e.g. NIFTY 50, RELIANCE
    sector = Column(String, default="GENERAL")             # e.g. INDEX, ENERGY, IT, BANKING
    asset_type = Column(String, default="STOCK")           # INDEX or STOCK
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

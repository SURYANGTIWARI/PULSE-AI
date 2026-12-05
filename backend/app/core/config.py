import os
from dotenv import load_dotenv
from pydantic import BaseModel

_BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
load_dotenv(os.path.join(_BACKEND_DIR, ".env"))


def _resolve_db_url() -> str:
    raw = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(_BACKEND_DIR, 'pulse_local.db')}").strip()
    if raw.startswith("sqlite:///./"):
        return f"sqlite:///{os.path.join(_BACKEND_DIR, raw[len('sqlite:///./'):])}"
    return raw


class Settings(BaseModel):
    PROJECT_NAME: str = os.getenv("PROJECT_NAME", "PULSE AI Market Backend")
    VERSION: str = "4.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Market Data Provider
    MARKET_PROVIDER: str = os.getenv("MARKET_PROVIDER", "YFINANCE")
    CACHE_TTL_SECONDS: int = int(os.getenv("CACHE_TTL_SECONDS", "60"))
    
    # Optional Broker API Credentials (for live Dhan / Upstox feeds)
    BROKER_API_KEY: str = os.getenv("BROKER_API_KEY", "")
    BROKER_API_SECRET: str = os.getenv("BROKER_API_SECRET", "")
    
    # Database
    DATABASE_URL: str = _resolve_db_url()
    
    # CORS
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000", "*"]

settings = Settings()

import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

# Absolute path to Mac's persistent local single-user SQLite database: backend/pulse_local.db
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

LOCAL_DB_PATH = os.path.join(BACKEND_DIR, "pulse_local.db")
_raw_db_url = os.getenv("DATABASE_URL", f"sqlite:///{LOCAL_DB_PATH}").strip()
if _raw_db_url.startswith("sqlite:///./"):
    _rel_name = _raw_db_url[len("sqlite:///./"):]
    DATABASE_URL = f"sqlite:///{os.path.join(BACKEND_DIR, _rel_name)}"
else:
    DATABASE_URL = _raw_db_url

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _migrate_position_guards_columns():
    """Safely adds new AI snapshot columns to existing position_guards table without losing trades."""
    if "sqlite" not in DATABASE_URL:
        return
    required_cols = {
        "entry_horizon_5m": "TEXT",
        "entry_horizon_15m": "TEXT",
        "entry_horizon_30m": "TEXT",
        "entry_horizon_60m": "TEXT",
        "entry_mtf_bias": "VARCHAR",
        "entry_rvol": "FLOAT",
    }
    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(position_guards)")).fetchall()
        existing = {row[1] for row in rows}
        for col_name, col_type in required_cols.items():
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE position_guards ADD COLUMN {col_name} {col_type}"))


def init_db():
    # Import all SQLAlchemy models before create_all so all tables auto-create on startup
    import app.db.models  # noqa: F401
    import app.models     # noqa: F401
    Base.metadata.create_all(bind=engine)
    _migrate_position_guards_columns()

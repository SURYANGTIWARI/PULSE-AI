from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.core.database import init_db
from app.api.v1.market import router as market_router
from app.api.v1.forecast import router as forecast_router
from app.api.v1.positions import router as positions_router
from app.api.v1.models import router as models_router
from app.api.v1.calibration import router as calibration_router
from app.api.v1.news import router as news_router
from app.api.v1.backtest import router as backtest_router
from app.api.v1.paper_trades import router as paper_trades_router

app = FastAPI(
    title="PULSE AI Market Intelligence API",
    description="Institutional-grade, walk-forward validated ML intelligence & exit-guard terminal for Indian Markets",
    version="1.0.0"
)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()

# Mount API routers
app.include_router(market_router, prefix="/api/v1")
app.include_router(forecast_router, prefix="/api/v1")
app.include_router(positions_router, prefix="/api/v1")
app.include_router(models_router, prefix="/api/v1")
app.include_router(calibration_router, prefix="/api/v1")
app.include_router(news_router, prefix="/api/v1")
app.include_router(backtest_router, prefix="/api/v1")
app.include_router(paper_trades_router, prefix="/api/v1")

@app.get("/api/v1/health")
def health_check():
    return {
        "status": "HEALTHY",
        "service": "PULSE AI Engine",
        "market": "NSE (National Stock Exchange of India)",
        "regulatory_disclaimer": "Probabilistic AI analytics for educational & paper-trading evaluation only. Not SEBI-registered investment advice."
    }

# Unified Single-URL Frontend Static & SPA Fallback Serving (when ../dist exists)
DIST_DIR = Path(__file__).resolve().parent.parent.parent / "dist"
if DIST_DIR.is_dir():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    index_file = DIST_DIR / "index.html"

    @app.get("/")
    def serve_spa_root():
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found")

    @app.get("/{full_path:path}")
    def serve_spa_fallback(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")

        if full_path:
            candidate = (DIST_DIR / full_path).resolve()
            if candidate.is_file() and candidate.is_relative_to(DIST_DIR.resolve()):
                return FileResponse(str(candidate))

        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found")

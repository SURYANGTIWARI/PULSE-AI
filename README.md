# PULSE AI — Institutional Indian Market Intelligence & Smart Exit Terminal

> **NSE & BSE Equity Intelligence Platform** covering **NIFTY 50 (`^NSEI`)**, **BANK NIFTY (`^NSEBANK`)**, **SENSEX (`^BSESN`)**, and major NSE blue-chip & mid-cap stocks with real-time charting, calibrated 4-horizon AI forecasting, and a persistent Active Position Exit Guard.

---

## Architecture Overview

PULSE AI runs as a unified single-origin application where FastAPI serves both `/api/v1/*` JSON endpoints and the compiled Vite React frontend (`../dist`) with client-side SPA routing support.

```text
pulse-ai/
├── backend/
│   ├── app/
│   │   ├── api/v1/                 # FastAPI routers: market, forecast, positions, calibration, models, news, backtest, paper_trades
│   │   ├── core/                   # Environment config & database wiring
│   │   ├── db/                     # SQLAlchemy PositionGuard table & idempotent SQLite migrations (pulse_local.db)
│   │   ├── ml/                     # Leak-free feature engineering, Walk-Forward ensemble training & inference
│   │   ├── models/                 # PredictionRecord, ModelRun, PaperPortfolio, PaperPosition ORM models
│   │   ├── schemas/                # Pydantic v2 validation schemas
│   │   ├── services/               # MarketProvider (NSE/Yahoo + cache), ForecastEngine, ExitGuard, NewsService, Backtest
│   │   └── main.py                 # FastAPI entrypoint + unified single-URL static/SPA fallback serving (../dist)
│   ├── artifacts/                  # Serialized ensemble artifacts (pulse_ensemble_v1.joblib, magnitude_regressor_v1.joblib)
│   ├── pulse_local.db              # Single-user persistent SQLite DB (active guards + 4-horizon entry audit trail)
│   └── requirements.txt            # Python runtime & ML dependencies
├── public/                         # 3D GLB assets (bull.glb, bear.glb) & ink-splash video loop
├── src/
│   ├── components/
│   │   ├── dashboard/              # NSE Heatmap, Top Movers, TradingView chart wrapper
│   │   ├── layout/                 # TopMarketBar (IST clock, session status, open countdown) & Sidebar
│   │   ├── terminal/               # InteractiveCandleChart, MultiHorizonStrip, ActivePositionGuard, EntryHorizonSnapshotStrip
│   │   ├── three/                  # Three.js / React Three Fiber 3D Bull-vs-Bear Sentience Arena
│   │   └── ui/                     # Ink-splash SmokeVideoBackground, GoldCubesOverlay, GlassCard, SignalBadge
│   ├── context/                    # Global MarketContext (selected instrument, spot, forecast state)
│   ├── pages/                      # LandingPage (3-stage GPU scroll), TerminalPage, AnalyticsPage, PaperTradingPage, etc.
│   └── utils/                      # apiUrl helper (VITE_API_BASE_URL || "") & IST market session utilities
└── dist/                           # Compiled Vite production bundle served by FastAPI
```

---

## Quantitative & ML Engineering

### 1. 3-Model Ensemble (`Logistic Regression + XGBoost + LightGBM`)
- **Feature Pipeline ([dataset.py](backend/app/ml/dataset.py)):** Computes 15 strictly causal technical, volatility, and session features per candle (`t`) with zero lookahead leakage:
  - EMA ratios (`ema_ratio_9_close`, `ema_ratio_9_21`, `ema_ratio_21_50`)
  - MACD (`12, 26, 9`) histogram & slope (`macd_hist`, `macd_hist_slope`)
  - Wilder RSI-14 (`rsi_14`), multi-bar momentum (`roc_6`, `roc_12`)
  - ATR volatility (`atr_pct`), Bollinger width (`bb_width`), high/low range (`high_low_ratio`)
  - Volume RVOL spike (`volume_spike_ratio`), VWAP distance (`vwap_dist_pct`)
  - Cyclical IST session encoding (`session_sin_time`, `session_cos_time`)
- **Ensemble Members ([train.py](backend/app/ml/train.py)):**
  - `LogisticRegression` (`C=0.1`, balanced class weights) on `StandardScaler` features
  - `XGBClassifier` (regularized gradient-boosted trees)
  - `LGBMClassifier` (leaf-wise gradient boosting)

### 2. Expanding-Window Walk-Forward Validation with 6-Bar Purge Gap
- Evaluated chronologically across **5 expanding training folds** (`train_end = fold * fold_size`) with a strict **6-bar (`30m` on 5m candles) purge gap** (`val_start = train_end + 6`) between training and validation windows to eliminate autocorrelation leakage at label horizons.
- Calibration metrics tracked in SQLite (`ModelRun`) and surfaced on `/analytics` and `/models`: out-of-sample directional accuracy (`65.4%`), Brier calibration score (`0.153`), per-fold accuracy/loss trajectory, confusion matrix, and feature importances.

### 3. Horizon-Adaptive Forecast Engine & Deadband Noise Filter ([forecast_engine.py](backend/app/services/forecast_engine.py))
- Generates 4 independent intraday horizons (`5m`, `15m`, `30m`, `1h`) weighting short-horizon micro-VWAP/EMA-9/21/RSI-7/RVOL for `5m`/`15m` and session VWAP/EMA-21/50/ATR trajectory for `30m`/`1h`.
- Enforces **1H Multi-Timeframe (MTF) Confluence**, **Relative Volume (RVOL < 0.8x)** dampening, **Session Volatility Guard** (`09:15–09:30` and `15:15–15:30 IST`), and integrated **News Sentiment Delta**.
- **Deadband & Conviction Gate:** A forecast emits `▲ UP` or `▼ DOWN` only when calibrated `confidence_pct >= 62%` AND `|move_pct|` exceeds the horizon-specific deadband threshold:
  - `5m`: `0.035%` (3.5 bps)
  - `15m`: `0.045%` (4.5 bps)
  - `30m`: `0.060%` (6.0 bps)
  - `1h`: `0.080%` (8.0 bps)
  - Otherwise downgraded to `◆ SIDEWAYS` (`NOISE FILTERED` / `CONSOLIDATION`).

### 4. IST Trading-Session Engineering (`09:15–15:30 IST`, Mon–Fri)
- **Strict Market-Hours Target Rollover (`get_next_market_target_time`):** Skips non-trading overnight windows (`15:30–09:15 IST`) and weekends (`Sat`/`Sun`), rolling remaining forecast minutes onto the next NSE trading session starting at `09:15 IST` (`Next Open HH:MM IST` + `NEXT SESSION` badge).
- **Persistent Session Cache & Crosshair Formatting:** Real NSE/Yahoo intraday bars are persisted in `backend/app/data/live_candles_cache.json` and formatted explicitly in `Asia/Kolkata` (`IST`) inside TradingView Lightweight Charts (`localization.timeFormatter` & `timeScale.tickMarkFormatter`).
- **Active Position Exit Guard:** Persists multiple simultaneous `LONG`/`SHORT` guards and exact 4-horizon entry snapshots in `backend/pulse_local.db`, displays `MARKET CLOSED • OVERNIGHT CARRY (RESUMES 09:15 IST)` after hours, and includes an optional **Auto Square-Off at `15:25 IST` (Intraday)** toggle.

---

## Local Development Setup

### Prerequisites
- **Node.js** `18+` & `npm`
- **Python** `3.11+`

### 1. Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend Setup
```bash
# From project root
npm install
npm run dev
```
Vite runs on `http://localhost:3000` and proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Production Build (Unified Single-URL Test Locally)
```bash
npm run build
cd backend
./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Open `http://127.0.0.1:8000/` — FastAPI serves the built SPA (`../dist`) and all `/api/v1/*` routes from one origin.

---

## Render Single-URL Deployment

Configure a single **Web Service** on Render connected to this repository:

- **Build Command:**
  ```bash
  npm install && npm run build && pip install -r backend/requirements.txt
  ```
- **Start Command:**
  ```bash
  cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
- **Environment Variables:**
  - `PYTHON_VERSION`: `3.11.9` (or compatible `3.11+` / `3.12`)
  - Frontend uses relative `/api/v1/...` paths by default (`VITE_API_BASE_URL=""`), requiring zero hardcoded backend URLs.

---

## Regulatory Disclaimer

> **SEBI Compliance Notice:** Probabilistic AI analytics, forecasts, and exit signals generated by PULSE AI are for educational and paper-trading evaluation only and do not constitute SEBI-registered investment or trading advice.

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import init_db

init_db()

client = TestClient(app)

def test_health_check():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "HEALTHY"
    assert "SEBI" in data["regulatory_disclaimer"]

def test_get_instruments():
    response = client.get("/api/v1/market/instruments")
    assert response.status_code == 200
    instruments = response.json()
    assert len(instruments) >= 12
    symbols = [inst["symbol"] for inst in instruments]
    assert "^NSEI" in symbols
    assert "^NSEBANK" in symbols
    assert "RELIANCE.NS" in symbols
    assert "TCS.NS" in symbols

def test_get_market_candles():
    response = client.get("/api/v1/market/^NSEI/candles?interval=5m&count=60")
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "^NSEI"
    assert data["interval"] == "5m"
    assert data["data_source_type"] == "DELAYED_HISTORICAL"
    assert len(data["candles"]) >= 30
    assert 22000 <= data["ref_spot_price"] <= 27000

def test_get_candles_query_and_stock_switching():
    # Test query parameter with symbol=RELIANCE.NS
    resp_rel = client.get("/api/v1/market/candles?symbol=RELIANCE.NS&timeframe=5m&count=60")
    assert resp_rel.status_code == 200
    data_rel = resp_rel.json()
    assert data_rel["symbol"] == "RELIANCE.NS"
    # Ensure genuine Reliance stock price (~₹2,980), NOT Nifty 50 (~₹24,000)
    assert 2000 <= data_rel["ref_spot_price"] <= 4000
    assert 2000 <= data_rel["candles"][-1]["close"] <= 4000

    # Test query parameter with plain display name symbol=TCS
    resp_tcs = client.get("/api/v1/market/candles?symbol=TCS&timeframe=5m&count=60")
    assert resp_tcs.status_code == 200
    data_tcs = resp_tcs.json()
    assert data_tcs["symbol"] == "TCS.NS"
    # Ensure genuine TCS stock price (~₹4,120)
    assert 3500 <= data_tcs["ref_spot_price"] <= 4800

    # Test path parameter with special char ^NSEBANK
    resp_bank = client.get("/api/v1/market/^NSEBANK/candles?interval=5m&count=60")
    assert resp_bank.status_code == 200
    data_bank = resp_bank.json()
    assert data_bank["symbol"] == "^NSEBANK"
    assert 48000 <= data_bank["ref_spot_price"] <= 56000

def test_search_instruments():
    # Test searching by ticker
    resp = client.get("/api/v1/market/search?q=ZOMATO&limit=5")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) >= 1
    assert data[0]["ticker"] == "ZOMATO"
    assert data[0]["symbol"] == "ZOMATO.NS"
    assert "Internet" in data[0]["sector"] or "Delivery" in data[0]["sector"]

    # Test searching by company name
    resp2 = client.get("/api/v1/market/search?q=Hindustan%20Aeronautics&limit=5")
    assert resp2.status_code == 200
    data2 = resp2.json()
    assert len(data2) >= 1
    assert data2[0]["ticker"] == "HAL"

    # Test category filtering
    resp3 = client.get("/api/v1/market/search?category=indices&limit=10")
    assert resp3.status_code == 200
    data3 = resp3.json()
    assert any(item["ticker"] == "NIFTY 50" for item in data3)

def test_tap_to_forecast_nifty():
    # First fetch candles
    candles_resp = client.get("/api/v1/market/^NSEI/candles?interval=5m&count=60")
    candles = candles_resp.json()["candles"]
    anchor_candle = candles[-1]

    req_payload = {
        "symbol": "^NSEI",
        "candle_timestamp": anchor_candle["timestamp"],
        "price": anchor_candle["close"],
        "historical_candles": candles
    }
    response = client.post("/api/v1/forecast/tap", json=req_payload)
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "^NSEI"
    assert data["direction"] in ["UP", "DOWN", "NEUTRAL", "NO_SIGNAL", "NO CLEAR SIGNAL"]
    # Check calibrated probability sum equals 100% (+/- 0.5% floating point tolerance)
    total_prob = data["prob_up"] + data["prob_neutral"] + data["prob_down"]
    assert abs(total_prob - 100.0) < 0.5
    assert len(data["trajectory_cone"]) == 4
    assert len(data["contributing_factors"]) >= 1
    assert "Models Agree" in data["model_agreement"]

def test_tap_to_forecast_reliance():
    candles_resp = client.get("/api/v1/market/RELIANCE.NS/candles?interval=5m&count=60")
    candles = candles_resp.json()["candles"]
    # Tap a past candle to test Historical Replay Audit
    anchor_candle = candles[-10]

    req_payload = {
        "symbol": "RELIANCE.NS",
        "candle_timestamp": anchor_candle["timestamp"],
        "price": anchor_candle["close"],
        "historical_candles": candles
    }
    response = client.post("/api/v1/forecast/tap", json=req_payload)
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "RELIANCE.NS"
    assert data["is_historical_replay"] is True
    assert data["historical_actual"] is not None
    assert "realized_delta_pct" in data["historical_actual"]

def test_get_latest_model_run():
    response = client.get("/api/v1/models/latest")
    assert response.status_code == 200
    data = response.json()
    assert data["model_name"] == "pulse_ensemble_v1"
    assert data["oos_accuracy"] > 40.0
    assert data["brier_score"] < 0.35
    assert len(data["confusion_matrix"]) == 3
    assert len(data["feature_importances"]) >= 10
    assert len(data["fold_scores"]) >= 4

def test_position_exit_guard_lifecycle():
    # 1. Create a position
    create_payload = {
        "symbol": "RELIANCE.NS",
        "side": "LONG",
        "entry_price": 2980.0,
        "quantity": 50
    }
    create_resp = client.post("/api/v1/positions", json=create_payload)
    assert create_resp.status_code == 200
    pos = create_resp.json()
    assert pos["symbol"] == "RELIANCE.NS"
    assert pos["side"] == "LONG"
    assert 0 <= pos["exhaustion_score"] <= 100
    assert pos["exit_urgency"] in ["NORMAL", "CAUTION", "OPTIMAL_EXIT_WINDOW"]
    pos_id = pos["id"]

    # 2. Get active positions
    active_resp = client.get("/api/v1/positions/active")
    assert active_resp.status_code == 200
    active_list = active_resp.json()
    assert any(p["id"] == pos_id for p in active_list)

    # 3. Close position
    del_resp = client.delete(f"/api/v1/positions/{pos_id}")
    assert del_resp.status_code == 200

def test_news_sentiment():
    response = client.get("/api/v1/news/sentiment")
    assert response.status_code == 200
    news = response.json()
    assert len(news) >= 4
    item = news[0]
    assert "headline" in item
    assert "impact" in item
    assert item["impact"] in ["BULLISH", "BEARISH", "NEUTRAL"]
    assert "tags" in item

def test_walk_forward_backtest():
    payload = {
        "symbol": "^NSEI",
        "lookback_days": 15,
        "initial_capital": 100000.0,
        "confidence_threshold": 0.55
    }
    response = client.post("/api/v1/backtest/run", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["symbol"] == "^NSEI"
    assert data["initial_capital"] == 100000.0
    assert len(data["equity_curve"]) > 10
    assert 0 <= data["win_rate"] <= 100
    assert data["profit_factor"] >= 0

def test_paper_trading_lifecycle():
    # 1. Reset portfolio
    reset_resp = client.post("/api/v1/paper-trades/reset")
    assert reset_resp.status_code == 200

    # 2. Check initial portfolio
    port_resp = client.get("/api/v1/paper-trades/portfolio")
    assert port_resp.status_code == 200
    port = port_resp.json()
    assert port["virtual_balance"] == 1000000.0

    # 3. Place order
    order_payload = {
        "symbol": "RELIANCE",
        "side": "BUY",
        "quantity": 25,
        "price": 2980.0
    }
    order_resp = client.post("/api/v1/paper-trades/order", json=order_payload)
    assert order_resp.status_code == 200
    pos = order_resp.json()
    assert pos["symbol"] == "RELIANCE"
    assert pos["side"] == "BUY"
    pos_id = pos["id"]

    # 4. Verify in portfolio
    port_resp2 = client.get("/api/v1/paper-trades/portfolio")
    assert port_resp2.status_code == 200
    assert port_resp2.json()["open_positions_count"] == 1

    # 5. Close position
    close_resp = client.post(f"/api/v1/paper-trades/close/{pos_id}")
    assert close_resp.status_code == 200
    assert close_resp.json()["status"] == "SUCCESS"

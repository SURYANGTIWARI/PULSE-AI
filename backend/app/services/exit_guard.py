from typing import Dict, Any, Optional
from datetime import datetime
from app.services.market_provider import market_provider
from app.ml.inference import run_tap_ml_inference

def evaluate_position_exit_guard(
    position_id: str,
    symbol: str,
    side: str,                  # LONG | SHORT
    entry_price: float,
    quantity: int
) -> Dict[str, Any]:
    """
    Evaluates real-time position risk, exhaustion score (0-100),
    and whether an optimal exit window has arrived based on ML probability & momentum.
    """
    full_data = market_provider.get_candles_full(symbol, interval="5m", count=45)
    candles = full_data.get("candles", []) if isinstance(full_data, dict) else []
    ref_spot = float(full_data.get("ref_spot_price", 0.0)) if isinstance(full_data, dict) else 0.0

    if ref_spot > 0:
        current_price = ref_spot
        latest_ts = candles[-1]["timestamp"] if candles else datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    elif candles:
        current_price = float(candles[-1]["close"])
        latest_ts = candles[-1]["timestamp"]
    else:
        current_price = entry_price
        latest_ts = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    # Calculate current P&L
    safe_entry = entry_price if entry_price > 0 else current_price or 1.0
    if side == "LONG":
        delta = current_price - safe_entry
    else:
        delta = safe_entry - current_price
    pnl = delta * quantity
    pnl_pct = (delta / safe_entry) * 100.0

    # Use forecast from single-pass market data when available, fallback to ML inference
    fc = full_data.get("forecast") if isinstance(full_data, dict) else None
    if fc and isinstance(fc.get("prob_up"), (int, float)) and isinstance(fc.get("prob_down"), (int, float)):
        prob_up = float(fc["prob_up"])
        prob_down = float(fc["prob_down"])
        prob_neutral = float(fc.get("prob_neutral", 100.0 - prob_up - prob_down))
        exp_move = float(fc.get("expected_movement_pct", 0.8))
    else:
        try:
            inf = run_tap_ml_inference(symbol, latest_ts, current_price, candles)
            prob_up = inf["prob_up"]
            prob_down = inf["prob_down"]
            prob_neutral = inf["prob_neutral"]
            exp_move = inf["expected_movement_pct"]
        except Exception:
            prob_up = 33.3
            prob_down = 33.3
            prob_neutral = 33.4
            exp_move = 0.8

    # Compute technical metrics from real OHLCV candles
    rsi_14 = 50.0
    ema_ratio_9_21 = 0.0
    vol_ratio = 1.0
    atr_pct = 0.01

    if candles and len(candles) >= 14:
        import pandas as pd
        import numpy as np
        df_c = pd.DataFrame(candles)
        closes = df_c["close"].astype(float)
        highs = df_c["high"].astype(float)
        lows = df_c["low"].astype(float)
        vols = df_c["volume"].astype(float)

        # RSI(14)
        delta = closes.diff()
        gain = delta.clip(lower=0)
        loss = -delta.clip(upper=0)
        avg_gain = gain.ewm(alpha=1/14, min_periods=14, adjust=False).mean()
        avg_loss = loss.ewm(alpha=1/14, min_periods=14, adjust=False).mean()
        rs = avg_gain / (avg_loss + 1e-8)
        rsi_series = 100.0 - (100.0 / (1.0 + rs))
        rsi_14 = float(rsi_series.iloc[-1]) if not np.isnan(rsi_series.iloc[-1]) else 50.0

        # EMA(9) / EMA(21)
        ema9 = closes.ewm(span=9, adjust=False).mean().iloc[-1]
        ema21 = closes.ewm(span=21, adjust=False).mean().iloc[-1]
        ema_ratio_9_21 = float((ema9 / ema21) - 1.0) if ema21 > 0 else 0.0

        # ATR(14)
        tr1 = highs - lows
        tr2 = (highs - closes.shift(1)).abs()
        tr3 = (lows - closes.shift(1)).abs()
        tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
        atr14 = tr.ewm(alpha=1/14, min_periods=14, adjust=False).mean().iloc[-1]
        atr_pct = float(atr14 / current_price) if current_price > 0 else 0.01

        # Volume Surge Ratio
        avg_vol = vols.rolling(14, min_periods=5).mean().iloc[-1]
        vol_ratio = float(vols.iloc[-1] / (avg_vol + 1e-6)) if avg_vol > 0 else 1.0

    # Data-Driven Momentum Exhaustion calculation (0 to 100)
    # Calibrated from adversary ML probability, RSI over-extension, ATR multiple, and EMA slope
    exhaustion_score = 30.0
    exit_urgency = "NORMAL"
    exit_alert = False
    exit_reason = None

    if side == "LONG":
        # Adversary probability for long is DOWN probability
        rsi_exhaustion = max(0.0, min(100.0, (rsi_14 - 35.0) * 1.5))
        pnl_atr_multiple = max(0.0, pnl_pct / (max(0.005, atr_pct) * 100))
        
        exhaustion_score = (
            0.40 * prob_down +
            0.30 * rsi_exhaustion +
            0.20 * min(100.0, pnl_atr_multiple * 28.0) +
            0.10 * (50.0 if ema_ratio_9_21 < -0.002 else 0.0)
        )
        exhaustion_score = min(100.0, max(0.0, exhaustion_score))

        if prob_down >= 55.0:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"ML reversal probability spiked to {prob_down:.1f}% DOWN. Trailing momentum fading."
        elif rsi_14 > 72.0 and pnl_pct > 1.2:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"RSI(14) reached overbought exhaustion ({rsi_14:.1f}) in profit zone (+{pnl_pct:.2f}%)."
        elif pnl_pct > 2.0 and prob_up < 35.0:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"Target zone reached (+{pnl_pct:.2f}%). Upward momentum decelerating."
        elif exhaustion_score > 65.0:
            exit_urgency = "CAUTION"
            exit_reason = f"Momentum exhaustion reaching resistance boundary (Score: {exhaustion_score:.1f}/100)."
    else:  # SHORT
        # Adversary probability for short is UP probability
        rsi_exhaustion = max(0.0, min(100.0, (65.0 - rsi_14) * 1.5))
        pnl_atr_multiple = max(0.0, pnl_pct / (max(0.005, atr_pct) * 100))

        exhaustion_score = (
            0.40 * prob_up +
            0.30 * rsi_exhaustion +
            0.20 * min(100.0, pnl_atr_multiple * 28.0) +
            0.10 * (50.0 if ema_ratio_9_21 > 0.002 else 0.0)
        )
        exhaustion_score = min(100.0, max(0.0, exhaustion_score))

        if prob_up >= 55.0:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"ML reversal probability spiked to {prob_up:.1f}% UP. Cover window activated."
        elif rsi_14 < 28.0 and pnl_pct > 1.2:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"RSI(14) reached oversold exhaustion ({rsi_14:.1f}) in short profit zone (+{pnl_pct:.2f}%)."
        elif pnl_pct > 2.0 and prob_down < 35.0:
            exit_urgency = "OPTIMAL_EXIT_WINDOW"
            exit_alert = True
            exit_reason = f"Target short gain (+{pnl_pct:.2f}%). Downward momentum exhausted."
        elif exhaustion_score > 65.0:
            exit_urgency = "CAUTION"
            exit_reason = f"Momentum exhaustion reaching support boundary (Score: {exhaustion_score:.1f}/100)."

    return {
        "position_id": position_id,
        "symbol": symbol,
        "side": side,
        "entry_price": entry_price,
        "quantity": quantity,
        "current_price": current_price,
        "current_pnl": round(pnl, 2),
        "current_pnl_pct": round(pnl_pct, 2),
        "exhaustion_score": round(exhaustion_score, 1),
        "exit_urgency": exit_urgency,
        "exit_alert_triggered": exit_alert,
        "exit_reason": exit_reason
    }

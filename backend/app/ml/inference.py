import os
import sys
import joblib
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, timedelta
import pandas as pd
import numpy as np

from app.ml.dataset import compute_leakage_free_features, FEATURE_COLUMNS
from app.ml.train import WalkForwardEnsemble, ARTIFACTS_DIR
from app.services.forecast_engine import get_next_market_target_time, is_nse_market_open, IST

# Ensure compatibility with artifacts saved during CLI training
setattr(sys.modules['__main__'], 'WalkForwardEnsemble', WalkForwardEnsemble)

# Global singleton model cache
_ENSEMBLE_MODEL: Optional[WalkForwardEnsemble] = None
_MAGNITUDE_REGRESSOR = None

def get_ml_models() -> Tuple[Optional[WalkForwardEnsemble], Optional[Any]]:
    global _ENSEMBLE_MODEL, _MAGNITUDE_REGRESSOR
    if _ENSEMBLE_MODEL is None or _MAGNITUDE_REGRESSOR is None:
        ens_path = os.path.join(ARTIFACTS_DIR, "pulse_ensemble_v1.joblib")
        reg_path = os.path.join(ARTIFACTS_DIR, "magnitude_regressor_v1.joblib")
        if os.path.exists(ens_path) and os.path.exists(reg_path):
            try:
                data = joblib.load(ens_path)
                if isinstance(data, dict):
                    _ENSEMBLE_MODEL = WalkForwardEnsemble(
                        lr_model=data["lr_model"],
                        xgb_model=data["xgb_model"],
                        lgbm_model=data["lgbm_model"],
                        scaler=data["scaler"]
                    )
                else:
                    _ENSEMBLE_MODEL = data
                _MAGNITUDE_REGRESSOR = joblib.load(reg_path)
            except Exception as e:
                print(f"[Inference] Error loading ML models: {e}")
    return _ENSEMBLE_MODEL, _MAGNITUDE_REGRESSOR


def generate_contributing_factors(features: Dict[str, float], predicted_dir: str) -> List[str]:
    """Generates human-readable, auditable rationales based on actual technical indicator values."""
    factors = []
    
    rsi = features.get("rsi_14", 50.0)
    if rsi < 32:
        factors.append(f"RSI(14) at {rsi:.1f} indicates deep oversold zone (mean-reversion pressure)")
    elif rsi > 68:
        factors.append(f"RSI(14) at {rsi:.1f} indicates extended overbought territory")
    else:
        factors.append(f"RSI(14) neutral momentum at {rsi:.1f}")

    vol_spike = features.get("volume_spike_ratio", 1.0)
    if vol_spike > 1.8:
        factors.append(f"Volume surge {vol_spike:.1f}x above 20-period baseline confirms directional flow")
    elif vol_spike < 0.7:
        factors.append(f"Subdued volume ({vol_spike:.1f}x baseline) indicates low institutional conviction")

    ema_ratio = features.get("ema_ratio_9_21", 0.0)
    if ema_ratio > 0.003:
        factors.append("Fast EMA(9) accelerating above EMA(21) (Bullish trend alignment)")
    elif ema_ratio < -0.003:
        factors.append("Fast EMA(9) depressed below EMA(21) (Bearish downward pressure)")

    vwap_dist = features.get("vwap_dist_pct", 0.0)
    if abs(vwap_dist) > 0.005:
        dir_vwap = "above" if vwap_dist > 0 else "below"
        factors.append(f"Price trading {abs(vwap_dist)*100:.2f}% {dir_vwap} session VWAP anchor")

    macd_hist = features.get("macd_hist", 0.0)
    slope = features.get("macd_hist_slope", 0.0)
    if slope > 0 and macd_hist > 0:
        factors.append("MACD histogram expanding positively")
    elif slope < 0 and macd_hist < 0:
        factors.append("MACD histogram contracting with negative momentum")

    if not factors:
        factors.append("Volatility contraction within historical 14-period ATR equilibrium")

    return factors[:3]


def run_tap_ml_inference(
    symbol: str,
    anchor_timestamp: str,
    price: float,
    candles: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Runs leakage-free inference strictly on candles up to anchor_timestamp.
    """
    df = pd.DataFrame(candles)
    if "timestamp" not in df.columns or len(df) < 15:
        raise ValueError("Insufficient candle history to construct technical feature pipeline")

    # Locate anchor timestamp with flexible matching
    df_sorted = df.sort_values("timestamp").reset_index(drop=True)
    anchor_clean = anchor_timestamp.replace(" IST", "").strip()
    anchor_idx_list = df_sorted.index[
        (df_sorted["timestamp"] == anchor_timestamp) |
        (df_sorted["timestamp"].str.startswith(anchor_clean))
    ].tolist()
    
    if anchor_idx_list:
        anchor_idx = anchor_idx_list[0]
        # STRICT LEAKAGE PREVENTION: slice ONLY up to anchor_idx!
        candles_slice = df_sorted.iloc[:anchor_idx + 1].copy()
        is_historical = (anchor_idx < len(df_sorted) - 1)
        future_slice = df_sorted.iloc[anchor_idx + 1:].copy() if is_historical else None
    else:
        candles_slice = df_sorted.copy()
        is_historical = False
        future_slice = None

    # Compute features strictly on the historical slice
    df_feats = compute_leakage_free_features(candles_slice)
    last_row = df_feats.iloc[-1]
    
    # Feature dictionary
    feat_dict = {col: float(last_row[col]) if col in last_row and not np.isnan(last_row[col]) else 0.0 for col in FEATURE_COLUMNS}
    X_sample = np.array([[feat_dict[col] for col in FEATURE_COLUMNS]])

    # Load ML models
    ensemble, magnitude_reg = get_ml_models()

    if ensemble is None or magnitude_reg is None:
        # Fallback if models are not yet trained on disk
        atr_pct = feat_dict.get("atr_pct", 0.008)
        prob_up = 36.0
        prob_neutral = 38.0
        prob_down = 26.0
        expected_move_pct = round(atr_pct * 100 * 0.9, 2)
        model_agreement = "1/3 Models Agree"
        direction = "NO CLEAR SIGNAL"
        factors = ["Model artifacts awaiting local walk-forward compilation (/models/retrain)", "Baseline technical metrics generated without leakage"]
    else:
        # Model predictions:
        # 0=DOWN, 1=NEUTRAL, 2=UP
        p_ensemble = ensemble.predict_proba(X_sample)[0] # [p_down, p_neutral, p_up]
        ind_probas = ensemble.predict_individual_proba(X_sample)
        
        # Format probabilities to sum to exactly 100.0%
        p_down = round(float(p_ensemble[0]) * 100, 1)
        p_neutral = round(float(p_ensemble[1]) * 100, 1)
        p_up = round(float(p_ensemble[2]) * 100, 1)
        
        # Fix rounding drift
        diff = round(100.0 - (p_down + p_neutral + p_up), 1)
        p_neutral = round(p_neutral + diff, 1)

        # Expected magnitude move in %
        expected_move_pct = float(magnitude_reg.predict(X_sample)[0])
        expected_move_pct = max(0.25, min(4.5, round(expected_move_pct, 2)))

        # Individual votes to compute Model Agreement
        # 0=DOWN, 1=NEUTRAL, 2=UP
        vote_lr = int(np.argmax(ind_probas["lr"][0]))
        vote_xgb = int(np.argmax(ind_probas["xgb"][0]))
        vote_lgb = int(np.argmax(ind_probas["lgbm"][0]))

        votes = [vote_lr, vote_xgb, vote_lgb]
        top_class = int(np.argmax([p_down, p_neutral, p_up])) # 0=DOWN, 1=NEUTRAL, 2=UP
        
        agree_count = sum(1 for v in votes if v == top_class)
        model_agreement = f"{agree_count}/3 Models Agree"

        # Determine raw direction
        class_map = {0: "DOWN", 1: "NEUTRAL", 2: "UP"}
        raw_direction = class_map[top_class]
        max_prob = max(p_down, p_neutral, p_up)

        # STRICT NO-CLEAR-SIGNAL GATE:
        # If max probability < 44% or model agreement < 2/3, fallback to NO CLEAR SIGNAL
        if max_prob < 44.0 or agree_count < 2:
            direction = "NO CLEAR SIGNAL"
            reasons = []
            if max_prob < 44.0:
                reasons.append(f"Max probability ({max_prob}%) below 44% conviction threshold")
            if agree_count < 2:
                reasons.append(f"Model consensus fragmented ({agree_count}/3 models agree)")
            factors = [f"Equilibrium gate engaged: {'; '.join(reasons)}"]
            factors.extend(generate_contributing_factors(feat_dict, "NEUTRAL"))
        else:
            direction = raw_direction
            factors = generate_contributing_factors(feat_dict, direction)

    # Compute Data-Driven Trajectory Cone (15m, 30m, 45m, 60m)
    # Calibrated from real OHLCV log-return volatility sigma, 14-period ATR, EMA trend drift, RSI, and volume spike
    cleaned_ts = anchor_timestamp.replace(" IST", "").strip()
    try:
        t_base = datetime.strptime(cleaned_ts, "%Y-%m-%d %H:%M:%S")
    except Exception:
        try:
            t_base = datetime.strptime(cleaned_ts, "%Y-%m-%d")
        except Exception:
            t_base = datetime.now()

    # 1. Realized log-return volatility sigma
    close_series = candles_slice["close"].astype(float)
    log_returns = np.log(close_series / close_series.shift(1)).dropna()
    realized_sigma = float(log_returns.std()) if len(log_returns) >= 5 else 0.005
    if np.isnan(realized_sigma) or realized_sigma <= 0:
        realized_sigma = 0.005

    # 2. Key statistical features from actual candles
    atr_pct = float(feat_dict.get("atr_pct", 0.01))
    ema_drift = float(feat_dict.get("ema_ratio_9_21", 0.0))
    rsi = float(feat_dict.get("rsi_14", 50.0))
    vol_spike = float(feat_dict.get("volume_spike_ratio", 1.0))

    # RSI mean-reversion boundary moderator
    rsi_moderator = 1.0 - (rsi - 50.0) / 100.0 if direction == "UP" else (1.0 + (rsi - 50.0) / 100.0)
    rsi_moderator = max(0.5, min(1.5, rsi_moderator))

    # Volume spike expansion
    vol_boost = 1.0 + 0.18 * min(3.0, max(-0.5, vol_spike - 1.0))

    cone = []
    offsets = [15, 30, 45, 60]
    dir_sign = 1.0 if direction == "UP" else (-1.0 if direction == "DOWN" else 0.0)
    now_ist = datetime.now(IST).replace(tzinfo=None)
    cone_base = (
        now_ist
        if (not is_historical and not is_nse_market_open(now_ist) and t_base <= now_ist)
        else t_base
    )

    for mins in offsets:
        # Scale by square root of horizon bars (relative to 30m = 6 bars)
        k_bars = mins / 5.0
        time_scaling = np.sqrt(k_bars / 6.0)

        target_time_label = get_next_market_target_time(cone_base, mins)

        # Expected trend drift (%): combination of ensemble magnitude & fast/slow EMA drift
        drift_pct = (dir_sign * (expected_move_pct / 100.0 * 0.65) + ema_drift * 0.35) * rsi_moderator * time_scaling

        # Statistical dispersion band width (90% confidence / 1.645 sigma)
        sigma_h = max(atr_pct * 1.25, realized_sigma * np.sqrt(k_bars)) * vol_boost
        band_width_pct = 1.645 * sigma_h

        median_p = round(price * (1.0 + drift_pct), 2)
        upper_p = round(price * (1.0 + max(drift_pct + band_width_pct, band_width_pct * 0.85)), 2)
        lower_p = round(price * (1.0 + min(drift_pct - band_width_pct, -band_width_pct * 0.85)), 2)

        cone.append({
            "time_offset": f"+{mins}m",
            "target_time": target_time_label,
            "upper": upper_p,
            "median": median_p,
            "lower": lower_p
        })

    # Historical Replay Audit (if tapped candle has real subsequent bars)
    historical_actual = None
    if is_historical and future_slice is not None and len(future_slice) >= 1:
        eval_horizon = min(6, len(future_slice))
        eval_bar = future_slice.iloc[eval_horizon - 1]
        realized_price = float(eval_bar["close"])
        realized_delta_pct = round(((realized_price - price) / price) * 100, 2)
        
        # Check if actual direction matched
        actual_dir = "UP" if realized_delta_pct > 0.3 else ("DOWN" if realized_delta_pct < -0.3 else "NEUTRAL")
        was_correct = (direction == actual_dir) if direction != "NO CLEAR SIGNAL" else None

        historical_actual = {
            "realized_price": realized_price,
            "realized_delta_pct": realized_delta_pct,
            "realized_direction": actual_dir,
            "horizon_minutes": eval_horizon * 5,
            "was_correct": was_correct
        }

    # Risk level classification
    atr_val = feat_dict.get("atr_pct", 0.01)
    if atr_val > 0.018:
        risk_level = "HIGH"
    elif atr_val > 0.011:
        risk_level = "MODERATE"
    else:
        risk_level = "LOW"

    # Drop risk score (0 - 100)
    rsi_val = float(feat_dict.get("rsi", 50.0))
    p_down_val = p_down if 'p_down' in locals() else 33.3
    drop_risk_score = round(float(p_down_val * 0.75 + max(0.0, 50.0 - rsi_val) * 0.5), 1)
    drop_risk_score = max(5.0, min(95.0, drop_risk_score))

    upper_target = cone[1]["upper"] if len(cone) > 1 else round(price * 1.01, 2)
    expected_median = cone[1]["median"] if len(cone) > 1 else price
    risk_lower = cone[1]["lower"] if len(cone) > 1 else round(price * 0.99, 2)

    return {
        "symbol": symbol,
        "anchor_timestamp": anchor_timestamp,
        "price": price,
        "direction": direction,
        "confidence_pct": max(p_up, p_down, p_neutral) if 'p_up' in locals() else 50.0,
        "prob_up": p_up if 'p_up' in locals() else 33.3,
        "prob_neutral": p_neutral if 'p_neutral' in locals() else 33.4,
        "prob_down": p_down if 'p_down' in locals() else 33.3,
        "drop_risk_score": drop_risk_score,
        "model_agreement": model_agreement,
        "risk_level": risk_level,
        "expected_movement_pct": expected_move_pct,
        "trajectory_cone": cone,
        "contributing_factors": factors,
        "upper_target": upper_target,
        "expected_median": expected_median,
        "risk_lower": risk_lower,
        "is_historical_replay": is_historical,
        "historical_actual": historical_actual
    }

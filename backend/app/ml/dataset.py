import math
from typing import Tuple, List, Dict, Any, Optional
from datetime import datetime
import pandas as pd
import numpy as np
import yfinance as yf
from app.services.market_provider import INDIAN_INSTRUMENTS

FEATURE_COLUMNS = [
    "ema_ratio_9_close",
    "ema_ratio_9_21",
    "ema_ratio_21_50",
    "macd_hist",
    "macd_hist_slope",
    "rsi_14",
    "roc_6",
    "roc_12",
    "atr_pct",
    "bb_width",
    "high_low_ratio",
    "volume_spike_ratio",
    "vwap_dist_pct",
    "session_sin_time",
    "session_cos_time"
]

def compute_ist_session_time(dt_series: pd.Series) -> Tuple[pd.Series, pd.Series]:
    """Compute cyclical sin/cos of IST market minutes since 09:15 AM (375 min session)."""
    # Convert timestamps to minutes from 09:15 AM
    def get_minutes(dt):
        if isinstance(dt, str):
            dt_clean = dt.replace(" IST", "").strip()
            dt = pd.to_datetime(dt_clean)
        hour = dt.hour
        minute = dt.minute
        total_mins = hour * 60 + minute
        market_open_mins = 9 * 60 + 15 # 555
        diff = (total_mins - market_open_mins) % 375
        return max(0, min(375, diff))

    mins = dt_series.apply(get_minutes)
    sin_time = np.sin(2 * np.pi * mins / 375.0)
    cos_time = np.cos(2 * np.pi * mins / 375.0)
    return pd.Series(sin_time, index=dt_series.index), pd.Series(cos_time, index=dt_series.index)


def compute_leakage_free_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes all features strictly using information available at or before timestamp t.
    Zero future lookahead!
    """
    df = df.copy()
    close = df["close"]
    high = df["high"]
    low = df["low"]
    volume = df["volume"].replace(0, np.nan).ffill().fillna(100000.0)

    # 1. EMAs
    ema9 = close.ewm(span=9, adjust=False).mean()
    ema21 = close.ewm(span=21, adjust=False).mean()
    ema50 = close.ewm(span=50, adjust=False).mean()
    
    df["ema_ratio_9_close"] = (close / ema9) - 1.0
    df["ema_ratio_9_21"] = (ema9 / ema21) - 1.0
    df["ema_ratio_21_50"] = (ema21 / ema50) - 1.0

    # 2. MACD (12, 26, 9)
    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    macd_line = ema12 - ema26
    macd_signal = macd_line.ewm(span=9, adjust=False).mean()
    macd_hist = macd_line - macd_signal
    df["macd_hist"] = macd_hist / (close + 1e-6)
    df["macd_hist_slope"] = df["macd_hist"].diff().fillna(0.0)

    # 3. RSI (14) - Wilder's smoothing
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.ewm(alpha=1/14, min_periods=14, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1/14, min_periods=14, adjust=False).mean()
    rs = avg_gain / (avg_loss + 1e-8)
    df["rsi_14"] = 100.0 - (100.0 / (1.0 + rs))

    # 4. Rate of Change (ROC)
    df["roc_6"] = close.pct_change(6).fillna(0.0)
    df["roc_12"] = close.pct_change(12).fillna(0.0)

    # 5. ATR(14)
    tr1 = high - low
    tr2 = (high - close.shift(1)).abs()
    tr3 = (low - close.shift(1)).abs()
    tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
    atr14 = tr.ewm(alpha=1/14, min_periods=14, adjust=False).mean()
    df["atr_pct"] = (atr14 / close).fillna(0.01)

    # 6. Bollinger Bands (20, 2)
    sma20 = close.rolling(20, min_periods=20).mean()
    std20 = close.rolling(20, min_periods=20).std()
    upper_bb = sma20 + 2 * std20
    lower_bb = sma20 - 2 * std20
    df["bb_width"] = ((upper_bb - lower_bb) / close).fillna(0.02)

    # 7. High-Low ratio
    df["high_low_ratio"] = ((high - low) / close).fillna(0.005)

    # 8. Volume Spike Ratio
    vol_mean_20 = volume.rolling(20, min_periods=5).mean()
    df["volume_spike_ratio"] = (volume / (vol_mean_20 + 1e-5)).clip(0.1, 10.0)

    # 9. VWAP Distance % (Cumulative rolling intraday)
    typical_price = (high + low + close) / 3.0
    cum_pv = (typical_price * volume).rolling(50, min_periods=5).sum()
    cum_vol = volume.rolling(50, min_periods=5).sum()
    vwap = cum_pv / (cum_vol + 1e-5)
    df["vwap_dist_pct"] = ((close - vwap) / vwap).fillna(0.0)

    # 10. Cyclical Session Time
    sin_time, cos_time = compute_ist_session_time(df["timestamp"])
    df["session_sin_time"] = sin_time
    df["session_cos_time"] = cos_time

    return df


def generate_labeled_dataset(horizon_candles: int = 6) -> pd.DataFrame:
    """
    Builds dataset for all 12 Indian instruments.
    Next 30m horizon (6 candles ahead on 5m chart).
    Target:
      UP (2): forward_return > +tau
      DOWN (0): forward_return < -tau
      NEUTRAL (1): otherwise
    Where tau = 0.65 * atr_pct(t).
    """
    all_dfs = []
    
    for inst in INDIAN_INSTRUMENTS:
        sym = inst["symbol"]
        df_inst = None
        
        # Try fetching real data via yfinance (up to 60 days on 5m)
        try:
            ticker = yf.Ticker(sym)
            raw = ticker.history(period="60d", interval="5m", timeout=3)
            if raw is not None and not raw.empty and len(raw) > 100:
                df_inst = pd.DataFrame({
                    "timestamp": [idx.strftime("%Y-%m-%d %H:%M:%S") for idx in raw.index],
                    "open": raw["Open"].values,
                    "high": raw["High"].values,
                    "low": raw["Low"].values,
                    "close": raw["Close"].values,
                    "volume": raw["Volume"].values,
                    "symbol": sym
                })
        except Exception:
            pass
            
        # Real candle retrieval from market provider if needed
        if df_inst is None or len(df_inst) < 150:
            from app.services.market_provider import market_provider
            raw_candles = market_provider.get_candles(sym, interval="5m", count=800)
            if raw_candles:
                df_inst = pd.DataFrame(raw_candles)
                df_inst["symbol"] = sym

        # Compute strictly historical features
        df_feats = compute_leakage_free_features(df_inst)

        # Compute target labels at t+horizon_candles (strictly for training/evaluating ground truth)
        future_close = df_feats["close"].shift(-horizon_candles)
        forward_return = (future_close - df_feats["close"]) / df_feats["close"]
        tau = 0.65 * df_feats["atr_pct"]

        # Classification label: 0=DOWN, 1=NEUTRAL, 2=UP
        labels = pd.Series(1, index=df_feats.index) # Default neutral
        labels[forward_return > tau] = 2            # UP
        labels[forward_return < -tau] = 0           # DOWN

        df_feats["forward_return_30m"] = forward_return
        df_feats["target_direction"] = labels
        df_feats["target_magnitude"] = (forward_return.abs() * 100.0) # Expected move in %

        # Drop the last horizon_candles (since they don't have future ground truth yet) and initial burn-in periods
        valid_df = df_feats.dropna(subset=FEATURE_COLUMNS + ["forward_return_30m"]).iloc[50:-horizon_candles]
        all_dfs.append(valid_df)

    combined_df = pd.concat(all_dfs, ignore_index=True)
    return combined_df

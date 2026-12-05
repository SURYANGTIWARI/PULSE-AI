from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class TrajectoryPoint(BaseModel):
    time_offset: str
    target_time: str
    upper: float
    median: float
    lower: float

class TapForecastRequest(BaseModel):
    symbol: str
    candle_timestamp: str
    price: float
    historical_candles: Optional[List[Dict[str, Any]]] = None

class ForecastResponse(BaseModel):
    id: str
    symbol: str
    anchor_timestamp: str
    direction: str                     # UP | DOWN | NEUTRAL | NO_SIGNAL
    confidence_pct: float
    prob_up: float
    prob_neutral: float
    prob_down: float
    drop_risk_score: Optional[float] = None
    model_agreement: str               # e.g., "3/3 Models Agree"
    risk_level: str                    # LOW | MODERATE | HIGH | EXTREME
    expected_movement_pct: float
    trajectory_cone: List[TrajectoryPoint]
    horizons: Optional[List[Dict[str, Any]]] = None
    rvol: Optional[float] = None
    mtf_1h_bias: Optional[str] = None
    high_volatility_window: Optional[bool] = False
    volatility_window_label: Optional[str] = None
    contributing_factors: List[str]
    upper_target: Optional[float] = None
    expected_median: Optional[float] = None
    risk_lower: Optional[float] = None
    is_historical_replay: bool
    historical_actual: Optional[Dict[str, Any]] = None
    disclaimer: str = "Probabilistic AI analytics for educational & paper-trading evaluation only. Not SEBI-registered investment advice."

export type SignalDirection = 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'NO_CLEAR_SIGNAL';
export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME';
export type DataSystemStatus = 'SYSTEM_AWAITING_MODEL' | 'CALIBRATION_PREVIEW' | 'LIVE_STREAM';
export type MarketInstrument = 
  | 'NIFTY 50' 
  | 'BANK NIFTY' 
  | 'SENSEX'
  | 'RELIANCE' 
  | 'TCS' 
  | 'HDFCBANK' 
  | 'INFY' 
  | 'ICICIBANK' 
  | 'SBIN' 
  | 'BHARTIARTL' 
  | 'TATAMOTORS' 
  | 'ITC' 
  | 'LT'
  | (string & {});

export type SessionStatus = 'MARKET OPEN' | 'MARKET CLOSED' | 'PRE-MARKET' | 'LIVE MARKET SESSION ACTIVE' | 'MARKET CLOSED • SHOWING LAST SESSION';
export type ChartInterval = '1m' | '5m' | '15m' | '1h' | '1d' | '1w' | '1mo' | '1y';

export type SentienceState = 'BULLISH_PROFIT' | 'BEARISH_WARNING' | 'EXIT_ALERT' | 'NEUTRAL_EQUILIBRIUM';

export interface InteractiveCandle {
  id: string;
  time: string;
  timestampMs: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isLive?: boolean;
  historicalSimulation?: {
    predictedDirection: SignalDirection;
    confidence: number;
    expectedMovePct: number;
    actualMovePct: number;
    outcome: 'VERIFIED_CORRECT' | 'INVALIDATED' | 'SIDEWAYS_EXIT';
    rationale: string;
  };
}

export interface EntryHorizonSnapshot {
  direction: 'UP' | 'DOWN' | 'SIDEWAYS' | string;
  target_price: number;
  expected_change_pct: number;
  confidence_pct: number;
  target_time?: string | null;
  badge_tag?: string | null;
  tag?: string | null;
}

export interface HorizonForecast {
  horizon_key: '5m' | '15m' | '30m' | '1h' | string;
  title: string;
  minutes: number;
  target_time: string;
  is_next_session?: boolean;
  direction: 'UP' | 'DOWN' | 'SIDEWAYS';
  badge_tag?: string | null;
  tag?: string | null;
  is_counter_trend?: boolean;
  mtf_aligned?: boolean;
  target_price: number;
  move_pct: number;
  upper_bound?: number;
  lower_bound?: number;
  confidence_pct: number;
  rvol?: number;
}

export interface ForecastCone {
  originCandleId: string;
  originPrice: number;
  upperPath: number[];
  medianPath: number[];
  lowerPath: number[];
  probabilities: {
    up: number;
    neutral: number;
    down: number;
  };
  expectedMovementPct: number;
  isNoClearSignal: boolean;
  reversalProbability: number;
  modelAgreement: string;
  contributingFactors?: string[];
  horizons?: HorizonForecast[];
  rvol?: number;
  mtf1hBias?: string;
  highVolatilityWindow?: boolean;
  volatilityWindowLabel?: string | null;
  newsSentiment?: {
    sentiment_delta: number;
    headline_count: number;
    impact: string;
    is_live_news_integrated: boolean;
  } | null;
}

export interface LoggedPosition {
  id: string;
  instrument: MarketInstrument;
  type: 'LONG' | 'SHORT';
  entryPrice: number;
  currentPrice: number;
  quantity: number;
  stopLoss: number;
  targetPrice: number;
  pnl: number;
  pnlPct: number;
  reversalRiskScore: number; // 0 to 100%
  exitUrgency: 'HOLD' | 'PREPARE_EXIT' | 'OPTIMAL_EXIT_WINDOW';
  exhaustionSignals: string[];
}

export interface MarketPrediction {
  id: string;
  instrument: MarketInstrument;
  timestamp: string;
  horizonMinutes: number;
  direction: SignalDirection;
  probabilities: {
    up: number;
    neutral: number;
    down: number;
  };
  expectedMovementPct: number;
  confidenceScore: number;
  riskLevel: RiskLevel;
  modelAgreement: string;
  status: DataSystemStatus;
  keyFactors: string[];
  invalidationLevel: number;
  targetHorizonPrice: number;
}

export interface ModelRunMetrics {
  id: string;
  model_name: string;
  trained_at: string;
  oos_accuracy: number;
  brier_score: number;
  baseline_lr_accuracy: number;
  xgb_accuracy: number;
  lgbm_accuracy: number;
  precision_recall: {
    DOWN: { precision: number; recall: number; f1: number };
    NEUTRAL: { precision: number; recall: number; f1: number };
    SIDEWAYS?: { precision: number; recall: number; f1: number };
    UP: { precision: number; recall: number; f1: number };
  };
  confusion_matrix: number[][];
  fold_scores: Array<{
    fold: number;
    train_samples: number;
    val_samples: number;
    accuracy: number;
    brier_score: number;
    purge_gap?: number;
    lr_accuracy?: number;
    xgb_accuracy?: number;
    lgbm_accuracy?: number;
  }>;
  feature_importances: Array<{
    feature: string;
    importance: number;
  }>;
  train_sample_count: number;
  val_sample_count: number;
  status: string;
  notes?: string;
}

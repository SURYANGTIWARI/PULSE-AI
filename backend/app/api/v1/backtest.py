from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from app.services.backtest_service import run_walk_forward_backtest

router = APIRouter(prefix="/backtest", tags=["Walk-Forward Backtesting"])

class BacktestRequest(BaseModel):
    symbol: str = "^NSEI"
    lookback_days: int = Field(30, ge=7, le=90)
    initial_capital: float = Field(100000.0, ge=10000.0, le=10000000.0)
    confidence_threshold: float = Field(0.55, ge=0.45, le=0.85)

class EquityPoint(BaseModel):
    time: Any
    value: float

class BacktestResponse(BaseModel):
    symbol: str
    lookback_days: int
    initial_capital: float
    final_capital: float
    cumulative_return_pct: float
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate: float
    profit_factor: float
    max_drawdown_pct: float
    sharpe_ratio: float
    transaction_costs_paid: float
    equity_curve: List[EquityPoint]

@router.get("", response_model=BacktestResponse)
def get_default_backtest():
    return execute_backtest(BacktestRequest())


@router.post("", response_model=BacktestResponse)
@router.post("/run", response_model=BacktestResponse)
def execute_backtest(req: BacktestRequest):
    try:
        results = run_walk_forward_backtest(
            symbol=req.symbol,
            lookback_days=req.lookback_days,
            initial_capital=req.initial_capital,
            confidence_threshold=req.confidence_threshold
        )
        return results
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Backtest error: {str(e)}")

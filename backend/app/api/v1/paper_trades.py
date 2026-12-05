import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

from app.core.database import get_db
from app.models.paper_trade import PaperPortfolio, PaperPosition
from app.services.market_provider import market_provider

router = APIRouter(prefix="/paper-trades", tags=["Simulated Paper Trading"])

class OrderRequest(BaseModel):
    symbol: str = "NIFTY 50"
    side: str = Field("BUY", pattern="^(BUY|SELL)$")
    quantity: int = Field(50, ge=1, le=10000)
    price: Optional[float] = None

class PaperPositionSchema(BaseModel):
    id: str
    symbol: str
    side: str
    entry_price: float
    quantity: int
    current_price: float
    unrealized_pnl: float
    unrealized_pnl_pct: float
    realized_pnl: float
    status: str
    created_at: datetime
    closed_at: Optional[datetime] = None

class PortfolioSummaryResponse(BaseModel):
    virtual_balance: float
    starting_balance: float
    total_realized_pnl: float
    total_unrealized_pnl: float
    net_portfolio_value: float
    open_positions_count: int
    positions: List[PaperPositionSchema]

def get_or_create_portfolio(db: Session) -> PaperPortfolio:
    port = db.query(PaperPortfolio).filter(PaperPortfolio.id == "default").first()
    if not port:
        port = PaperPortfolio(id="default", virtual_balance=1000000.0, starting_balance=1000000.0, realized_pnl=0.0)
        db.add(port)
        db.commit()
        db.refresh(port)
    return port

def resolve_spot_price(symbol: str) -> float:
    # Single Source of Truth Spot Price for all 2,660+ stocks & indices
    quote = market_provider.get_quote(symbol)
    if quote and quote.get("spot_price"):
        return float(quote["spot_price"])
    candles = market_provider.get_candles(symbol, interval="5m", count=5)
    if candles:
        return float(candles[-1]["close"])
    raise HTTPException(status_code=404, detail=f"No authentic market spot price available for {symbol}")

@router.get("", response_model=PortfolioSummaryResponse)
@router.get("/portfolio", response_model=PortfolioSummaryResponse)
def get_portfolio_summary(db: Session = Depends(get_db)):
    port = get_or_create_portfolio(db)
    open_positions = db.query(PaperPosition).filter(PaperPosition.status == "OPEN").all()
    
    total_unrealized = 0.0
    total_blocked_margin = 0.0
    position_schemas = []

    for pos in open_positions:
        cur_p = resolve_spot_price(pos.symbol)
        pos.current_price = cur_p

        if pos.side == "BUY":
            delta = cur_p - pos.entry_price
        else:  # SELL (Short)
            delta = pos.entry_price - cur_p

        pos.unrealized_pnl = round(delta * pos.quantity, 2)
        pnl_pct = round((delta / pos.entry_price) * 100, 2) if pos.entry_price > 0 else 0.0
        total_unrealized += pos.unrealized_pnl
        total_blocked_margin += (pos.entry_price * pos.quantity) * 0.15

        position_schemas.append(PaperPositionSchema(
            id=pos.id,
            symbol=pos.symbol,
            side=pos.side,
            entry_price=pos.entry_price,
            quantity=pos.quantity,
            current_price=cur_p,
            unrealized_pnl=pos.unrealized_pnl,
            unrealized_pnl_pct=pnl_pct,
            realized_pnl=pos.realized_pnl,
            status=pos.status,
            created_at=pos.created_at,
            closed_at=pos.closed_at
        ))

    db.commit()  # Save updated mark-to-market prices

    net_value = round(port.virtual_balance + total_blocked_margin + total_unrealized, 2)

    return PortfolioSummaryResponse(
        virtual_balance=round(port.virtual_balance, 2),
        starting_balance=round(port.starting_balance, 2),
        total_realized_pnl=round(port.realized_pnl, 2),
        total_unrealized_pnl=round(total_unrealized, 2),
        net_portfolio_value=net_value,
        open_positions_count=len(open_positions),
        positions=position_schemas
    )

@router.post("/order", response_model=PaperPositionSchema)
def place_order(req: OrderRequest, db: Session = Depends(get_db)):
    port = get_or_create_portfolio(db)

    exec_price = req.price if (req.price and req.price > 0) else resolve_spot_price(req.symbol)
    required_margin = round((exec_price * req.quantity) * 0.15, 2)  # 15% intraday margin

    if port.virtual_balance < required_margin:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient virtual margin. Required: ₹{required_margin:,.2f}, Available: ₹{port.virtual_balance:,.2f}"
        )

    port.virtual_balance = round(port.virtual_balance - required_margin, 2)

    pos_id = str(uuid.uuid4())
    pos = PaperPosition(
        id=pos_id,
        symbol=req.symbol,
        side=req.side.upper(),
        entry_price=round(exec_price, 2),
        quantity=req.quantity,
        current_price=round(exec_price, 2),
        unrealized_pnl=0.0,
        realized_pnl=0.0,
        status="OPEN"
    )
    db.add(pos)
    db.commit()
    db.refresh(pos)

    return PaperPositionSchema(
        id=pos.id,
        symbol=pos.symbol,
        side=pos.side,
        entry_price=pos.entry_price,
        quantity=pos.quantity,
        current_price=pos.current_price,
        unrealized_pnl=0.0,
        unrealized_pnl_pct=0.0,
        realized_pnl=0.0,
        status=pos.status,
        created_at=pos.created_at,
        closed_at=None
    )

@router.post("/close/{position_id}")
def close_order(position_id: str, db: Session = Depends(get_db)):
    pos = db.query(PaperPosition).filter(PaperPosition.id == position_id).first()
    if not pos:
        raise HTTPException(status_code=404, detail="Paper position not found")
    if pos.status == "CLOSED":
        raise HTTPException(status_code=400, detail="Position already closed")

    port = get_or_create_portfolio(db)
    cur_p = resolve_spot_price(pos.symbol)
    
    if pos.side == "BUY":
        delta = cur_p - pos.entry_price
    else:
        delta = pos.entry_price - cur_p

    realized = round(delta * pos.quantity, 2)
    margin_released = round((pos.entry_price * pos.quantity) * 0.15, 2)
    pos.current_price = cur_p
    pos.realized_pnl = realized
    pos.unrealized_pnl = 0.0
    pos.status = "CLOSED"
    pos.closed_at = datetime.utcnow()

    # Release margin + credit/debit realized P&L cleanly
    port.virtual_balance = round(port.virtual_balance + margin_released + realized, 2)
    port.realized_pnl = round(port.realized_pnl + realized, 2)
    db.commit()

    return {
        "status": "SUCCESS",
        "message": f"Position on {pos.symbol} closed at ₹{cur_p:.2f}",
        "realized_pnl": realized,
        "new_virtual_balance": round(port.virtual_balance, 2)
    }

@router.post("/reset")
def reset_portfolio(db: Session = Depends(get_db)):
    port = get_or_create_portfolio(db)
    port.virtual_balance = 1000000.0
    port.starting_balance = 1000000.0
    port.realized_pnl = 0.0
    
    # Close all open positions
    db.query(PaperPosition).filter(PaperPosition.status == "OPEN").update({
        "status": "CLOSED",
        "closed_at": datetime.utcnow()
    })
    db.commit()

    return {
        "status": "SUCCESS",
        "message": "Virtual portfolio reset to initial balance of ₹10,00,000.00"
    }

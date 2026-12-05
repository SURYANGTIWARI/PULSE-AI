import React, { useState, useEffect, useRef } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import {
  Briefcase,
  RotateCcw,
  Plus,
  AlertCircle,
  ShieldCheck,
  History,
  Award,
  CheckCircle2,
  Search,
  ChevronDown,
} from 'lucide-react';
import { EntryHorizonSnapshot } from '../types';
import { EntryHorizonSnapshotStrip } from '../components/terminal/EntryHorizonSnapshotStrip';
import { ALL_INDIAN_STOCKS } from '../context/MarketContext';
import { apiUrl } from '../utils/api';

interface ClosedGuardTrade {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT' | string;
  entry_price: number;
  quantity: number;
  exit_price?: number | null;
  realized_pnl: number;
  pnl_pct: number;
  started_at: string;
  closed_at?: string | null;
  entry_horizons?: Record<string, EntryHorizonSnapshot> | null;
  entry_mtf_bias?: string | null;
  entry_rvol?: number | null;
  ai_direction_verified?: boolean | null;
}

interface PositionHistorySummary {
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate_pct: number;
  total_realized_pnl: number;
  avg_pnl_pct: number;
  trades: ClosedGuardTrade[];
}

interface PaperPosition {
  id: string | number;
  symbol: string;
  side: 'BUY' | 'SELL' | string;
  quantity: number;
  entry_price: number;
  current_price: number;
  unrealized_pnl: number;
  unrealized_pnl_pct?: number;
  pnl_percent?: number;
  realized_pnl?: number;
  status?: string;
  is_open?: boolean;
  created_at?: string;
}

interface PortfolioState {
  virtual_balance: number;
  starting_balance: number;
  total_realized_pnl?: number;
  realized_pnl?: number;
  total_unrealized_pnl?: number;
  unrealized_pnl?: number;
  net_portfolio_value?: number;
  total_portfolio_value?: number;
  open_positions_count: number;
  positions: PaperPosition[];
}

interface SearchableInstrument {
  symbol: string;
  ticker: string;
  displayName: string;
  sector?: string;
  lastPrice?: number;
}

const safeNum = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const formatIstTimestamp = (isoStr?: string | null): string => {
  if (!isoStr) return '—';
  try {
    const normalized = isoStr.endsWith('Z') || isoStr.includes('+') ? isoStr : `${isoStr}Z`;
    const dt = new Date(normalized);
    if (isNaN(dt.getTime())) return isoStr;
    return (
      dt.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' IST'
    );
  } catch {
    return isoStr;
  }
};

export const PaperTradingPage: React.FC = () => {
  const [portfolio, setPortfolio] = useState<PortfolioState | null>(null);
  const [guardHistory, setGuardHistory] = useState<PositionHistorySummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Searchable instruments catalog (Core live instruments + all 2,660+ NSE stocks)
  const [coreInstruments, setCoreInstruments] = useState<SearchableInstrument[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Order form state
  const [orderSymbol, setOrderSymbol] = useState<string>('RELIANCE');
  const [orderDisplayName, setOrderDisplayName] = useState<string>('RELIANCE • Reliance Industries');
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderQty, setOrderQty] = useState<number>(20);
  const [orderPrice, setOrderPrice] = useState<number>(1382.1);
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [closingOrderId, setClosingOrderId] = useState<string | number | null>(null);

  const fetchInstruments = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/market/instruments'));
      if (res.ok) {
        const data: any[] = await res.json();
        const mapped: SearchableInstrument[] = data.map((d) => ({
          symbol: d.symbol,
          ticker: d.display_name || d.symbol,
          displayName: `${d.display_name || d.symbol} (${d.symbol})`,
          sector: d.sector,
          lastPrice: safeNum(d.last_price, safeNum(d.base_price, 0)),
        }));
        setCoreInstruments(mapped);
        const rel = mapped.find((m) => m.symbol.includes('RELIANCE'));
        if (rel && rel.lastPrice && rel.lastPrice > 0) {
          setOrderPrice((prev) => (prev === 1382.1 ? rel.lastPrice! : prev));
        }
      }
    } catch {
      // fallback seamlessly to ALL_INDIAN_STOCKS
    }
  };

  const fetchGuardHistory = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/positions/history'));
      if (res.ok) {
        const data: PositionHistorySummary = await res.json();
        setGuardHistory(data);
      }
    } catch (err) {
      console.error('Failed to load position guard history:', err);
    }
  };

  const fetchPortfolio = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/paper-trades/portfolio'));
      if (res.ok) {
        const data = await res.json();
        setPortfolio(data);
      }
    } catch (err) {
      console.error('Failed to load paper trading portfolio:', err);
    }
  };

  useEffect(() => {
    fetchInstruments();
    fetchPortfolio();
    fetchGuardHistory();
    const interval = window.setInterval(() => {
      fetchPortfolio();
      fetchGuardHistory();
    }, 5000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  // Combine core live quotes + all 2,660+ NSE stocks for instant client-side filtering
  const filteredInstruments = React.useMemo(() => {
    const combined: SearchableInstrument[] = [...coreInstruments];
    const seen = new Set(combined.map((c) => c.symbol.toUpperCase()));
    for (const s of ALL_INDIAN_STOCKS) {
      if (!seen.has(s.symbol.toUpperCase())) {
        seen.add(s.symbol.toUpperCase());
        combined.push({
          symbol: s.symbol,
          ticker: s.ticker,
          displayName: `${s.ticker} — ${s.name}`,
          sector: s.sector,
          lastPrice: safeNum(s.base_price, 0),
        });
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return combined.slice(0, 40);
    return combined
      .filter(
        (item) =>
          item.symbol.toLowerCase().includes(q) ||
          item.ticker.toLowerCase().includes(q) ||
          item.displayName.toLowerCase().includes(q) ||
          (item.sector && item.sector.toLowerCase().includes(q))
      )
      .slice(0, 40);
  }, [coreInstruments, searchQuery]);

  const handleSelectInstrument = async (inst: SearchableInstrument) => {
    setOrderSymbol(inst.symbol);
    setOrderDisplayName(inst.displayName);
    setSearchQuery('');
    setIsDropdownOpen(false);
    if (inst.lastPrice && inst.lastPrice > 0) {
      setOrderPrice(inst.lastPrice);
    }
    // Also fetch latest spot price from backend for exact execution quote
    try {
      const res = await fetch(
        apiUrl(`/api/v1/market/candles?symbol=${encodeURIComponent(inst.symbol)}&interval=5m&count=15`)
      );
      if (res.ok) {
        const d = await res.json();
        const spot = safeNum(d?.ref_spot_price, 0);
        if (spot > 0) setOrderPrice(spot);
      }
    } catch {
      // keep fallback base price
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingOrder(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/v1/paper-trades/order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: orderSymbol,
          side: orderSide,
          quantity: Math.max(1, Number(orderQty) || 1),
          price: safeNum(orderPrice, 0) > 0 ? safeNum(orderPrice) : undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to place order');
      }

      await fetchPortfolio();
    } catch (err: any) {
      setError(err.message || 'Order submission failed');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleClosePosition = async (id: string | number) => {
    setClosingOrderId(id);
    try {
      const res = await fetch(apiUrl(`/api/v1/paper-trades/close/${id}`), {
        method: 'POST',
      });
      if (res.ok) {
        await fetchPortfolio();
      }
    } catch (err) {
      console.error('Failed to close position:', err);
    } finally {
      setClosingOrderId(null);
    }
  };

  const handleResetPortfolio = async () => {
    if (!window.confirm('Reset virtual paper portfolio back to initial ₹10,00,000 capital?')) {
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/v1/paper-trades/reset'), {
        method: 'POST',
      });
      if (res.ok) {
        await fetchPortfolio();
      }
    } catch (err) {
      console.error('Failed to reset portfolio:', err);
    }
  };

  // Strict NaN-safe numeric bindings aligned with backend PortfolioSummaryResponse
  const virtualBalance = portfolio ? safeNum(portfolio.virtual_balance, 1000000) : 1000000;
  const startingBalance = portfolio ? safeNum(portfolio.starting_balance, 1000000) : 1000000;
  const realizedPnl = portfolio
    ? safeNum(portfolio.total_realized_pnl ?? portfolio.realized_pnl, 0)
    : 0;
  const unrealizedPnl = portfolio
    ? safeNum(portfolio.total_unrealized_pnl ?? portfolio.unrealized_pnl, 0)
    : 0;
  const netPortfolioValue = portfolio
    ? safeNum(portfolio.net_portfolio_value ?? portfolio.total_portfolio_value, virtualBalance + unrealizedPnl)
    : 1000000;
  const totalPnl = realizedPnl + unrealizedPnl;
  const totalPnlPct = startingBalance > 0 ? (totalPnl / startingBalance) * 100 : 0;

  const openPositions = (portfolio?.positions || []).filter(
    (p) => p.status === 'OPEN' || p.is_open === true
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-gold" />
            <h1 className="text-2xl font-bold text-silver-bright font-sans">Simulated Paper Trading Terminal</h1>
          </div>
          <p className="text-xs text-silver-muted mt-1">
            Virtual ₹10,00,000 portfolio execution testing AI model conviction risk-free with live 5s mark-to-market tracking
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleResetPortfolio}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-charcoal-surface border border-charcoal-border text-crimson-bear hover:border-crimson-bear/40 flex items-center gap-1.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Portfolio
          </button>
          <DataStatusTag status="LIVE_STREAM" note="Auditable Virtual Ledger" />
        </div>
      </div>

      {/* Portfolio Balance KPI Cards (NaN-free) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Available Cash Balance</span>
          <div className="text-2xl font-bold text-silver-bright">
            ₹{Math.round(virtualBalance).toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-silver-muted">Starting: ₹{Math.round(startingBalance).toLocaleString('en-IN')}</span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Total Portfolio Value</span>
          <div className="text-2xl font-bold text-gold-light">
            ₹{Math.round(netPortfolioValue).toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-silver-muted">Cash + Margin + Open MTM Value</span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Total Combined P&amp;L</span>
          <div className={`text-2xl font-bold ${totalPnl >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
            {totalPnl >= 0 ? '+₹' : '-₹'}{Math.abs(Math.round(totalPnl)).toLocaleString('en-IN')}
          </div>
          <span className={`text-[10px] ${totalPnl >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
            {totalPnlPct >= 0 ? '+' : ''}{totalPnlPct.toFixed(2)}% Overall Return
          </span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Open Positions</span>
          <div className="text-2xl font-bold text-silver-bright">
            {openPositions.length} Active
          </div>
          <span className="text-[10px] text-silver-muted">
            Realized P&amp;L: {realizedPnl >= 0 ? '+₹' : '-₹'}{Math.abs(Math.round(realizedPnl)).toLocaleString('en-IN')}
          </span>
        </GlassCard>
      </div>

      {/* Place Order & Position Management */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Placement Form */}
        <GlassCard className="p-5 space-y-4">
          <div className="border-b border-charcoal-border pb-3">
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">Place Virtual Order</h3>
            <p className="text-[11px] text-silver-muted">Search any NSE stock or index for instant simulated entry</p>
          </div>

          <form onSubmit={handlePlaceOrder} className="space-y-4">
            {/* Searchable All-NSE Instrument Selector */}
            <div ref={dropdownRef} className="relative">
              <label className="text-[10px] text-silver-muted uppercase block mb-1">
                Instrument (All {ALL_INDIAN_STOCKS.length}+ NSE Stocks &amp; Indices)
              </label>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full bg-charcoal-surface border border-charcoal-border hover:border-gold/50 text-silver-bright text-xs rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 outline-none"
              >
                <span className="truncate font-semibold">{orderDisplayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-gold flex-shrink-0" />
              </button>

              {isDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 rounded-xl bg-charcoal border border-gold/40 shadow-2xl overflow-hidden">
                  <div className="p-2 border-b border-charcoal-border flex items-center gap-2 bg-obsidian">
                    <Search className="w-3.5 h-3.5 text-gold flex-shrink-0" />
                    <input
                      type="text"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search symbol or company (e.g. ZOMATO, INFY, NIFTY)..."
                      className="w-full bg-transparent text-xs text-silver-bright outline-none placeholder:text-silver-muted/60"
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-charcoal-border/50">
                    {filteredInstruments.length > 0 ? (
                      filteredInstruments.map((inst) => (
                        <button
                          key={inst.symbol}
                          type="button"
                          onClick={() => handleSelectInstrument(inst)}
                          className="w-full px-3 py-2 text-left text-xs hover:bg-gold/10 flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="truncate">
                            <span className="font-bold text-silver-bright block truncate">{inst.displayName}</span>
                            {inst.sector && <span className="text-[10px] text-silver-muted">{inst.sector}</span>}
                          </div>
                          {inst.lastPrice && inst.lastPrice > 0 ? (
                            <span className="text-[11px] font-bold text-gold flex-shrink-0">
                              ₹{inst.lastPrice.toFixed(1)}
                            </span>
                          ) : null}
                        </button>
                      ))
                    ) : (
                      <div className="p-3 text-center text-[11px] text-silver-muted">No matching instruments</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Side */}
            <div>
              <label className="text-[10px] text-silver-muted uppercase block mb-1">Position Side</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrderSide('BUY')}
                  className={`py-2 rounded-lg font-bold text-xs border transition-all ${
                    orderSide === 'BUY'
                      ? 'bg-emerald-bull/20 border-emerald-bull text-emerald-bull'
                      : 'bg-charcoal-surface border-charcoal-border text-silver-muted hover:text-silver-bright'
                  }`}
                >
                  BUY (LONG)
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSide('SELL')}
                  className={`py-2 rounded-lg font-bold text-xs border transition-all ${
                    orderSide === 'SELL'
                      ? 'bg-crimson-bear/20 border-crimson-bear text-crimson-bear'
                      : 'bg-charcoal-surface border-charcoal-border text-silver-muted hover:text-silver-bright'
                  }`}
                >
                  SELL (SHORT)
                </button>
              </div>
            </div>

            {/* Qty & Price */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-silver-muted uppercase block mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={orderQty}
                  onChange={(e) => setOrderQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-silver-muted uppercase block mb-1">Simulated Price (₹)</label>
                <input
                  type="number"
                  step="0.05"
                  value={orderPrice}
                  onChange={(e) => setOrderPrice(parseFloat(e.target.value) || 0)}
                  className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="p-2.5 bg-crimson-glow border border-crimson-bear/40 text-crimson-bear text-[11px] rounded-lg flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingOrder}
              className={`w-full py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-2 border transition-all shadow-md ${
                orderSide === 'BUY'
                  ? 'bg-emerald-bull/20 hover:bg-emerald-bull/30 border-emerald-bull text-emerald-bull'
                  : 'bg-crimson-bear/20 hover:bg-crimson-bear/30 border-crimson-bear text-crimson-bear'
              }`}
            >
              <Plus className="w-4 h-4" />
              {submittingOrder ? 'Submitting Order...' : `Execute Simulated ${orderSide} Order`}
            </button>
          </form>
        </GlassCard>

        {/* Active Positions Table */}
        <GlassCard className="p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-charcoal-border pb-3">
            <div>
              <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">Active Open Positions</h3>
              <p className="text-[11px] text-silver-muted">Live 5-second Mark-to-Market unrealized profit &amp; loss</p>
            </div>
            <span className="text-xs text-gold font-bold">
              {openPositions.length} Open
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] text-silver-muted uppercase border-b border-charcoal-border">
                <tr>
                  <th className="pb-2">Contract</th>
                  <th className="pb-2">Side</th>
                  <th className="pb-2 text-right">Qty</th>
                  <th className="pb-2 text-right">Avg Entry</th>
                  <th className="pb-2 text-right">LTP</th>
                  <th className="pb-2 text-right">Net P&amp;L (₹)</th>
                  <th className="pb-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-border">
                {openPositions.length > 0 ? (
                  openPositions.map((pos) => {
                    const upnl = safeNum(pos.unrealized_pnl, 0);
                    const upnlPct = safeNum(pos.unrealized_pnl_pct ?? pos.pnl_percent, 0);
                    const entryP = safeNum(pos.entry_price, 0);
                    const curP = safeNum(pos.current_price, entryP);
                    const isProfitable = upnl >= 0;
                    return (
                      <tr key={pos.id} className="hover:bg-charcoal-surface/40 transition-colors">
                        <td className="py-3 font-bold text-silver-bright">{pos.symbol}</td>
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            pos.side === 'BUY' ? 'bg-emerald-glow text-emerald-bull' : 'bg-crimson-glow text-crimson-bear'
                          }`}>
                            {pos.side}
                          </span>
                        </td>
                        <td className="py-3 text-right font-medium">{pos.quantity}</td>
                        <td className="py-3 text-right text-silver-muted">₹{entryP.toFixed(2)}</td>
                        <td className="py-3 text-right font-bold text-silver-bright">₹{curP.toFixed(2)}</td>
                        <td className={`py-3 text-right font-bold ${isProfitable ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
                          {isProfitable ? '+₹' : '-₹'}{Math.abs(upnl).toFixed(2)} ({upnlPct >= 0 ? '+' : ''}{upnlPct.toFixed(2)}%)
                        </td>
                        <td className="py-3 text-center">
                          <button
                            onClick={() => handleClosePosition(pos.id)}
                            disabled={closingOrderId === pos.id}
                            className="px-2.5 py-1 rounded bg-charcoal-surface border border-charcoal-border hover:border-crimson-bear/50 text-silver-muted hover:text-crimson-bear text-[10px] font-bold transition-colors disabled:opacity-50"
                          >
                            {closingOrderId === pos.id ? 'CLOSING...' : 'CLOSE'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-silver-muted text-xs">
                      No open paper positions. Place a simulated order from the panel on the left to start testing AI conviction!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      {/* Persistent Closed Position Guard Trade History (Local SQLite) */}
      <GlassCard variant="gold" className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-3">
          <div>
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase flex items-center gap-2">
              <History className="w-4 h-4 text-gold" />
              <span>Position Guard Closed Trade Ledger (Local SQLite)</span>
            </h3>
            <p className="text-[11px] text-silver-muted">
              Permanently persisted closed exit-guard trades from your Terminal sessions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-charcoal border border-charcoal-border text-silver">
              Trades: <strong>{guardHistory?.total_trades ?? 0}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-charcoal border border-charcoal-border text-gold flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              Win Rate: <strong>{safeNum(guardHistory?.win_rate_pct, 0).toFixed(1)}%</strong>
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg bg-charcoal border border-charcoal-border font-bold ${
                safeNum(guardHistory?.total_realized_pnl, 0) >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'
              }`}
            >
              Realized:{' '}
              {safeNum(guardHistory?.total_realized_pnl, 0) >= 0 ? '+₹' : '-₹'}
              {Math.abs(safeNum(guardHistory?.total_realized_pnl, 0)).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {guardHistory?.trades && guardHistory.trades.length > 0 ? (
            guardHistory.trades.map((trade) => {
              const rpnl = safeNum(trade.realized_pnl, 0);
              const rpnlPct = safeNum(trade.pnl_pct, 0);
              const isWin = rpnl >= 0;
              const entryVal = safeNum(trade.entry_price, 0);
              const entryTotalValue = entryVal * safeNum(trade.quantity, 1);
              const exitVal = trade.exit_price != null ? safeNum(trade.exit_price, 0) : null;
              const exitTotalValue = exitVal != null ? exitVal * safeNum(trade.quantity, 1) : null;

              return (
                <div
                  key={trade.id}
                  className="p-4 rounded-xl bg-obsidian border border-charcoal-border space-y-3 hover:border-gold/40 transition-colors"
                >
                  {/* Primary Trade Summary Row */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-sans font-bold text-base text-silver-bright">{trade.symbol}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          trade.side === 'LONG'
                            ? 'bg-emerald-glow text-emerald-bull'
                            : 'bg-crimson-glow text-crimson-bear'
                        }`}
                      >
                        {trade.side}
                      </span>
                      <span className="text-xs text-silver-muted">
                        Qty: <strong className="text-silver-bright">{trade.quantity}</strong>
                      </span>

                      {trade.ai_direction_verified === true && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-bull text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          AI DIRECTION VERIFIED ✓
                        </span>
                      )}
                      {trade.ai_direction_verified === false && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-crimson-glow border border-crimson-bear/40 text-crimson-bear text-[10px] font-bold">
                          <AlertCircle className="w-3 h-3" />
                          COUNTER-MOVE
                        </span>
                      )}
                    </div>

                    <div className={`text-sm font-bold ${isWin ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
                      Realized P&amp;L:{' '}
                      {isWin ? '+₹' : '-₹'}
                      {Math.abs(rpnl).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      ({rpnlPct >= 0 ? '+' : ''}
                      {rpnlPct.toFixed(2)}%)
                    </div>
                  </div>

                  {/* Entry & Exit Valuation Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1 border-t border-charcoal-border/60">
                    <div className="p-2.5 rounded-lg bg-charcoal-surface/60 border border-charcoal-border">
                      <span className="text-[9px] text-silver-muted block uppercase">ENTRY PRICE &amp; VALUE</span>
                      <span className="font-bold text-silver-bright">₹{entryVal.toFixed(2)}</span>
                      <span className="text-[10px] text-silver-muted block">
                        Value: ₹{entryTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-charcoal-surface/60 border border-charcoal-border">
                      <span className="text-[9px] text-silver-muted block uppercase">ENTRY TIME (IST)</span>
                      <span className="font-semibold text-silver-bright">{formatIstTimestamp(trade.started_at)}</span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-charcoal-surface/60 border border-charcoal-border">
                      <span className="text-[9px] text-silver-muted block uppercase">EXIT PRICE &amp; VALUE</span>
                      <span className="font-bold text-silver-bright">
                        {exitVal != null ? `₹${exitVal.toFixed(2)}` : '—'}
                      </span>
                      <span className="text-[10px] text-silver-muted block">
                        Value:{' '}
                        {exitTotalValue != null
                          ? `₹${exitTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : '—'}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-charcoal-surface/60 border border-charcoal-border">
                      <span className="text-[9px] text-silver-muted block uppercase">EXIT TIME (IST)</span>
                      <span className="font-semibold text-silver-bright">{formatIstTimestamp(trade.closed_at)}</span>
                    </div>
                  </div>

                  {/* 4-Horizon AI Entry Snapshot Strip */}
                  {trade.entry_horizons ? (
                    <div className="pt-2 border-t border-charcoal-border/60">
                      <EntryHorizonSnapshotStrip
                        horizons={trade.entry_horizons}
                        mtfBias={trade.entry_mtf_bias}
                        rvol={trade.entry_rvol}
                        compact={false}
                      />
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-charcoal-border/60 text-[11px] text-silver-muted italic">
                      Legacy trade recorded before 4-Horizon AI snapshot capture was enabled.
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-silver-muted text-xs">
              No closed Position Guard trades recorded yet. Close a running guard in Live Forecast Terminal to log it here permanently.
            </div>
          )}
        </div>
      </GlassCard>

      {/* Regulatory Notice */}
      <div className="p-3 rounded-lg border border-charcoal-border bg-charcoal-surface/60 text-[10px] text-silver-muted text-center flex items-center justify-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-gold flex-shrink-0" />
        Simulated paper portfolio uses zero real capital and carries no monetary liability. Strictly for testing quantitative strategies and educational modeling under SEBI guidelines.
      </div>
    </div>
  );
};

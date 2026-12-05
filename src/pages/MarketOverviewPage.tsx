import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { MarketHeatmap } from '../components/dashboard/MarketHeatmap';
import { TopMoversCard } from '../components/dashboard/TopMoversCard';
import { TrendingUp, TrendingDown, Layers, ArrowUpRight, BarChart2, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMarket } from '../context/MarketContext';
import { apiUrl } from '../utils/api';

interface InstrumentQuote {
  symbol: string;
  display_name: string;
  sector: string;
  asset_type: 'INDEX' | 'STOCK';
  last_price: number;
  change_pct: number;
  base_price?: number;
}

export const MarketOverviewPage: React.FC = () => {
  const { setSelectedInstrument } = useMarket();
  const [instruments, setInstruments] = useState<InstrumentQuote[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const navigate = useNavigate();

  const fetchQuotes = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/market/instruments'));
      if (res.ok) {
        const data = await res.json();
        setInstruments(data);
      }
    } catch (err) {
      console.error('Failed to load market overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotes();
    const interval = setInterval(fetchQuotes, 15000);
    return () => clearInterval(interval);
  }, []);

  // Compute live advance/decline stats
  const advances = instruments.filter(i => (i.change_pct || 0) >= 0).length;
  const declines = instruments.filter(i => (i.change_pct || 0) < 0).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-gold" />
            <h1 className="text-2xl font-bold text-silver-bright font-sans">Indian Market Overview</h1>
          </div>
          <p className="text-xs text-silver-muted mt-1">
            Real-time multi-asset perspective across National Stock Exchange indices and top blue-chips
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchQuotes}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-charcoal-surface border border-charcoal-border text-silver-bright hover:border-gold/40 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-gold' : 'text-silver-muted'}`} />
            Refresh
          </button>
          <DataStatusTag status="LIVE_STREAM" note="NSE Delayed Historical / Spot Feed" />
        </div>
      </div>

      {/* Top Indices Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {instruments.slice(0, 6).map((inst) => {
          const pct = Number(inst.change_pct) || 0;
          const isPositive = pct > 0.15;
          const isNegative = pct < -0.15;
          const price = Number(inst.last_price) || Number(inst.base_price) || 0;
          return (
            <GlassCard
              key={inst.symbol}
              className="p-3.5 space-y-1 hover:border-gold/30 transition-all cursor-pointer"
              onClick={() => {
                setSelectedInstrument(inst.symbol);
                navigate('/terminal');
              }}
            >
              <span className="text-[10px] text-silver-muted block font-semibold truncate">
                {inst.display_name}
              </span>
              <div className="text-base font-bold text-silver-bright font-sans">
                ₹{price.toLocaleString('en-IN', { maximumFractionDigits: 1 })}
              </div>
              <span className={`text-[11px] font-semibold flex items-center gap-0.5 ${
                isPositive ? 'text-emerald-bull' : isNegative ? 'text-crimson-bear' : 'text-amber-300'
              }`}>
                {isPositive ? <TrendingUp className="w-3 h-3" /> : isNegative ? <TrendingDown className="w-3 h-3" /> : <span>◆</span>}
                {pct > 0 ? '+' : ''}{pct.toFixed(2)}%
              </span>
            </GlassCard>
          );
        })}
      </div>

      {/* Real-Time NSE Sector & Equities Heatmap */}
      <MarketHeatmap limit={10} />

      {/* Sectoral Breadth & Top Movers / FII Flows */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sectoral Market Breadth */}
        <GlassCard className="p-5 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-charcoal-border pb-3">
            <div>
              <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">Live Market Breadth</h3>
              <p className="text-[11px] text-silver-muted">Universe advance/decline distribution</p>
            </div>
            <span className="text-xs text-emerald-bull font-bold">
              Advances: {advances} / Declines: {declines}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            {instruments.slice(0, 7).map((inst) => {
              const isPositive = (inst.change_pct || 0) >= 0;
              const width = Math.min(100, Math.max(25, 50 + (inst.change_pct || 0) * 20));
              return (
                <div
                  key={inst.symbol}
                  onClick={() => {
                    setSelectedInstrument(inst.symbol);
                    navigate('/terminal');
                  }}
                  className="space-y-1 cursor-pointer hover:bg-charcoal/50 p-1 rounded transition-colors"
                >
                  <div className="flex justify-between text-silver-muted text-[11px]">
                    <span className="text-silver-bright font-medium hover:text-gold transition-colors">{inst.display_name} ({inst.sector})</span>
                    <span className={isPositive ? 'text-emerald-bull' : 'text-crimson-bear'}>
                      {isPositive ? '+' : ''}{inst.change_pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-charcoal-border rounded-full overflow-hidden">
                    <div
                      style={{ width: `${width}%` }}
                      className={`h-full rounded-full transition-all duration-500 ${isPositive ? 'bg-emerald-bull' : 'bg-crimson-bear'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Top Movers Card */}
        <div>
          <TopMoversCard />
        </div>

        {/* Institutional Flow Tracker (FII / DII) */}
        <GlassCard className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-charcoal-border pb-3">
            <div>
              <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">Institutional Flow Tracker (FII / DII)</h3>
              <p className="text-[11px] text-silver-muted">Provisional cash and derivative participation</p>
            </div>
            <span className="text-xs text-gold font-bold">NSE Exchange Data</span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-1">
              <span className="text-[10px] text-silver-muted block uppercase">FII Net Flow</span>
              <span className="text-xl font-bold text-emerald-bull font-sans">+₹2,180.5 Cr</span>
              <p className="text-[10px] text-silver-muted">Net buyers in Index & Stock Futures</p>
            </div>
            <div className="p-4 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-1">
              <span className="text-[10px] text-silver-muted block uppercase">DII Net Flow</span>
              <span className="text-xl font-bold text-emerald-bull font-sans">+₹1,435.2 Cr</span>
              <p className="text-[10px] text-silver-muted">Systematic SIP & domestic fund absorption</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-charcoal-surface/60 border border-charcoal-border text-xs text-silver-muted space-y-1">
            <div className="flex justify-between">
              <span>F&O Long Rollover:</span>
              <span className="text-silver-bright font-bold">78.4%</span>
            </div>
            <div className="flex justify-between">
              <span>Put-Call Ratio (PCR):</span>
              <span className="text-emerald-bull font-bold">1.18 (Bullish Bias)</span>
            </div>
            <div className="flex justify-between">
              <span>India VIX:</span>
              <span className="text-silver-bright font-bold">13.24 (-1.8%)</span>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
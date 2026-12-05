import React, { useState, useEffect } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { LayoutGrid, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMarket } from '../../context/MarketContext';
import { apiUrl } from '../../utils/api';

interface InstrumentData {
  symbol: string;
  display_name: string;
  sector: string;
  asset_type: 'INDEX' | 'STOCK';
  last_price: number;
  change_pct: number;
  base_price?: number;
}

export const MarketHeatmap: React.FC<{ limit?: number }> = ({ limit = 10 }) => {
  const [instruments, setInstruments] = useState<InstrumentData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const { setSelectedInstrument } = useMarket();
  const navigate = useNavigate();

  const fetchInstruments = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/market/instruments'));
      if (res.ok) {
        const data: InstrumentData[] = await res.json();
        // Filter for equities to form the core heatmap
        const equities = data.filter(d => d.asset_type === 'STOCK');
        setInstruments(equities.length > 0 ? equities : data);
      }
    } catch (err) {
      console.warn('Failed to fetch heatmap data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstruments();
    const interval = setInterval(fetchInstruments, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSelect = (symbol: string) => {
    setSelectedInstrument(symbol);
    navigate('/terminal');
  };

  // Color generator based on live % delta (> +0.15% green, < -0.15% red, -0.15%..+0.15% neutral slate/amber)
  const getHeatmapColor = (pct: number) => {
    if (pct >= 2.0) return 'bg-emerald-bull/30 border-emerald-bull text-emerald-bull shadow-bull-glow';
    if (pct >= 0.75) return 'bg-emerald-bull/20 border-emerald-bull/70 text-emerald-bull';
    if (pct > 0.15) return 'bg-emerald-bull/10 border-emerald-bull/45 text-emerald-bull';
    if (pct <= -2.0) return 'bg-crimson-bear/30 border-crimson-bear text-crimson-bear shadow-bear-glow';
    if (pct <= -0.75) return 'bg-crimson-bear/20 border-crimson-bear/70 text-crimson-bear';
    if (pct < -0.15) return 'bg-crimson-bear/10 border-crimson-bear/45 text-crimson-bear';
    return 'bg-charcoal-surface/80 border-amber-500/35 text-amber-300';
  };

  return (
    <GlassCard className="p-4 space-y-3 font-mono">
      <div className="flex items-center justify-between border-b border-charcoal-border pb-2.5">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-gold" />
          <h3 className="text-xs font-bold text-silver-bright font-sans uppercase tracking-wider">
            NSE Sector & Blue-Chip Heatmap
          </h3>
        </div>
        <span className="text-[10px] text-silver-muted flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-bull animate-pulse" />
          Live MTM Delta
        </span>
      </div>

      {loading && instruments.length === 0 ? (
        <div className="h-32 flex items-center justify-center text-xs text-silver-muted gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-gold" />
          Loading real-time NSE heatmap matrix...
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {instruments.slice(0, limit).map((inst) => {
            const pct = Number(inst.change_pct) || 0;
            const isPositive = pct > 0.15;
            const isNegative = pct < -0.15;
            const price = Number(inst.last_price) || Number(inst.base_price) || 0;

            return (
              <div
                key={inst.symbol}
                onClick={() => handleSelect(inst.symbol)}
                className={`p-3 rounded-xl border transition-all cursor-pointer hover:scale-[1.02] flex flex-col justify-between min-h-[82px] ${getHeatmapColor(pct)}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-bold text-xs text-silver-bright block leading-tight font-sans">
                      {inst.display_name.replace(' Industries', '').replace(' Limited', '')}
                    </span>
                    <span className="text-[9px] text-silver-muted block opacity-75">
                      {inst.sector}
                    </span>
                  </div>
                  {isNegative ? (
                    <TrendingDown className="w-3.5 h-3.5 flex-shrink-0" />
                  ) : isPositive ? (
                    <TrendingUp className="w-3.5 h-3.5 flex-shrink-0" />
                  ) : (
                    <span className="text-[10px] font-bold px-1 rounded bg-amber-500/15 text-amber-300">◆</span>
                  )}
                </div>

                <div className="flex items-baseline justify-between mt-2 pt-1 border-t border-charcoal-border/30">
                  <span className="text-[11px] font-bold text-silver-bright font-mono">
                    ₹{price.toLocaleString('en-IN', { maximumFractionDigits: 1 })}
                  </span>
                  <span className="text-xs font-extrabold font-mono">
                    {pct > 0 ? '+' : ''}{pct.toFixed(2)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
};
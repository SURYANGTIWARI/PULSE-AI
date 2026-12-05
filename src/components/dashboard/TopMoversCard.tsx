import React, { useState, useEffect } from 'react';
import { GlassCard } from '../ui/GlassCard';
import { ArrowUpRight, TrendingUp, TrendingDown, RefreshCw, Zap } from 'lucide-react';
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

export const TopMoversCard: React.FC = () => {
  const [instruments, setInstruments] = useState<InstrumentData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'GAINERS' | 'LOSERS'>('GAINERS');
  const { setSelectedInstrument } = useMarket();
  const navigate = useNavigate();

  const fetchInstruments = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/market/instruments'));
      if (res.ok) {
        const data: InstrumentData[] = await res.json();
        setInstruments(data);
      }
    } catch (err) {
      console.warn('Failed to load top movers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstruments();
    const interval = setInterval(fetchInstruments, 15000);
    return () => clearInterval(interval);
  }, []);

  const gainers = [...instruments].sort((a, b) => (b.change_pct || 0) - (a.change_pct || 0)).slice(0, 4);
  const losers = [...instruments].sort((a, b) => (a.change_pct || 0) - (b.change_pct || 0)).slice(0, 4);
  const displayList = activeTab === 'GAINERS' ? gainers : losers;

  const handleSelect = (symbol: string) => {
    setSelectedInstrument(symbol);
    navigate('/terminal');
  };

  return (
    <GlassCard className="p-4 space-y-3 font-mono">
      <div className="flex items-center justify-between border-b border-charcoal-border pb-2.5">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-gold" />
          <h3 className="text-xs font-bold text-silver-bright font-sans uppercase tracking-wider">
            NSE Top Movers
          </h3>
        </div>

        <div className="flex items-center gap-1 bg-charcoal-surface p-0.5 rounded-lg border border-charcoal-border">
          <button
            onClick={() => setActiveTab('GAINERS')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
              activeTab === 'GAINERS'
                ? 'bg-emerald-glow text-emerald-bull border border-emerald-bull/40'
                : 'text-silver-muted hover:text-silver-bright'
            }`}
          >
            Gainers
          </button>
          <button
            onClick={() => setActiveTab('LOSERS')}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
              activeTab === 'LOSERS'
                ? 'bg-crimson-glow text-crimson-bear border border-crimson-bear/40'
                : 'text-silver-muted hover:text-silver-bright'
            }`}
          >
            Losers
          </button>
        </div>
      </div>

      {loading && instruments.length === 0 ? (
        <div className="h-28 flex items-center justify-center text-xs text-silver-muted gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-gold" />
          Sorting live market movements...
        </div>
      ) : (
        <div className="space-y-2">
          {displayList.map((inst) => {
            const isPositive = (inst.change_pct || 0) >= 0;
            const price = inst.last_price || inst.base_price || 0;

            return (
              <div
                key={inst.symbol}
                onClick={() => handleSelect(inst.symbol)}
                className="p-2.5 rounded-lg bg-charcoal-surface/60 border border-charcoal-border hover:border-gold/30 transition-all cursor-pointer flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-xs text-silver-bright group-hover:text-gold transition-colors block">
                    {inst.display_name}
                  </span>
                  <span className="text-[10px] text-silver-muted">
                    {inst.symbol} • {inst.sector}
                  </span>
                </div>

                <div className="text-right flex items-center gap-3">
                  <div>
                    <span className="font-bold text-xs text-silver-bright block">
                      ₹{price.toLocaleString('en-IN', { maximumFractionDigits: 1 })}
                    </span>
                    <span className={`text-[11px] font-bold flex items-center justify-end gap-0.5 ${
                      isPositive ? 'text-emerald-bull' : 'text-crimson-bear'
                    }`}>
                      {isPositive ? '+' : ''}{inst.change_pct}%
                    </span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-silver-muted group-hover:text-gold transition-colors" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </GlassCard>
  );
};
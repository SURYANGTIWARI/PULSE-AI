import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { Eye, Star, Search, TrendingUp, TrendingDown, RefreshCw, AlertCircle, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMarket } from '../context/MarketContext';
import { apiUrl } from '../utils/api';

interface InstrumentItem {
  symbol: string;
  display_name: string;
  sector: string;
  asset_type: 'INDEX' | 'STOCK';
  last_price: number;
  change_pct: number;
  base_price?: number;
}

export const WatchlistPage: React.FC = () => {
  const { setSelectedInstrument } = useMarket();
  const [instruments, setInstruments] = useState<InstrumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [starredSymbols, setStarredSymbols] = useState<string[]>(['^NSEI', '^NSEBANK', 'RELIANCE.NS', 'HDFCBANK.NS']);
  const [filterType, setFilterType] = useState<'ALL' | 'INDEX' | 'STOCK' | 'STARRED'>('ALL');
  const navigate = useNavigate();

  const fetchInstruments = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/market/instruments'));
      if (res.ok) {
        const data = await res.json();
        setInstruments(data);
      }
    } catch (err) {
      console.error('Failed to fetch instruments for watchlist:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstruments();
    const interval = setInterval(fetchInstruments, 15000);
    return () => clearInterval(interval);
  }, []);

  const toggleStar = (sym: string) => {
    setStarredSymbols(prev => 
      prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym]
    );
  };

  const filteredInstruments = instruments.filter(inst => {
    const matchesSearch = inst.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inst.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inst.sector.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    if (filterType === 'INDEX') return inst.asset_type === 'INDEX';
    if (filterType === 'STOCK') return inst.asset_type === 'STOCK';
    if (filterType === 'STARRED') return starredSymbols.includes(inst.symbol);
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-gold" />
            <h1 className="text-2xl font-bold text-silver-bright font-sans">Institutional Watchlist</h1>
          </div>
          <p className="text-xs text-silver-muted mt-1">
            Real-time streaming prices, 24h change %, and AI conviction bias for top NSE indices and blue-chips
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchInstruments}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-charcoal-surface border border-charcoal-border text-silver-bright hover:border-gold/40 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-gold' : 'text-silver-muted'}`} />
            Sync Quotes
          </button>
          <DataStatusTag status="LIVE_STREAM" note="NSE Real-Time Stream" />
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['ALL', 'STARRED', 'INDEX', 'STOCK'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilterType(tab)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterType === tab
                  ? 'bg-gold/20 text-gold-light border border-gold/40 font-bold'
                  : 'bg-charcoal-surface border border-charcoal-border text-silver-muted hover:text-silver-bright'
              }`}
            >
              {tab === 'STARRED' ? `Starred (${starredSymbols.length})` : tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-silver-muted" />
          <input
            type="text"
            placeholder="Search instrument or sector..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-charcoal-surface border border-charcoal-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-silver-bright focus:border-gold outline-none"
          />
        </div>
      </div>

      {/* Watchlist Cards Grid */}
      <div className="space-y-2">
        {loading && instruments.length === 0 ? (
          <GlassCard className="p-8 text-center text-silver-muted">
            <RefreshCw className="w-6 h-6 animate-spin text-gold mx-auto mb-2" />
            Connecting to live NSE quote stream...
          </GlassCard>
        ) : filteredInstruments.length === 0 ? (
          <GlassCard className="p-8 text-center text-silver-muted">
            No instruments match your search criteria.
          </GlassCard>
        ) : (
          filteredInstruments.map((item) => {
            const isStarred = starredSymbols.includes(item.symbol);
            const isPositive = (item.change_pct || 0) >= 0;
            const bias = isPositive ? 'BULLISH' : 'BEARISH';
            const price = item.last_price || item.base_price || 0;

            return (
              <GlassCard
                key={item.symbol}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-gold/30 transition-all cursor-pointer"
                onClick={() => {
                  setSelectedInstrument(item.symbol);
                  navigate('/terminal');
                }}
              >
                <div className="flex items-center gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStar(item.symbol);
                    }}
                    className="p-1 hover:bg-charcoal-surface rounded transition-colors"
                  >
                    <Star
                      className={`w-4 h-4 transition-colors ${
                        isStarred ? 'text-gold fill-gold' : 'text-silver-muted hover:text-silver-bright'
                      }`}
                    />
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-silver-bright font-sans text-sm">{item.display_name}</span>
                      <span className="text-[10px] text-silver-muted px-1.5 py-0.2 rounded bg-charcoal-surface border border-charcoal-border">
                        {item.symbol}
                      </span>
                    </div>
                    <span className="text-[10px] text-silver-muted block mt-0.5">
                      {item.sector} • {item.asset_type}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6">
                  <div className="text-right">
                    <span className="font-bold text-silver-bright text-sm font-sans block">
                      ₹{price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className={`text-[11px] font-semibold flex items-center justify-end gap-0.5 ${
                      isPositive ? 'text-emerald-bull' : 'text-crimson-bear'
                    }`}>
                      {isPositive ? '+' : ''}{item.change_pct}%
                    </span>
                  </div>

                  <span className={`px-2.5 py-1 rounded text-[10px] font-bold border flex items-center gap-1 ${
                    bias === 'BULLISH'
                      ? 'bg-emerald-glow border-emerald-bull/40 text-emerald-bull'
                      : 'bg-crimson-glow border-crimson-bear/40 text-crimson-bear'
                  }`}>
                    {bias === 'BULLISH' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {bias}
                  </span>

                  <ArrowUpRight className="w-4 h-4 text-silver-muted hover:text-gold transition-colors hidden sm:block" />
                </div>
              </GlassCard>
            );
          })
        )}
      </div>
    </div>
  );
};
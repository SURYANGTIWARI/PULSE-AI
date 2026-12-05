import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, ChevronDown, Star, X, Check, TrendingUp } from 'lucide-react';
import { useMarket, ALL_INDIAN_STOCKS, IndianStockItem } from '../../context/MarketContext';
import { MarketInstrument } from '../../types';

interface AssetDropdownComboboxProps {
  onInstrumentChange?: (inst: MarketInstrument) => void;
}

type CategoryFilter = 'ALL' | 'WATCHLIST' | 'INDICES' | 'LARGE_CAP' | 'MID_CAP';

const DEFAULT_WATCHLIST = [
  'NIFTY 50',
  'BANK NIFTY',
  'SENSEX',
  'RELIANCE',
  'TCS',
  'HDFCBANK',
  'INFY',
  'ICICIBANK',
  'SBIN',
];

export const AssetDropdownCombobox: React.FC<AssetDropdownComboboxProps> = ({ onInstrumentChange }) => {
  const { selectedInstrument, setSelectedInstrument } = useMarket();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Watchlist state synced to localStorage
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('pulse_ai_watchlist');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    return DEFAULT_WATCHLIST;
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Persist watchlist changes
  const toggleWatchlist = (ticker: string) => {
    setWatchlist((prev) => {
      const exists = prev.includes(ticker);
      const updated = exists ? prev.filter((t) => t !== ticker) : [...prev, ticker];
      try {
        localStorage.setItem('pulse_ai_watchlist', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  // Global keyboard shortcuts (/ or Cmd+K / Ctrl+K) to open combobox
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInputFocused =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (!isInputFocused && e.key === '/')) {
        e.preventDefault();
        setIsOpen(true);
        setTimeout(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        }, 30);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen]);

  // Auto-focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      setHighlightedIndex(0);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Filtered & Ranked stock results
  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();

    let pool = ALL_INDIAN_STOCKS;

    // Apply Category Filter
    if (category === 'WATCHLIST') {
      pool = pool.filter((item) => watchlist.includes(item.ticker));
    } else if (category === 'INDICES') {
      pool = pool.filter((item) => item.cap === 'INDEX' || item.symbol.startsWith('^'));
    } else if (category === 'LARGE_CAP') {
      pool = pool.filter((item) => item.cap === 'LARGE_CAP');
    } else if (category === 'MID_CAP') {
      pool = pool.filter((item) => item.cap === 'MID_CAP');
    }

    if (!q) {
      // When query is empty, show curated default:
      if (category === 'ALL') {
        const topIndicesAndLarge = [
          'NIFTY 50',
          'BANK NIFTY',
          'SENSEX',
          'RELIANCE',
          'TCS',
          'HDFCBANK',
          'INFY',
          'ICICIBANK',
          'SBIN',
          'BHARTIARTL',
          'TATAMOTORS',
          'ITC',
          'LT',
          'ZOMATO',
          'HAL',
          'BAJFINANCE',
          'MARUTI',
          'SUNPHARMA',
          'TITAN',
          'ADANIENT',
          'WIPRO',
          'HCLTECH',
          'KOTAKBANK',
        ];
        // Combine top renowned + any watchlist items
        const combined = Array.from(new Set([...topIndicesAndLarge, ...watchlist]));
        return combined
          .map((ticker) => ALL_INDIAN_STOCKS.find((s) => s.ticker === ticker))
          .filter((s): s is IndianStockItem => Boolean(s));
      }
      return pool.slice(0, 40);
    }

    // Scored Search Matching
    interface ScoredItem {
      item: IndianStockItem;
      score: number;
    }

    const scored: ScoredItem[] = [];

    for (const item of pool) {
      const ticker = item.ticker.toUpperCase();
      const name = item.name.toUpperCase();
      const sector = (item.sector || '').toUpperCase();
      let score = -1;

      if (ticker === q) {
        score = 1000;
      } else if (ticker.startsWith(q)) {
        score = 800 - (ticker.length - q.length);
      } else if (ticker.includes(q)) {
        score = 600;
      } else if (name.startsWith(q)) {
        score = 400;
      } else if (name.includes(q)) {
        score = 200;
      } else if (sector.includes(q)) {
        score = 100;
      }

      if (score > 0) {
        scored.push({ item, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 50).map((s) => s.item);
  }, [searchQuery, category, watchlist]);

  // Keep highlighted index in bounds
  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery, category]);

  // Auto-scroll highlighted item into view
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  const selectInstrument = (item: IndianStockItem) => {
    setSelectedInstrument({
      symbol: item.symbol,
      name: item.ticker,
      displayName: item.name,
      sector: item.sector,
      cap: item.cap,
      exchange: item.exchange,
      basePrice: item.base_price,
    });
    if (onInstrumentChange) {
      onInstrumentChange(item.ticker as MarketInstrument);
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, filteredStocks.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredStocks[highlightedIndex]) {
        selectInstrument(filteredStocks[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const activeTicker = typeof selectedInstrument.name === 'string' ? selectedInstrument.name : 'NIFTY 50';

  return (
    <div ref={containerRef} className="relative select-none">
      {/* Pill Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-charcoal-surface border border-charcoal-border hover:border-gold/50 px-3 py-1.5 rounded-xl transition-all duration-150 group shadow-sm hover:shadow-gold/10"
        title="Switch Asset (Shortcut: / or ⌘K)"
      >
        <span className="text-[11px] font-mono text-silver-muted uppercase font-semibold tracking-wider">
          Asset:
        </span>
        <span className="text-sm font-bold text-silver-bright font-mono group-hover:text-gold-light transition-colors max-w-[130px] sm:max-w-[180px] truncate">
          {activeTicker}
        </span>
        <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-mono text-silver-muted/80 bg-obsidian rounded border border-charcoal-border/80 group-hover:border-gold/30">
          /
        </kbd>
        <ChevronDown
          className={`w-3.5 h-3.5 text-silver-muted group-hover:text-gold transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-gold' : ''
          }`}
        />
      </button>

      {/* Glassmorphic Dropdown Panel */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-[380px] sm:w-[460px] max-w-[95vw] bg-[#121212]/98 backdrop-blur-2xl border border-gold/35 rounded-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.9)] z-50 overflow-hidden flex flex-col animation-in fade-in zoom-in-95 duration-150">
          {/* Top Search Input Box */}
          <div className="p-3 bg-[#181818] border-b border-charcoal-border">
            <div className="flex items-center gap-2 bg-[#0c0c0c] border border-charcoal-border focus-within:border-gold/70 rounded-xl px-3 py-2 transition-all shadow-inner">
              <Search className="w-4 h-4 text-gold flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search 2,600+ NSE stocks or indices (e.g. ZOMATO, HAL)..."
                className="bg-transparent text-xs text-silver-bright font-mono placeholder:text-silver-muted/60 outline-none w-full"
                spellCheck={false}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="p-0.5 text-silver-muted hover:text-silver-bright transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Category Filter Pills */}
            <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto no-scrollbar pt-0.5">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'WATCHLIST', label: '★ Watchlist' },
                  { id: 'INDICES', label: 'Indices' },
                  { id: 'LARGE_CAP', label: 'Large Cap' },
                  { id: 'MID_CAP', label: 'Mid Cap' },
                ] as const
              ).map((cat) => {
                const isActive = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-medium transition-all duration-150 flex-shrink-0 border ${
                      isActive
                        ? 'bg-gold/20 border-gold text-gold-light font-bold shadow-sm shadow-gold/20'
                        : 'bg-charcoal-surface border-charcoal-border text-silver-muted hover:text-silver hover:border-silver-muted/40'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Results List */}
          <div
            ref={listRef}
            className="max-h-[340px] overflow-y-auto divide-y divide-charcoal-border/30 custom-scrollbar"
          >
            {filteredStocks.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-silver-muted flex flex-col items-center gap-2">
                <TrendingUp className="w-6 h-6 text-silver-muted/40" />
                <span>No Indian equities found for &ldquo;{searchQuery}&rdquo;</span>
                <span className="text-[10px] text-silver-muted/60">
                  Try searching by ticker (e.g. RELIANCE, TCS, HAL, ZOMATO) or sector
                </span>
              </div>
            ) : (
              filteredStocks.map((item, index) => {
                const isSelected = item.symbol === selectedInstrument.symbol || item.ticker === activeTicker;
                const isHighlighted = index === highlightedIndex;
                const isStarred = watchlist.includes(item.ticker);

                return (
                  <div
                    key={item.symbol}
                    onClick={() => selectInstrument(item)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`px-3.5 py-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-gold/15 border-l-2 border-gold'
                        : isHighlighted
                        ? 'bg-charcoal-surface/90'
                        : 'hover:bg-charcoal-surface/60'
                    }`}
                  >
                    {/* Left Details */}
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(item.ticker);
                        }}
                        className="p-1 -ml-1 text-silver-muted/60 hover:text-gold transition-colors flex-shrink-0"
                        title={isStarred ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isStarred ? 'fill-gold text-gold' : 'hover:text-gold'
                          }`}
                        />
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono font-bold text-xs tracking-tight ${
                              isSelected ? 'text-gold-light' : 'text-silver-bright'
                            }`}
                          >
                            {item.ticker}
                          </span>
                          <span
                            className={`text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded border ${
                              item.cap === 'INDEX'
                                ? 'bg-purple-950/50 text-purple-300 border-purple-600/40'
                                : item.cap === 'LARGE_CAP'
                                ? 'bg-blue-950/40 text-blue-300 border-blue-600/30'
                                : 'bg-charcoal border-charcoal-border text-silver-muted'
                            }`}
                          >
                            {item.cap === 'INDEX' ? 'INDEX' : item.exchange || 'NSE'}
                          </span>
                        </div>
                        <span className="text-[11px] text-silver-muted truncate block max-w-[210px] sm:max-w-[260px]">
                          {item.name}
                        </span>
                      </div>
                    </div>

                    {/* Right Details: Sector + Spot Base Price */}
                    <div className="flex items-center gap-3 flex-shrink-0 text-right">
                      <div className="hidden sm:block">
                        <span className="text-[10px] text-silver-muted/70 font-mono block max-w-[110px] truncate">
                          {item.sector}
                        </span>
                        <span className="font-mono text-xs font-semibold text-silver-bright">
                          ₹{item.base_price.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-gold flex-shrink-0 ml-1" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-3.5 py-2 bg-[#0d0d0d] border-t border-charcoal-border/70 flex items-center justify-between text-[10px] font-mono text-silver-muted">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-bull animate-pulse" />
              <span>2,660 Indian Equities & Indices Active</span>
            </span>
            <span className="hidden sm:inline text-silver-muted/70">
              ↑↓ navigate · ↵ select · esc close
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

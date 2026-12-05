import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MarketInstrument, SentienceState, EntryHorizonSnapshot } from '../../types';
import { GlassCard } from '../ui/GlassCard';
import { EntryHorizonSnapshotStrip } from './EntryHorizonSnapshotStrip';
import { isNseMarketOpen, isAutoSquareOffWindow } from '../../utils/marketSession';
import { apiUrl } from '../../utils/api';
import {
  ShieldAlert,
  Volume2,
  VolumeX,
  AlertTriangle,
  BellRing,
  Info,
  PlusCircle,
  XCircle,
  Activity,
  Clock,
  History,
  ArrowRight,
} from 'lucide-react';

export interface ActiveGuardItem {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT' | string;
  entry_price: number;
  quantity: number;
  is_active: boolean;
  started_at: string;
  current_price: number;
  current_pnl: number;
  current_pnl_pct: number;
  exhaustion_score: number;
  exit_urgency: string;
  exit_alert_triggered: boolean;
  exit_reason?: string | null;
  entry_horizons?: Record<string, EntryHorizonSnapshot> | null;
  entry_mtf_bias?: string | null;
  entry_rvol?: number | null;
}

interface ActivePositionGuardProps {
  currentSpotPrice: number;
  currentInstrument?: MarketInstrument;
  onSentienceStateChange?: (state: SentienceState) => void;
}

const QUICK_INSTRUMENTS = [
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
];

const formatIstTime = (isoStr?: string): string => {
  if (!isoStr) return '';
  try {
    const normalized = isoStr.endsWith('Z') || isoStr.includes('+') ? isoStr : `${isoStr}Z`;
    const dt = new Date(normalized);
    if (isNaN(dt.getTime())) return isoStr;
    return (
      dt.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' IST'
    );
  } catch {
    return isoStr;
  }
};

export const ActivePositionGuard: React.FC<ActivePositionGuardProps> = ({
  currentSpotPrice,
  currentInstrument = 'NIFTY 50',
  onSentienceStateChange,
}) => {
  const navigate = useNavigate();
  const [activeGuards, setActiveGuards] = useState<ActiveGuardItem[]>([]);
  const [closedTradesCount, setClosedTradesCount] = useState<number>(0);
  const [isLoadingGuards, setIsLoadingGuards] = useState<boolean>(true);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [closingIds, setClosingIds] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Quick-entry form state (always ready to add a new stock guard without touching running guards)
  const [instrument, setInstrument] = useState<MarketInstrument>(currentInstrument);
  const [positionType, setPositionType] = useState<'LONG' | 'SHORT'>('LONG');
  const [entryPrice, setEntryPrice] = useState<number>(currentSpotPrice || 0);
  const [quantity, setQuantity] = useState<number>(50);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(() => isNseMarketOpen());
  const [autoSquareOffEnabled, setAutoSquareOffEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('pulse_ai_auto_square_off_1525') === 'true';
    } catch {
      return false;
    }
  });
  const [autoSquareOffNotice, setAutoSquareOffNotice] = useState<string | null>(null);

  const isEntryDirtyRef = useRef<boolean>(false);
  const lastInstrumentRef = useRef<string>(currentInstrument);
  const isPollingRef = useRef<boolean>(false);
  const autoSquaredOffIdsRef = useRef<Set<string>>(new Set());

  // Sync quick-entry form when chart instrument switches without interrupting any running guard
  useEffect(() => {
    if (currentInstrument !== lastInstrumentRef.current) {
      lastInstrumentRef.current = currentInstrument;
      setInstrument(currentInstrument);
      isEntryDirtyRef.current = false;
      if (currentSpotPrice > 0) {
        setEntryPrice(currentSpotPrice);
      }
    } else if (!isEntryDirtyRef.current && currentSpotPrice > 0 && instrument === currentInstrument) {
      setEntryPrice(currentSpotPrice);
    }
  }, [currentInstrument, currentSpotPrice, instrument]);

  // Fetch all active guards from persistent SQLite backend
  const fetchActiveGuards = async () => {
    if (isPollingRef.current) return;
    isPollingRef.current = true;
    try {
      const res = await fetch(apiUrl('/api/v1/positions/active'));
      if (res.ok) {
        const data: ActiveGuardItem[] = await res.json();
        setActiveGuards(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.warn('Active guards poll error:', e);
    } finally {
      isPollingRef.current = false;
      setIsLoadingGuards(false);
    }
  };

  const fetchClosedTradesCount = async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/positions/history'));
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.total_trades === 'number') {
          setClosedTradesCount(data.total_trades);
        }
      }
    } catch {
      // ignore offline
    }
  };

  // Load on mount + poll every 5 seconds for live prices across ALL active symbols
  useEffect(() => {
    fetchActiveGuards();
    fetchClosedTradesCount();
    setIsMarketOpen(isNseMarketOpen());
    const timer = window.setInterval(() => {
      setIsMarketOpen(isNseMarketOpen());
      fetchActiveGuards();
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const handleToggleAutoSquareOff = () => {
    setAutoSquareOffEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('pulse_ai_auto_square_off_1525', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  // Audio alert beep
  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.3);

      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch {
      // AudioContext fallback
    }
  };

  // Compute live display metrics per guard (using live chart tick immediately if symbol matches current chart)
  const enrichedGuards = activeGuards.map((guard) => {
    const matchesChart =
      currentSpotPrice > 0 &&
      guard.symbol.trim().toUpperCase() === String(currentInstrument).trim().toUpperCase();
    const liveSpot = matchesChart ? currentSpotPrice : guard.current_price;
    const isLong = guard.side.toUpperCase() === 'LONG';
    const delta = isLong ? liveSpot - guard.entry_price : guard.entry_price - liveSpot;
    const pnl = liveSpot > 0 ? delta * guard.quantity : guard.current_pnl;
    const pnlPct =
      liveSpot > 0 && guard.entry_price > 0 ? (delta / guard.entry_price) * 100 : guard.current_pnl_pct;
    const reversalRisk = Math.round(
      Math.max(
        guard.exhaustion_score || 0,
        Math.min(95, Math.max(15, 35 + (pnlPct > 0 ? pnlPct * 12 : Math.abs(pnlPct) * 15)))
      )
    );
    const isOptimalExit = guard.exit_alert_triggered || reversalRisk >= 65;
    const isWarning = !isOptimalExit && reversalRisk >= 50;

    return {
      ...guard,
      liveSpot,
      pnl,
      pnlPct,
      reversalRisk,
      isOptimalExit,
      isWarning,
    };
  });

  const totalUnrealizedPnl = enrichedGuards.reduce((acc, g) => acc + g.pnl, 0);
  const hasExitAlert = enrichedGuards.some((g) => g.isOptimalExit);

  // Sync 3D Sentience Companion with aggregate active guard status
  useEffect(() => {
    if (!onSentienceStateChange) return;

    if (enrichedGuards.length === 0) {
      onSentienceStateChange('NEUTRAL_EQUILIBRIUM');
    } else if (hasExitAlert) {
      onSentienceStateChange('EXIT_ALERT');
    } else if (totalUnrealizedPnl > 0) {
      onSentienceStateChange('BULLISH_PROFIT');
    } else if (totalUnrealizedPnl < 0) {
      onSentienceStateChange('BEARISH_WARNING');
    } else {
      onSentienceStateChange('NEUTRAL_EQUILIBRIUM');
    }
  }, [enrichedGuards.length, hasExitAlert, totalUnrealizedPnl, onSentienceStateChange]);

  // Intraday Auto Square-Off at 15:25 IST before closing volatility window (15:15-15:30 IST)
  useEffect(() => {
    if (!autoSquareOffEnabled || enrichedGuards.length === 0) return;

    const runSquareOffCheck = async () => {
      if (!isAutoSquareOffWindow()) return;
      const toClose = enrichedGuards.filter(
        (g) => !autoSquaredOffIdsRef.current.has(g.id) && !closingIds[g.id]
      );
      if (toClose.length === 0) return;

      for (const pos of toClose) {
        autoSquaredOffIdsRef.current.add(pos.id);
        await handleCloseSpecificGuard(pos);
      }
      setAutoSquareOffNotice(
        `Auto Square-Off executed at 15:25 IST for ${toClose.length} intraday position(s).`
      );
    };

    runSquareOffCheck();
    const timer = window.setInterval(runSquareOffCheck, 5000);
    return () => window.clearInterval(timer);
  }, [autoSquareOffEnabled, enrichedGuards, closingIds]);

  // Add & start a NEW persistent position guard without overwriting existing guards
  const handleStartGuard = async () => {
    setFormError(null);
    if (!entryPrice || entryPrice <= 0) {
      setFormError('Enter a valid positive entry price.');
      return;
    }
    if (!quantity || quantity < 1) {
      setFormError('Quantity must be at least 1.');
      return;
    }

    setIsStarting(true);
    try {
      const res = await fetch(apiUrl('/api/v1/positions/start'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: instrument,
          side: positionType,
          entry_price: Number(entryPrice),
          quantity: Number(quantity),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Failed to start guard (HTTP ${res.status})`);
      }
      const created: ActiveGuardItem = await res.json();
      setActiveGuards((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      isEntryDirtyRef.current = false;
    } catch (e: any) {
      setFormError(e.message || 'Unable to connect to local SQLite backend.');
    } finally {
      setIsStarting(false);
    }
  };

  // Close ONLY this specific trade in SQLite and keep all other active guards untouched
  const handleCloseSpecificGuard = async (pos: ActiveGuardItem & { liveSpot: number }) => {
    setClosingIds((prev) => ({ ...prev, [pos.id]: true }));
    try {
      const res = await fetch(apiUrl(`/api/v1/positions/${pos.id}/close`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exit_price: pos.liveSpot > 0 ? pos.liveSpot : undefined,
        }),
      });
      if (res.ok) {
        setActiveGuards((prev) => prev.filter((item) => item.id !== pos.id));
        setClosedTradesCount((c) => c + 1);
      }
    } catch (e) {
      console.warn('Error closing position guard:', e);
    } finally {
      setClosingIds((prev) => ({ ...prev, [pos.id]: false }));
    }
  };

  return (
    <GlassCard variant="gold" className="p-5 space-y-4 font-mono select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-charcoal-border pb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gold/20 border border-gold/40 flex items-center justify-center">
            <ShieldAlert className="w-4 h-4 text-gold" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase flex items-center gap-2">
              <span>Active Position Guard</span>
              {enrichedGuards.length > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-bull font-mono">
                  {enrichedGuards.length} LIVE
                </span>
              )}
            </h3>
            <span className="text-[10px] text-silver-muted block -mt-0.5">
              {enrichedGuards.length > 0
                ? 'PERSISTENT SQLITE • TRACKING ALL ACTIVE TRADES (5S)'
                : 'STANDBY • READY TO GUARD MULTIPLE STOCKS'}
            </span>
          </div>
        </div>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={`p-1.5 rounded-lg border transition-colors ${
            soundEnabled
              ? 'bg-gold/10 border-gold/30 text-gold'
              : 'bg-charcoal border-charcoal-border text-silver-muted'
          }`}
          title={soundEnabled ? 'Audio Alerts Enabled' : 'Audio Alerts Muted'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick-Entry Form (Always ready to add a new stock guard anytime) */}
      <div className="space-y-3 p-3 rounded-xl bg-charcoal-surface/70 border border-charcoal-border">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="text-[10px] text-silver-muted block mb-1">ASSET</label>
            <select
              value={instrument}
              onChange={(e) => {
                setInstrument(e.target.value as MarketInstrument);
                isEntryDirtyRef.current = false;
              }}
              className="w-full bg-charcoal border border-charcoal-border rounded-lg p-2 text-silver-bright font-mono text-xs outline-none focus:border-gold"
            >
              {!QUICK_INSTRUMENTS.includes(String(instrument)) && (
                <option value={instrument}>{instrument}</option>
              )}
              {QUICK_INSTRUMENTS.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] text-silver-muted block mb-1">SIDE</label>
            <div className="flex rounded-lg overflow-hidden border border-charcoal-border p-0.5 bg-charcoal">
              <button
                type="button"
                onClick={() => setPositionType('LONG')}
                className={`flex-1 py-1 rounded text-[11px] font-bold transition-all ${
                  positionType === 'LONG' ? 'bg-emerald-glow text-emerald-bull' : 'text-silver-muted'
                }`}
              >
                LONG
              </button>
              <button
                type="button"
                onClick={() => setPositionType('SHORT')}
                className={`flex-1 py-1 rounded text-[11px] font-bold transition-all ${
                  positionType === 'SHORT' ? 'bg-crimson-glow text-crimson-bear' : 'text-silver-muted'
                }`}
              >
                SHORT
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] text-silver-muted block mb-1">ENTRY PRICE (₹)</label>
            <input
              type="number"
              step="0.05"
              value={entryPrice}
              onChange={(e) => {
                isEntryDirtyRef.current = true;
                setEntryPrice(parseFloat(e.target.value) || 0);
              }}
              className="w-full bg-charcoal border border-charcoal-border rounded-lg p-2 text-silver-bright font-mono text-xs outline-none focus:border-gold"
            />
          </div>

          <div>
            <label className="text-[10px] text-silver-muted block mb-1">QUANTITY</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full bg-charcoal border border-charcoal-border rounded-lg p-2 text-silver-bright font-mono text-xs outline-none focus:border-gold"
            />
          </div>
        </div>

        {formError && (
          <div className="text-[11px] text-crimson-bear bg-crimson-glow/40 border border-crimson-bear/40 rounded-lg px-2.5 py-1.5">
            {formError}
          </div>
        )}

        <button
          onClick={handleStartGuard}
          disabled={isStarting}
          className="w-full py-2 px-4 rounded-xl bg-gold text-obsidian font-bold text-xs hover:bg-gold-light transition-all flex items-center justify-center gap-2 shadow-gold-glow disabled:opacity-60"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{isStarting ? 'SAVING TO LOCAL DB...' : '+ ADD & START EXIT GUARD'}</span>
        </button>

        {/* Optional Intraday Auto Square-Off at 15:25 IST */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-charcoal-border/70">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-silver-bright block">
              Auto Square-Off at 15:25 IST (Intraday)
            </span>
            <span className="text-[10px] text-silver-muted block">
              Closes open intraday positions before the 15:15–15:30 IST volatility window
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSquareOffEnabled}
            onClick={handleToggleAutoSquareOff}
            className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border transition-colors ${
              autoSquareOffEnabled
                ? 'bg-amber-500/80 border-amber-400'
                : 'bg-charcoal border-charcoal-border'
            }`}
            title="Toggle Auto Square-Off at 15:25 IST (Intraday)"
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                autoSquareOffEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {autoSquareOffNotice && (
          <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-2.5 py-1.5">
            {autoSquareOffNotice}
          </div>
        )}
      </div>

      {/* Market Closed Banner when NSE/BSE Session is Inactive */}
      {!isMarketOpen && enrichedGuards.length > 0 && (
        <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/35 text-amber-300 text-[10px] font-semibold flex items-center justify-between gap-2">
          <span>MARKET CLOSED • OVERNIGHT CARRY (RESUMES 09:15 IST)</span>
          <span className="text-amber-400/90 font-normal">MTM frozen at 15:30 close</span>
        </div>
      )}

      {/* Aggregate Live P&L Banner (when 1+ guards active) */}
      {enrichedGuards.length > 0 && (
        <div className="px-3 py-2 rounded-lg bg-obsidian border border-charcoal-border flex items-center justify-between text-xs">
          <span className="text-[10px] text-silver-muted uppercase">
            Combined Open P&amp;L ({enrichedGuards.length} {enrichedGuards.length === 1 ? 'Guard' : 'Guards'})
          </span>
          <span className={`font-bold ${totalUnrealizedPnl >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
            {totalUnrealizedPnl >= 0 ? '+₹' : '-₹'}
            {Math.abs(totalUnrealizedPnl).toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </div>
      )}

      {/* Scrollable Stack of Active Guard Cards */}
      {isLoadingGuards && enrichedGuards.length === 0 ? (
        <div className="p-4 rounded-xl bg-obsidian border border-charcoal-border text-center text-xs text-silver-muted animate-pulse">
          Loading saved position guards from local SQLite...
        </div>
      ) : enrichedGuards.length === 0 ? (
        <div className="p-4 rounded-xl bg-obsidian border border-charcoal-border text-center space-y-2">
          <Activity className="w-7 h-7 text-silver-muted mx-auto opacity-40" />
          <div>
            <h4 className="text-xs font-bold text-silver-bright uppercase">No Active Positions Guarded</h4>
            <p className="text-[11px] text-silver-muted mt-0.5">
              Add one or more positions above. Guards stay saved locally across stock switches, browser restarts, and laptop sleep.
            </p>
          </div>
        </div>
      ) : (
        <div className="max-h-[460px] overflow-y-auto pr-1 space-y-3">
          {enrichedGuards.map((guard) => (
            <div
              key={guard.id}
              className={`p-3.5 rounded-xl bg-obsidian border space-y-3 transition-colors ${
                guard.isOptimalExit
                  ? 'border-crimson-bear/60'
                  : guard.pnl >= 0
                  ? 'border-emerald-500/30'
                  : 'border-charcoal-border'
              }`}
            >
              {/* Overnight Carry / Market-Closed Status Pill on Open Positions */}
              {!isMarketOpen && (
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[9px] font-bold tracking-wide">
                  <Clock className="w-2.5 h-2.5 text-amber-400" />
                  <span>MARKET CLOSED • OVERNIGHT CARRY (RESUMES 09:15 IST)</span>
                </div>
              )}

              {/* Card Top Row: Symbol, Side, Qty, Entry & Spot */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-sans font-bold text-sm text-silver-bright">{guard.symbol}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        guard.side === 'LONG'
                          ? 'bg-emerald-glow text-emerald-bull'
                          : 'bg-crimson-glow text-crimson-bear'
                      }`}
                    >
                      {guard.side}
                    </span>
                    <span className="text-[10px] text-silver-muted">Qty: {guard.quantity}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-silver-muted mt-1">
                    <span>Entry: ₹{guard.entry_price.toFixed(2)}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5 text-gold" />
                      {formatIstTime(guard.started_at)}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[9px] text-silver-muted block uppercase">
                    {isMarketOpen ? 'LIVE SPOT' : 'LAST CLOSE (15:30)'}
                  </span>
                  <span className="font-bold text-xs text-silver-bright">
                    {guard.liveSpot > 0 ? `₹${guard.liveSpot.toFixed(2)}` : '—'}
                  </span>
                </div>
              </div>

              {/* Card Unrealized P&L + Reversal Risk */}
              <div className="p-2.5 rounded-lg bg-charcoal-surface border border-charcoal-border flex items-center justify-between gap-2">
                <div>
                  <span className="text-[9px] text-silver-muted block uppercase">UNREALIZED P&amp;L</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className={`text-base font-bold ${guard.pnl >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
                      {guard.pnl >= 0 ? '+₹' : '-₹'}
                      {Math.abs(guard.pnl).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                    <span className={`text-[11px] font-semibold ${guard.pnl >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
                      ({guard.pnlPct >= 0 ? '+' : ''}
                      {guard.pnlPct.toFixed(2)}%)
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    guard.isOptimalExit
                      ? 'bg-crimson-glow text-crimson-bear border border-crimson-bear/50 animate-pulse'
                      : guard.isWarning
                      ? 'bg-gold-glow text-gold-light border border-gold/40'
                      : 'bg-emerald-glow text-emerald-bull border border-emerald-bull/30'
                  }`}
                >
                  RISK: {guard.reversalRisk}%
                </span>
              </div>

              {/* Momentum Exhaustion Gauge */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-silver-muted flex items-center gap-1">
                    <AlertTriangle className={`w-3 h-3 ${guard.isOptimalExit ? 'text-crimson-bear' : 'text-gold'}`} />
                    <span>Momentum Exhaustion</span>
                  </span>
                  <span className="text-silver-bright font-bold">{guard.reversalRisk}% / 65% Exit</span>
                </div>
                <div className="h-2 w-full bg-charcoal-border rounded-full overflow-hidden flex p-0.5">
                  <div
                    style={{ width: `${guard.reversalRisk}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      guard.isOptimalExit
                        ? 'bg-crimson-bear shadow-bear-glow'
                        : guard.isWarning
                        ? 'bg-gold shadow-gold-glow'
                        : 'bg-emerald-bull'
                    }`}
                  />
                </div>
              </div>

              {/* Optimal Exit Alert */}
              {guard.isOptimalExit && (
                <div className="p-2.5 rounded-lg bg-crimson-glow border border-crimson-bear/60 text-crimson-bear space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[11px] flex items-center gap-1">
                      <BellRing className="w-3.5 h-3.5" />
                      OPTIMAL EXIT WINDOW
                    </span>
                    <button
                      onClick={playAlertSound}
                      className="text-[10px] underline font-mono text-silver hover:text-white"
                    >
                      Play Audio Beep
                    </button>
                  </div>
                  <p className="text-[10px] text-silver leading-tight">
                    {guard.exit_reason ||
                      'Momentum exhaustion threshold reached. Consider booking profit or tightening stop.'}
                  </p>
                </div>
              )}

              {/* Compact Entry-Time 4-Horizon AI Snapshot */}
              {guard.entry_horizons && (
                <div className="pt-1 border-t border-charcoal-border/70">
                  <EntryHorizonSnapshotStrip
                    horizons={guard.entry_horizons}
                    mtfBias={guard.entry_mtf_bias}
                    rvol={guard.entry_rvol}
                    compact={true}
                  />
                </div>
              )}

              {/* Individual Close Button */}
              <button
                onClick={() => handleCloseSpecificGuard(guard)}
                disabled={Boolean(closingIds[guard.id])}
                className="w-full py-1.5 rounded-lg bg-charcoal border border-charcoal-border hover:border-crimson-bear/50 text-silver-muted hover:text-crimson-bear text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{closingIds[guard.id] ? 'CLOSING TRADE...' : 'CLOSE & STOP'}</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Dark-Gold Quick Navigation to Paper Trading & AI Audit Ledger */}
      <button
        type="button"
        onClick={() => navigate('/paper-trading')}
        className="w-full py-2.5 px-3.5 rounded-xl bg-gold/10 hover:bg-gold/20 border border-gold/40 hover:border-gold text-gold-light text-xs font-bold transition-all flex items-center justify-between gap-2 shadow-sm"
      >
        <span className="flex items-center gap-2">
          <History className="w-4 h-4 text-gold" />
          <span>View Full Trade &amp; AI History</span>
          {closedTradesCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-gold text-obsidian text-[10px] font-extrabold">
              {closedTradesCount}
            </span>
          )}
        </span>
        <ArrowRight className="w-4 h-4 text-gold" />
      </button>

      {/* Mandatory Regulatory Disclaimer */}
      <div className="p-2.5 rounded-lg bg-charcoal-surface border border-charcoal-border text-[9px] text-silver-muted leading-tight flex items-start gap-2">
        <Info className="w-3.5 h-3.5 text-gold flex-shrink-0 mt-0.5" />
        <p>
          <strong>Regulatory Compliance Notice:</strong> Probabilistic AI analytics for educational &amp; paper-trading evaluation only. Not SEBI-registered investment advice.
        </p>
      </div>
    </GlassCard>
  );
};

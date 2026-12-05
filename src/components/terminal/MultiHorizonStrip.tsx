import React from 'react';
import { HorizonForecast } from '../../types';
import { AlertTriangle, Clock, Activity } from 'lucide-react';

interface MultiHorizonStripProps {
  horizons?: HorizonForecast[];
  spotPrice?: number;
  mtf1hBias?: string;
  rvol?: number;
  highVolatilityWindow?: boolean;
  volatilityWindowLabel?: string | null;
  newsSentiment?: {
    sentiment_delta: number;
    impact: string;
    is_live_news_integrated: boolean;
  } | null;
  isLoading?: boolean;
}

export const MultiHorizonStrip: React.FC<MultiHorizonStripProps> = ({
  horizons,
  mtf1hBias,
  rvol,
  highVolatilityWindow = false,
  volatilityWindowLabel,
  newsSentiment,
  isLoading = false,
}) => {
  if (isLoading && (!horizons || horizons.length === 0)) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
        {['NEXT 5 MIN', 'NEXT 15 MIN', 'NEXT 30 MIN', 'NEXT 1 HOUR'].map((label) => (
          <div
            key={label}
            className="p-3 rounded-xl bg-charcoal border border-charcoal-border animate-pulse space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-silver-muted">{label}</span>
              <span className="h-3 w-16 rounded bg-charcoal-surface" />
            </div>
            <div className="h-6 w-24 rounded bg-charcoal-surface" />
            <div className="h-4 w-28 rounded bg-charcoal-surface" />
            <div className="h-1.5 w-full rounded-full bg-charcoal-surface" />
          </div>
        ))}
      </div>
    );
  }

  if (!horizons || horizons.length === 0) {
    return null;
  }

  const getDirectionStyle = (dir: HorizonForecast['direction']) => {
    if (dir === 'UP') {
      return {
        symbol: '▲ UP',
        badgeCls: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-bull',
        priceCls: 'text-emerald-bull',
        barCls: 'bg-emerald-bull',
        cardBorder: 'border-emerald-500/25 hover:border-emerald-500/50',
      };
    }
    if (dir === 'DOWN') {
      return {
        symbol: '▼ DOWN',
        badgeCls: 'bg-red-500/15 border-red-500/40 text-crimson-bear',
        priceCls: 'text-crimson-bear',
        barCls: 'bg-crimson-bear',
        cardBorder: 'border-red-500/25 hover:border-red-500/50',
      };
    }
    return {
      symbol: '◆ SIDEWAYS',
      badgeCls: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
      priceCls: 'text-amber-400',
      barCls: 'bg-amber-400',
      cardBorder: 'border-amber-500/25 hover:border-amber-500/50',
    };
  };

  return (
    <div className="space-y-2 font-mono select-none">
      {/* Subtle Telemetry Header: MTF 1H Bias, RVOL & Session Volatility Guard */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-silver-muted">
        <div className="flex flex-wrap items-center gap-2">
          <span className="uppercase tracking-wider font-bold text-gold flex items-center gap-1">
            <Activity className="w-3 h-3" />
            <span>4-Horizon AI Directional Strip</span>
          </span>
          {mtf1hBias && (
            <span className="px-2 py-0.5 rounded bg-charcoal border border-charcoal-border text-silver">
              1H MTF BIAS:{' '}
              <strong
                className={
                  mtf1hBias === 'UP'
                    ? 'text-emerald-bull'
                    : mtf1hBias === 'DOWN'
                    ? 'text-crimson-bear'
                    : 'text-amber-400'
                }
              >
                {mtf1hBias}
              </strong>
            </span>
          )}
          {typeof rvol === 'number' && (
            <span
              className={`px-2 py-0.5 rounded bg-charcoal border ${
                rvol < 0.8
                  ? 'border-amber-500/40 text-amber-400'
                  : rvol >= 1.25
                  ? 'border-emerald-500/40 text-emerald-bull'
                  : 'border-charcoal-border text-silver'
              }`}
            >
              RVOL: <strong>{rvol.toFixed(2)}x</strong>
            </span>
          )}
          {newsSentiment?.is_live_news_integrated && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/35 text-emerald-bull font-semibold">
              LIVE NEWS SENTIMENT INTEGRATED ({newsSentiment.sentiment_delta >= 0 ? '+' : ''}{newsSentiment.sentiment_delta.toFixed(2)})
            </span>
          )}
        </div>

        {highVolatilityWindow && (
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-[10px] font-semibold">
            <AlertTriangle className="w-3 h-3 animate-pulse" />
            <span>{volatilityWindowLabel || 'High Volatility Window'}</span>
          </div>
        )}
      </div>

      {/* 4 Side-by-Side Horizon Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {horizons.map((h) => {
          const style = getDirectionStyle(h.direction);
          const conf = Math.max(0, Math.min(100, Math.round(h.confidence_pct)));
          const moveStr = `${h.move_pct >= 0 ? '+' : ''}${h.move_pct.toFixed(2)}%`;
          const isNextSession = Boolean(
            h.is_next_session || (h.target_time && h.target_time.startsWith('Next Open'))
          );

          return (
            <div
              key={h.horizon_key}
              className={`p-3 rounded-xl bg-charcoal border transition-colors flex flex-col justify-between gap-2.5 ${style.cardBorder}`}
            >
              {/* Top Row: Horizon Title & NSE Session-Aware Target Time */}
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold tracking-wider text-silver-bright">
                  {h.title}
                </span>
                <span
                  className={`text-[10px] flex items-center gap-1 ${
                    isNextSession ? 'text-amber-300 font-semibold' : 'text-silver-muted'
                  }`}
                >
                  <Clock className={`w-2.5 h-2.5 ${isNextSession ? 'text-amber-400' : 'text-gold'}`} />
                  <span>{isNextSession ? h.target_time : `at ${h.target_time}`}</span>
                </span>
              </div>

              {/* Direction Badge + Regime / MTF / Next Session Tags */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-bold tracking-wide ${style.badgeCls}`}
                >
                  {style.symbol}
                </span>

                <div className="flex items-center gap-1">
                  {isNextSession && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded border uppercase font-bold bg-amber-500/15 border-amber-500/40 text-amber-400">
                      NEXT SESSION
                    </span>
                  )}

                  {(h.badge_tag || h.tag) && (() => {
                    const tagText = h.badge_tag || h.tag || '';
                    return (
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border uppercase font-semibold ${
                          tagText === 'COUNTER-TREND'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                            : tagText === 'MTF ALIGNED'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-charcoal-surface border-charcoal-border text-silver-muted'
                        }`}
                      >
                        {tagText}
                      </span>
                    );
                  })()}
                </div>
              </div>

              {/* Projected Target Price & % Move */}
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-silver-bright">
                  ₹{Number(h.target_price).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className={`text-xs font-semibold ${style.priceCls}`}>
                  {moveStr}
                </span>
              </div>

              {/* Calibrated Confidence % Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-silver-muted">Confidence</span>
                  <span className="font-bold text-silver-bright">{conf}%</span>
                </div>
                <div className="h-1.5 w-full bg-obsidian rounded-full overflow-hidden border border-charcoal-border/70">
                  <div
                    style={{ width: `${conf}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${style.barCls}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

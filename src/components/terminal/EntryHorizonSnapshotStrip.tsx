import React from 'react';
import { EntryHorizonSnapshot } from '../../types';
import { Sparkles } from 'lucide-react';

interface EntryHorizonSnapshotStripProps {
  horizons?: Record<string, EntryHorizonSnapshot> | null;
  mtfBias?: string | null;
  rvol?: number | null;
  compact?: boolean;
}

const HORIZON_ORDER: Array<{ key: string; label: string }> = [
  { key: '5m', label: '5m' },
  { key: '15m', label: '15m' },
  { key: '30m', label: '30m' },
  { key: '60m', label: '60m' },
];

export const EntryHorizonSnapshotStrip: React.FC<EntryHorizonSnapshotStripProps> = ({
  horizons,
  mtfBias,
  rvol,
  compact = false,
}) => {
  if (!horizons || Object.keys(horizons).length === 0) {
    return null;
  }

  const getDirBadge = (dir: string) => {
    if (dir === 'UP') {
      return {
        label: '▲ UP',
        cls: 'text-emerald-bull bg-emerald-500/15 border-emerald-500/35',
        moveCls: 'text-emerald-bull',
      };
    }
    if (dir === 'DOWN') {
      return {
        label: '▼ DOWN',
        cls: 'text-crimson-bear bg-red-500/15 border-red-500/35',
        moveCls: 'text-crimson-bear',
      };
    }
    return {
      label: '◆ SIDEWAYS',
      cls: 'text-amber-400 bg-amber-500/15 border-amber-500/35',
      moveCls: 'text-amber-400',
    };
  };

  return (
    <div className="space-y-1.5 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-silver-muted">
        <span className="flex items-center gap-1 text-gold uppercase font-bold tracking-wider">
          <Sparkles className="w-3 h-3" />
          <span>{compact ? 'Entry AI Forecast Snapshot' : '4-Horizon AI Entry Snapshot (At Purchase Time)'}</span>
        </span>
        {(mtfBias || typeof rvol === 'number') && (
          <div className="flex items-center gap-1.5">
            {mtfBias && (
              <span className="px-1.5 py-0.5 rounded bg-charcoal border border-charcoal-border">
                1H MTF: <strong className="text-silver-bright">{mtfBias}</strong>
              </span>
            )}
            {typeof rvol === 'number' && (
              <span className="px-1.5 py-0.5 rounded bg-charcoal border border-charcoal-border">
                RVOL: <strong className="text-silver-bright">{rvol.toFixed(2)}x</strong>
              </span>
            )}
          </div>
        )}
      </div>

      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'}`}>
        {HORIZON_ORDER.map(({ key, label }) => {
          const item = horizons[key];
          if (!item) return null;
          const style = getDirBadge(item.direction);
          const pctStr = `${item.expected_change_pct >= 0 ? '+' : ''}${item.expected_change_pct.toFixed(2)}%`;

          return (
            <div
              key={key}
              className="px-2.5 py-1.5 rounded-lg bg-charcoal-surface/80 border border-charcoal-border flex flex-col gap-1 text-[10px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-silver-bright">{label}</span>
                <span className={`px-1.5 py-0.5 rounded border font-bold text-[9px] ${style.cls}`}>
                  {style.label}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-silver-bright font-semibold">
                  Target ₹{Number(item.target_price).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className={style.moveCls}>({pctStr})</span>
              </div>
              <div className="flex items-center justify-between text-[9px] text-silver-muted">
                <span>{Math.round(item.confidence_pct)}% Conf</span>
                {item.target_time && <span>{item.target_time}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

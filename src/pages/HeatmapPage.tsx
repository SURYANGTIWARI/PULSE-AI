import React from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';

export const HeatmapPage: React.FC = () => {
  const heatmapTiles = [
    { sym: 'HDFCBANK', chg: '+1.42%', weight: 14, green: true },
    { sym: 'RELIANCE', chg: '+1.15%', weight: 12, green: true },
    { sym: 'ICICIBANK', chg: '+0.84%', weight: 9, green: true },
    { sym: 'INFY', chg: '-0.55%', weight: 7, green: false },
    { sym: 'TCS', chg: '-0.42%', weight: 6, green: false },
    { sym: 'ITC', chg: '+0.25%', weight: 5, green: true },
    { sym: 'LT', chg: '+0.95%', weight: 5, green: true },
    { sym: 'KOTAKBANK', chg: '+0.40%', weight: 4, green: true },
    { sym: 'SBIN', chg: '+1.20%', weight: 4, green: true },
    { sym: 'AXISBANK', chg: '+0.60%', weight: 4, green: true },
    { sym: 'BHARTIARTL', chg: '+0.75%', weight: 4, green: true },
    { sym: 'HINDUNILVR', chg: '-0.15%', weight: 3, green: false },
    { sym: 'BAJFINANCE', chg: '+1.80%', weight: 3, green: true },
    { sym: 'MARUTI', chg: '+0.90%', weight: 2, green: true },
    { sym: 'TATASTEEL', chg: '+1.45%', weight: 2, green: true },
    { sym: 'TITAN', chg: '-0.80%', weight: 2, green: false },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans">Nifty 50 Constituent Heatmap</h1>
          <p className="text-xs text-silver-muted mt-1">Weighted market capitalization volume and price delta dispersion</p>
        </div>
        <DataStatusTag status="CALIBRATION_PREVIEW" note="Market Breadth Grid" />
      </div>

      {/* Heatmap Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
        {heatmapTiles.map((tile, i) => (
          <div
            key={i}
            className={`p-3 rounded-xl border flex flex-col justify-between transition-transform hover:scale-105 cursor-pointer ${
              tile.green
                ? 'bg-emerald-glow/40 border-emerald-bull/40 text-emerald-bull'
                : 'bg-crimson-glow/40 border-crimson-bear/40 text-crimson-bear'
            }`}
            style={{ minHeight: `${75 + tile.weight * 3}px` }}
          >
            <div>
              <span className="font-bold text-xs text-silver-bright block">{tile.sym}</span>
              <span className="text-[10px] opacity-75 font-mono">W: {tile.weight}%</span>
            </div>
            <span className="text-sm font-extrabold">{tile.chg}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

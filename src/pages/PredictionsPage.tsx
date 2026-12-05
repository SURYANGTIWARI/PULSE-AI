import React from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { SignalBadge } from '../components/ui/SignalBadge';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { ProbabilityBar } from '../components/ui/ProbabilityBar';
import { Clock, Layers, Filter, Target } from 'lucide-react';

export const PredictionsPage: React.FC = () => {
  const predictionList = [
    {
      symbol: 'NIFTY 50',
      time: '14:30 - 15:00 IST',
      direction: 'BULLISH' as const,
      probs: { up: 64, neutral: 22, down: 14 },
      target: '24,450',
      inval: '24,310',
      agreement: '4/5 Models',
      expected: '+0.38%',
    },
    {
      symbol: 'BANK NIFTY',
      time: '14:30 - 15:00 IST',
      direction: 'BULLISH' as const,
      probs: { up: 58, neutral: 24, down: 18 },
      target: '52,400',
      inval: '52,020',
      agreement: '4/5 Models',
      expected: '+0.42%',
    },
    {
      symbol: 'NIFTY IT',
      time: '14:30 - 15:00 IST',
      direction: 'BEARISH' as const,
      probs: { up: 18, neutral: 26, down: 56 },
      target: '38,750',
      inval: '39,080',
      agreement: '3/5 Models',
      expected: '-0.35%',
    },
    {
      symbol: 'FINNIFTY',
      time: '14:30 - 15:00 IST',
      direction: 'NEUTRAL' as const,
      probs: { up: 32, neutral: 40, down: 28 },
      target: '23,180',
      inval: '23,050',
      agreement: '2/5 Models',
      expected: '0.00%',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans">30-Minute AI Horizon Predictions</h1>
          <p className="text-xs text-silver-muted mt-1">Multi-model consensus forecasts evaluated per trading cycle</p>
        </div>
        <DataStatusTag status="CALIBRATION_PREVIEW" note="Ensemble Batch Pipeline" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {predictionList.map((pred, i) => (
          <GlassCard key={i} variant="gold" className="p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-charcoal-border pb-3">
              <div>
                <span className="text-xs font-bold text-silver-bright font-sans">{pred.symbol}</span>
                <span className="text-[10px] text-silver-muted block">{pred.time}</span>
              </div>
              <SignalBadge direction={pred.direction} size="sm" />
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] text-silver-muted block uppercase">Probability Density</span>
              <ProbabilityBar up={pred.probs.up} neutral={pred.probs.neutral} down={pred.probs.down} />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div className="p-2 rounded bg-charcoal-surface border border-charcoal-border">
                <span className="text-[9px] text-silver-muted block">TARGET</span>
                <span className="font-bold text-silver-bright">{pred.target}</span>
              </div>
              <div className="p-2 rounded bg-charcoal-surface border border-charcoal-border">
                <span className="text-[9px] text-silver-muted block">INVALIDATION</span>
                <span className="font-bold text-silver-bright">{pred.inval}</span>
              </div>
              <div className="p-2 rounded bg-charcoal-surface border border-charcoal-border">
                <span className="text-[9px] text-silver-muted block">CONSENSUS</span>
                <span className="font-bold text-gold-light">{pred.agreement}</span>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
};

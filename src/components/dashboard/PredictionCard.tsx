import React, { useState } from 'react';
import { MarketPrediction } from '../../types';
import { SignalBadge } from '../ui/SignalBadge';
import { ProbabilityBar } from '../ui/ProbabilityBar';
import { DataStatusTag } from '../ui/DataStatusTag';
import { GlassCard } from '../ui/GlassCard';
import { 
  Target, 
  ShieldAlert, 
  Layers, 
  HelpCircle, 
  ToggleLeft, 
  ToggleRight, 
  TrendingUp, 
  Activity 
} from 'lucide-react';

interface PredictionCardProps {
  initialPrediction?: MarketPrediction;
}

export const PredictionCard: React.FC<PredictionCardProps> = () => {
  // State toggle to demonstrate "NO CLEAR SIGNAL" preview as required in Task 3.3
  const [isLowConviction, setIsLowConviction] = useState(false);

  // Calibration preview state data (No fake 92% claims)
  const activePrediction: MarketPrediction = isLowConviction
    ? {
        id: 'pred-calib-002',
        instrument: 'NIFTY 50',
        timestamp: '14:30 IST',
        horizonMinutes: 30,
        direction: 'NO_CLEAR_SIGNAL',
        probabilities: { up: 34, neutral: 36, down: 30 },
        expectedMovementPct: 0.05,
        confidenceScore: 38,
        riskLevel: 'EXTREME',
        modelAgreement: '2/5 Models (Divergent)',
        status: 'CALIBRATION_PREVIEW',
        keyFactors: [
          'Conflicting order book depth at 24,400 Call/Put strikes',
          'Ensemble consensus threshold (<60%) not satisfied',
          'High intraday volatility index (India VIX divergence)'
        ],
        invalidationLevel: 24300,
        targetHorizonPrice: 24365,
      }
    : {
        id: 'pred-calib-001',
        instrument: 'NIFTY 50',
        timestamp: '14:30 IST',
        horizonMinutes: 30,
        direction: 'BULLISH',
        probabilities: { up: 64, neutral: 22, down: 14 },
        expectedMovementPct: 0.38,
        confidenceScore: 78,
        riskLevel: 'MODERATE',
        modelAgreement: '4/5 Models',
        status: 'CALIBRATION_PREVIEW',
        keyFactors: [
          'Heavy call unwinding observed at 24,350 strike in NSE Option Chain',
          'Positive volume delta expansion across banking heavyweight components',
          'VWAP support firmly held during post-14:00 institutional session'
        ],
        invalidationLevel: 24310,
        targetHorizonPrice: 24450,
      };

  return (
    <GlassCard variant="gold" className="p-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-gold px-2 py-0.5 rounded bg-gold/10 border border-gold/30">
              NEXT 30M HORIZON
            </span>
            <DataStatusTag status={activePrediction.status} />
          </div>
          <h2 className="text-lg font-bold text-silver-bright font-sans">
            AI Ensemble Consensus Signal
          </h2>
        </div>

        {/* Low-Confidence State Toggle */}
        <button
          onClick={() => setIsLowConviction(!isLowConviction)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-charcoal border border-charcoal-border hover:border-gold/40 text-xs font-mono text-silver-muted transition-colors"
          title="Toggle between Confident Signal and No Clear Signal states"
        >
          {isLowConviction ? (
            <ToggleRight className="w-5 h-5 text-gold" />
          ) : (
            <ToggleLeft className="w-5 h-5 text-silver-muted" />
          )}
          <span>Preview Low-Confidence State</span>
        </button>
      </div>

      {/* Signal Direction Badge & Movement Horizon */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-xl bg-charcoal/70 border border-charcoal-border">
        <div className="space-y-1">
          <span className="text-[11px] font-mono text-silver-muted block">PRIMARY SIGNAL BIAS</span>
          <SignalBadge direction={activePrediction.direction} size="lg" />
        </div>

        <div className="flex items-center gap-6 font-mono text-xs">
          <div>
            <span className="text-silver-muted block text-[10px]">EXPECTED MOVE</span>
            <span className={`text-base font-bold ${
              activePrediction.direction === 'BULLISH' ? 'text-emerald-bull' :
              activePrediction.direction === 'BEARISH' ? 'text-crimson-bear' : 'text-silver'
            }`}>
              {activePrediction.expectedMovementPct > 0 ? '+' : ''}
              {activePrediction.expectedMovementPct}%
            </span>
          </div>

          <div className="h-8 w-px bg-charcoal-border" />

          <div>
            <span className="text-silver-muted block text-[10px]">RISK CLASSIFICATION</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${
              activePrediction.riskLevel === 'LOW' ? 'bg-emerald-glow text-emerald-bull' :
              activePrediction.riskLevel === 'MODERATE' ? 'bg-gold-glow text-gold-light' :
              'bg-crimson-glow text-crimson-bear'
            }`}>
              {activePrediction.riskLevel} RISK
            </span>
          </div>

          <div className="h-8 w-px bg-charcoal-border" />

          <div>
            <span className="text-silver-muted block text-[10px]">MODEL AGREEMENT</span>
            <span className="text-sm font-bold text-silver-bright flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-gold" />
              {activePrediction.modelAgreement}
            </span>
          </div>
        </div>
      </div>

      {/* Probability Distribution Bar (UP / NEUTRAL / DOWN) */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-xs font-mono">
          <span className="text-silver-bright font-bold">Ensemble Probability Density</span>
          <span className="text-silver-muted text-[11px]">Sum = 100% Normalized</span>
        </div>
        <ProbabilityBar
          up={activePrediction.probabilities.up}
          neutral={activePrediction.probabilities.neutral}
          down={activePrediction.probabilities.down}
        />
      </div>

      {/* Target & Invalidation Key Levels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
        <div className="p-3 rounded-lg bg-obsidian border border-charcoal-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-silver-muted">
            <Target className="w-4 h-4 text-emerald-bull" />
            <span>Horizon Target Level:</span>
          </div>
          <span className="font-bold text-silver-bright">
            {activePrediction.targetHorizonPrice.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="p-3 rounded-lg bg-obsidian border border-charcoal-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-silver-muted">
            <ShieldAlert className="w-4 h-4 text-crimson-bear" />
            <span>Model Invalidation Level:</span>
          </div>
          <span className="font-bold text-silver-bright">
            {activePrediction.invalidationLevel.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Core Rationales Explaining Prediction */}
      <div className="space-y-2 font-mono text-xs">
        <span className="text-silver-muted block font-semibold text-[11px] uppercase tracking-wider">
          Dominant Architectural Drivers
        </span>
        <div className="space-y-1.5">
          {activePrediction.keyFactors.map((factor: string, i: number) => (
            <div key={i} className="flex items-start gap-2 p-2 rounded bg-charcoal-surface/60 border border-charcoal-border/50 text-[11px]">
              <span className="text-gold font-bold">0{i + 1}.</span>
              <span className="text-silver">{factor}</span>
            </div>
          ))}
        </div>
      </div>
    </GlassCard>
  );
};

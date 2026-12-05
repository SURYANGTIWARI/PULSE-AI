import React, { useState } from 'react';
import { PredictionCard } from '../components/dashboard/PredictionCard';
import { TradingViewChartContainer } from '../components/dashboard/TradingViewChartContainer';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { MarketInstrument } from '../types';
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Layers, 
  Cpu, 
  CheckCircle2, 
  AlertTriangle,
  Zap
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [selectedInstrument, setSelectedInstrument] = useState<MarketInstrument>('NIFTY 50');

  // Ensemble Model Status Grid (Strictly no fake accuracy numbers)
  const ensembleModels = [
    { name: 'Temporal Wavelet CNN', type: 'Micro-Structure High Frequency', signal: 'BULLISH', weight: '28%', status: 'CALIBRATED' },
    { name: 'XGBoost Quantile Regressor', type: 'Option Chain Delta Flow', signal: 'BULLISH', weight: '24%', status: 'CALIBRATED' },
    { name: 'Bidirectional LSTM', type: 'Sequential Volatility Memory', signal: 'BULLISH', weight: '20%', status: 'CALIBRATED' },
    { name: 'Multi-Head Attention Transformer', type: 'Cross-Asset Macro Sentiment', signal: 'BULLISH', weight: '18%', status: 'CALIBRATED' },
    { name: 'Stochastic Order Flow Filter', type: 'Liquidity Imbalance Sweep', signal: 'NEUTRAL', weight: '10%', status: 'CALIBRATING' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Benchmark Summary Ticker Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-xs font-mono text-silver-muted">
            <span>NIFTY 50 (SPOT)</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-bull" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-silver-bright">24,360.50</span>
            <span className="text-xs font-mono font-semibold text-emerald-bull">+92.40 (+0.38%)</span>
          </div>
        </GlassCard>

        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-xs font-mono text-silver-muted">
            <span>BANK NIFTY (SPOT)</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-bull" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-silver-bright">52,180.20</span>
            <span className="text-xs font-mono font-semibold text-emerald-bull">+240.10 (+0.46%)</span>
          </div>
        </GlassCard>

        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-xs font-mono text-silver-muted">
            <span>INDIA VIX</span>
            <TrendingDown className="w-3.5 h-3.5 text-crimson-bear" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-silver-bright">13.42</span>
            <span className="text-xs font-mono font-semibold text-crimson-bear">-0.32 (-2.33%)</span>
          </div>
        </GlassCard>

        <GlassCard className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-xs font-mono text-silver-muted">
            <span>MODEL CALIBRATION</span>
            <Cpu className="w-3.5 h-3.5 text-gold" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-gold-light">PHASE 1</span>
            <span className="text-[10px] font-mono text-silver-muted">ENSEMBLE READY</span>
          </div>
        </GlassCard>
      </div>

      {/* Main Grid: Chart & Prediction Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Interactive Lightweight Chart */}
        <div className="xl:col-span-7 space-y-4">
          <TradingViewChartContainer instrument={selectedInstrument} />

          {/* Quick Instrument & Timeframe Controls */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-charcoal border border-charcoal-border font-mono text-xs">
            <div className="flex items-center gap-2">
              <span className="text-silver-muted">Active Focus:</span>
              <button
                onClick={() => setSelectedInstrument('NIFTY 50')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  selectedInstrument === 'NIFTY 50'
                    ? 'bg-gold text-obsidian font-bold shadow-gold-glow'
                    : 'text-silver-muted hover:text-silver'
                }`}
              >
                NIFTY 50
              </button>
              <button
                onClick={() => setSelectedInstrument('BANK NIFTY')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  selectedInstrument === 'BANK NIFTY'
                    ? 'bg-gold text-obsidian font-bold shadow-gold-glow'
                    : 'text-silver-muted hover:text-silver'
                }`}
              >
                BANK NIFTY
              </button>
            </div>

            <DataStatusTag status="CALIBRATION_PREVIEW" note="30-Min Interval" />
          </div>
        </div>

        {/* Right Column: AI Ensemble Prediction Card */}
        <div className="xl:col-span-5 space-y-4">
          <PredictionCard />
        </div>
      </div>

      {/* Walk-Forward Model Agreement Breakdown Section */}
      <GlassCard className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-charcoal-border pb-3">
          <div className="flex items-center gap-2.5">
            <Layers className="w-4 h-4 text-gold" />
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase tracking-wide">
              Walk-Forward Ensemble Conviction Matrix
            </h3>
          </div>
          <span className="text-xs font-mono text-gold-light bg-gold-glow px-2.5 py-0.5 rounded border border-gold/30">
            4 / 5 Models Bullish Consensus
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {ensembleModels.map((model, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-2 font-mono"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-silver-muted text-[10px]">WEIGHT: {model.weight}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  model.signal === 'BULLISH' ? 'bg-emerald-glow text-emerald-bull' : 'bg-charcoal text-silver-muted'
                }`}>
                  {model.signal}
                </span>
              </div>
              <h4 className="text-xs font-bold text-silver-bright leading-snug">{model.name}</h4>
              <p className="text-[10px] text-silver-muted leading-tight">{model.type}</p>
              <div className="pt-1 flex items-center gap-1.5 text-[9px] text-gold-light border-t border-charcoal-border/50">
                <CheckCircle2 className="w-3 h-3 text-gold" />
                <span>{model.status}</span>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};

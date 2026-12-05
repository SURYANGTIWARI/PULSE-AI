import React from 'react';
import { TrendingUp, TrendingDown, Shield } from 'lucide-react';

interface FallbackEmblemProps {
  pulseState: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export const FallbackEmblem: React.FC<FallbackEmblemProps> = ({ pulseState }) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-8 select-none">
      <div className="relative w-64 h-64 flex items-center justify-center">
        {/* Outer Gold Ring */}
        <div className="absolute inset-0 rounded-full border border-gold/30 animate-pulse" />
        <div className="absolute inset-4 rounded-full border border-charcoal-border" />
        
        {/* Dual Polarity Badges */}
        <div className="flex items-center gap-6 z-10">
          <div className={`p-4 rounded-2xl border transition-all ${
            pulseState === 'BULLISH' 
              ? 'bg-emerald-glow border-emerald-bull text-emerald-bull shadow-bull-glow scale-110' 
              : 'bg-charcoal/80 border-charcoal-border text-silver-muted'
          }`}>
            <TrendingUp className="w-8 h-8" />
            <span className="text-[10px] font-mono font-bold block mt-1">BULL</span>
          </div>

          <Shield className="w-6 h-6 text-gold/60" />

          <div className={`p-4 rounded-2xl border transition-all ${
            pulseState === 'BEARISH' 
              ? 'bg-crimson-glow border-crimson-bear text-crimson-bear shadow-bear-glow scale-110' 
              : 'bg-charcoal/80 border-charcoal-border text-silver-muted'
          }`}>
            <TrendingDown className="w-8 h-8" />
            <span className="text-[10px] font-mono font-bold block mt-1">BEAR</span>
          </div>
        </div>
      </div>
      <p className="text-xs font-mono text-silver-muted mt-4">
        2D Glassmorphic Emblem Active (Hardware Acceleration Fallback)
      </p>
    </div>
  );
};

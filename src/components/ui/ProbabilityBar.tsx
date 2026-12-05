import React from 'react';

interface ProbabilityBarProps {
  up: number;
  neutral: number;
  down: number;
  showLabels?: boolean;
}

export const ProbabilityBar: React.FC<ProbabilityBarProps> = ({
  up,
  neutral,
  down,
  showLabels = true,
}) => {
  // Ensure probabilities sum gracefully to 100
  const total = up + neutral + down || 100;
  const upPct = Math.round((up / total) * 100);
  const neutralPct = Math.round((neutral / total) * 100);
  const downPct = 100 - upPct - neutralPct;

  return (
    <div className="w-full space-y-1.5 font-mono">
      {showLabels && (
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-emerald-bull font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-bull inline-block" />
            UP {upPct}%
          </span>
          <span className="text-silver-muted font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-silver-muted inline-block" />
            NEUTRAL {neutralPct}%
          </span>
          <span className="text-crimson-bear font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-crimson-bear inline-block" />
            DOWN {downPct}%
          </span>
        </div>
      )}

      {/* Progress Bar Container */}
      <div className="h-2 w-full bg-charcoal-border/50 rounded-full overflow-hidden flex p-0.5 border border-charcoal-border/80">
        <div
          style={{ width: `${upPct}%` }}
          className="h-full bg-emerald-bull rounded-l-full transition-all duration-500 shadow-bull-glow"
        />
        <div
          style={{ width: `${neutralPct}%` }}
          className="h-full bg-silver-dim/60 transition-all duration-500"
        />
        <div
          style={{ width: `${downPct}%` }}
          className="h-full bg-crimson-bear rounded-r-full transition-all duration-500 shadow-bear-glow"
        />
      </div>
    </div>
  );
};

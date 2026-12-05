import React from 'react';
import { SignalDirection } from '../../types';
import { TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react';

interface SignalBadgeProps {
  direction: SignalDirection;
  size?: 'sm' | 'md' | 'lg';
}

export const SignalBadge: React.FC<SignalBadgeProps> = ({ direction, size = 'md' }) => {
  const getStyles = () => {
    switch (direction) {
      case 'BULLISH':
        return {
          bg: 'bg-emerald-glow border-emerald-bull/40 text-emerald-bull',
          icon: TrendingUp,
          label: 'BULLISH SIGNAL',
        };
      case 'BEARISH':
        return {
          bg: 'bg-crimson-glow border-crimson-bear/40 text-crimson-bear',
          icon: TrendingDown,
          label: 'BEARISH SIGNAL',
        };
      case 'NEUTRAL':
        return {
          bg: 'bg-charcoal-border/30 border-silver-muted/40 text-silver',
          icon: Minus,
          label: 'EQUILIBRIUM / NEUTRAL',
        };
      case 'NO_CLEAR_SIGNAL':
      default:
        return {
          bg: 'bg-gold-glow border-gold/40 text-gold-light',
          icon: AlertCircle,
          label: 'NO CLEAR SIGNAL (INSUFFICIENT CONVICTION)',
        };
    }
  };

  const { bg, icon: Icon, label } = getStyles();

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3.5 py-1.5 gap-2 font-semibold',
  }[size];

  return (
    <span
      className={`inline-flex items-center font-mono uppercase tracking-wider rounded-md border backdrop-blur-md ${bg} ${sizeClasses}`}
    >
      <Icon className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      <span>{label}</span>
    </span>
  );
};

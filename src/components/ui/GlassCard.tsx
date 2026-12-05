import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'gold' | 'interactive';
  children: React.ReactNode;
  className?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  variant = 'default',
  children,
  className = '',
  ...props
}) => {
  return (
    <div
      className={twMerge(
        clsx(
          'rounded-xl transition-all duration-200',
          variant === 'default' && 'glass-panel',
          variant === 'gold' && 'glass-panel-gold',
          variant === 'interactive' && 'glass-panel glass-panel-hover cursor-pointer'
        ),
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-7',
};

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  padding = 'md',
  elevated = false,
}) => {
  return (
    <div
      className={`${
        elevated ? 'liquid-glass-elevated' : 'liquid-glass'
      } rounded-2xl transition-colors duration-200 ${PADDING_MAP[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

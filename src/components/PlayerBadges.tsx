import React from 'react';
import { Crown } from 'lucide-react';
import { formatNumber } from '../utils/format';
import { Coin3DIcon } from './CuteCharms';

export const OwnerBadge: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span
    className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#FFD60A] border border-b-2 border-[#D4AF37]/75 bg-gradient-to-b from-[#D4AF37]/25 to-[#B45309]/25 rounded-[7px] shrink-0 ${
      compact ? 'text-[9px] px-1.5 py-0.5' : 'text-[10px] px-2 py-0.5'
    }`}
    style={{ boxShadow: '0 3px 10px -2px rgba(255, 214, 10, 0.35), inset 0 1px 0 rgba(255,255,255,0.28)' }}
  >
    <Crown
      className={compact ? 'w-2.5 h-2.5 text-[#FFD60A]' : 'w-3 h-3 text-[#FFD60A]'}
      strokeWidth={2.2}
      style={{ filter: 'drop-shadow(0 0 4px rgba(255, 214, 10, 0.85))' }}
    />
    <span>OWNER</span>
  </span>
);

export const CoinDisplay: React.FC<{
  coins?: number | null;
  isOwner?: boolean;
  className?: string;
  iconSize?: 'sm' | 'md';
}> = ({ coins, isOwner, className = '', iconSize = 'md' }) => {
  const pxSize = iconSize === 'sm' ? 16 : 19;

  if (isOwner) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-extrabold text-[#FFD60A] ${className}`}
        style={{ textShadow: '0 2px 10px rgba(255, 214, 10, 0.65)' }}
      >
        <Coin3DIcon size={pxSize} className="shrink-0" />
        <span className="text-[1.08em] leading-none">∞</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums text-[#FACC15] font-bold ${className}`}>
      <Coin3DIcon size={pxSize} className="shrink-0" />
      <span>{formatNumber(coins)} Coin</span>
    </span>
  );
};

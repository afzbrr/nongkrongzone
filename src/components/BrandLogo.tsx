import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'sm' }) => {
  const textSize = size === 'md' ? 'text-[18px]' : 'text-[15.5px]';

  return (
    <span
      className={`font-brand font-extrabold italic uppercase tracking-tight inline-flex items-baseline gap-1 select-none leading-none ${textSize}`}
      style={{ transform: 'skewX(-5deg)' }}
    >
      <span style={{ color: 'var(--nz-brand-nongkrong)' }}>NONGKRONG</span>
      <span className="relative inline-flex items-baseline">
        <span
          style={{
            color: 'var(--nz-brand-zone)',
            textShadow: '0 0 14px color-mix(in srgb, var(--nz-brand-zone) 42%, transparent)',
          }}
        >
          ZONE.
        </span>
        <span
          aria-hidden="true"
          className="absolute left-0 right-1 -bottom-1 h-[2px] rounded-full opacity-90"
          style={{
            background: 'linear-gradient(90deg, var(--nz-brand-zone) 0%, transparent 100%)',
          }}
        />
      </span>
    </span>
  );
};

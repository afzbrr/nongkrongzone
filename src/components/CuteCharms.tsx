import React, { useId } from 'react';

interface CharmProps {
  size?: number;
  className?: string;
}

interface Icon3DProps extends CharmProps {
  active?: boolean;
}

/**
 * 3D Clay Mochi Mascot with glossy lighting, puffy ears, rosy 3D cheeks,
 * shiny eyes, and floating 3D star charm.
 */
export const MochiMascotMini: React.FC<CharmProps> = ({ size = 40, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 nz-cute-float ${className}`}
      style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))' }}
    >
      <defs>
        <radialGradient id={`${uid}-body`} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#FFF5EE" />
          <stop offset="100%" stopColor="#E6D5C8" />
        </radialGradient>
        <radialGradient id={`${uid}-ear`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFC2DB" />
          <stop offset="100%" stopColor="#EC4899" />
        </radialGradient>
        <radialGradient id={`${uid}-star`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </radialGradient>
      </defs>

      {/* Soft floor contact shadow */}
      <ellipse cx="28" cy="49" rx="15" ry="3.5" fill="#000000" fillOpacity="0.28" />

      {/* 3D Ears */}
      <ellipse cx="18" cy="17" rx="5.5" ry="7.8" transform="rotate(-16 18 17)" fill={`url(#${uid}-body)`} />
      <ellipse cx="38" cy="17" rx="5.5" ry="7.8" transform="rotate(16 38 17)" fill={`url(#${uid}-body)`} />
      <ellipse cx="18.3" cy="17.5" rx="2.7" ry="4.4" transform="rotate(-16 18.3 17.5)" fill={`url(#${uid}-ear)`} />
      <ellipse cx="37.7" cy="17.5" rx="2.7" ry="4.4" transform="rotate(16 37.7 17.5)" fill={`url(#${uid}-ear)`} />

      {/* 3D Chubby Body */}
      <path
        d="M10.5 31.5C10.5 21.5 17.8 15.5 28 15.5C38.2 15.5 45.5 21.5 45.5 31.5C45.5 40.5 38.6 46 28 46C17.4 46 10.5 40.5 10.5 31.5Z"
        fill={`url(#${uid}-body)`}
      />

      {/* Top Glossy Specular Highlight */}
      <ellipse cx="22" cy="21" rx="7.5" ry="3.2" transform="rotate(-14 22 21)" fill="#FFFFFF" fillOpacity="0.88" />

      {/* Rosy 3D Cheeks */}
      <ellipse cx="18" cy="33.5" rx="3.8" ry="2.2" fill="#FB7185" fillOpacity="0.55" />
      <ellipse cx="38" cy="33.5" rx="3.8" ry="2.2" fill="#FB7185" fillOpacity="0.55" />

      {/* Shiny 3D Eyes */}
      <circle cx="21.5" cy="29.5" r="2.7" fill="#18181B" />
      <circle cx="34.5" cy="29.5" r="2.7" fill="#18181B" />
      <circle cx="20.6" cy="28.4" r="1.05" fill="#FFFFFF" />
      <circle cx="33.6" cy="28.4" r="1.05" fill="#FFFFFF" />
      <circle cx="22.4" cy="30.6" r="0.45" fill="#FFFFFF" fillOpacity="0.8" />
      <circle cx="35.4" cy="30.6" r="0.45" fill="#FFFFFF" fillOpacity="0.8" />

      {/* Cute Smile */}
      <path
        d="M25.5 33.2C26.2 34.4 27.3 34.4 28 33.4C28.7 34.4 29.8 34.4 30.5 33.2"
        stroke="#18181B"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3D Floating Gold Star */}
      <path
        d="M45.5 9L47 12.6L50.8 13.8L47 15L45.5 18.6L44 15L40.2 13.8L44 12.6L45.5 9Z"
        fill={`url(#${uid}-star)`}
      />
    </svg>
  );
};

/**
 * 3D Glossy Gold Coin Cylinder SVG
 */
export const Coin3DIcon: React.FC<CharmProps> = ({ size = 22, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.35))' }}
    >
      <defs>
        <linearGradient id={`${uid}-rim`} x1="4" y1="6" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <radialGradient id={`${uid}-face`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>
      <circle cx="16.8" cy="17.5" r="11.5" fill={`url(#${uid}-rim)`} />
      <circle cx="15.5" cy="15.5" r="11.5" fill={`url(#${uid}-face)`} />
      <circle cx="15.5" cy="15.5" r="8.2" stroke="#FEF9C3" strokeOpacity="0.65" strokeWidth="1.3" />
      <path
        d="M15.5 10.4L17 13.6L20.5 14.1L18 16.5L18.6 20L15.5 18.3L12.4 20L13 16.5L10.5 14.1L14 13.6L15.5 10.4Z"
        fill="#FFFBEB"
      />
      <ellipse cx="11.5" cy="9.5" rx="3.5" ry="1.4" transform="rotate(-28 11.5 9.5)" fill="#FFFFFF" fillOpacity="0.7" />
    </svg>
  );
};

/**
 * 3D Glossy Clay Icons for Navigation & Header
 */
export const Search3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${uid}-glass`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
      </defs>
      <path d="M17.5 17.5L23.5 23.5" stroke={active ? '#0284C7' : '#64748B'} strokeWidth="3.8" strokeLinecap="round" />
      <circle cx="12.5" cy="12.5" r="7.5" fill={`url(#${uid}-glass)`} />
      <circle cx="12.5" cy="12.5" r="4.6" fill="#FFFFFF" fillOpacity="0.35" />
      <ellipse cx="10.2" cy="9.5" rx="2.4" ry="1.1" transform="rotate(-30 10.2 9.5)" fill="#FFFFFF" fillOpacity="0.88" />
    </svg>
  );
};

export const Bell3DIcon: React.FC<Icon3DProps> = ({ size = 22, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${uid}-bell`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>
      <circle cx="14" cy="22.5" r="2.8" fill="#B45309" />
      <path
        d="M8 12.2C8 8.3 10.7 5.5 14 5.5C17.3 5.5 20 8.3 20 12.2V17.2L22.6 20.2H5.4L8 17.2V12.2Z"
        fill={`url(#${uid}-bell)`}
      />
      <ellipse cx="11.8" cy="10.5" rx="1.8" ry="3.2" transform="rotate(10 11.8 10.5)" fill="#FFFFFF" fillOpacity="0.65" />
    </svg>
  );
};

export const Chat3DIcon: React.FC<Icon3DProps> = ({ size = 22, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${uid}-chat`} cx="32%" cy="24%" r="75%">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </radialGradient>
      </defs>
      <path
        d="M5.5 13C5.5 8.5 9.3 5.5 14 5.5C18.7 5.5 22.5 8.5 22.5 13C22.5 17.5 18.7 20.5 14 20.5C12.5 20.5 11.1 20.2 9.9 19.6L6 21.8L7.2 18.1C6.1 16.7 5.5 14.9 5.5 13Z"
        fill={`url(#${uid}-chat)`}
      />
      <circle cx="10.5" cy="13" r="1.35" fill="#FFFFFF" />
      <circle cx="14" cy="13" r="1.35" fill="#FFFFFF" />
      <circle cx="17.5" cy="13" r="1.35" fill="#FFFFFF" />
      <ellipse cx="10.5" cy="8.5" rx="3" ry="1.1" transform="rotate(-14 10.5 8.5)" fill="#FFFFFF" fillOpacity="0.55" />
    </svg>
  );
};

export const Home3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${uid}-roof`} x1="5" y1="5" x2="23" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FDA4AF' : '#CBD5E1'} />
          <stop offset="100%" stopColor={active ? '#E11D48' : '#64748B'} />
        </linearGradient>
        <linearGradient id={`${uid}-wall`} x1="7" y1="12" x2="21" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      <rect x="6.8" y="12.5" width="14.4" height="11.5" rx="3.2" fill={`url(#${uid}-wall)`} />
      <rect x="11.8" y="16.5" width="4.4" height="7.5" rx="2" fill={active ? '#F59E0B' : '#94A3B8'} />
      <path
        d="M3.8 13.5L13 5.2C13.6 4.7 14.4 4.7 15 5.2L24.2 13.5C24.9 14.1 24.5 15.2 23.6 15.2H4.4C3.5 15.2 3.1 14.1 3.8 13.5Z"
        fill={`url(#${uid}-roof)`}
      />
    </svg>
  );
};

export const Nobar3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${uid}-tv`} x1="4" y1="7" x2="24" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#C4B5FD' : '#CBD5E1'} />
          <stop offset="100%" stopColor={active ? '#7C3AED' : '#64748B'} />
        </linearGradient>
      </defs>
      <path d="M10.5 4.8L14 8.2L17.5 4.8" stroke={active ? '#A78BFA' : '#94A3B8'} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="4" y="8" width="20" height="14.5" rx="4.5" fill={`url(#${uid}-tv)`} />
      <rect x="6.5" y="10.4" width="15" height="9.7" rx="2.5" fill="#0F172A" />
      <path d="M12.5 12.8L17 15.2L12.5 17.6V12.8Z" fill="#38BDF8" />
    </svg>
  );
};

export const Game3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${uid}-pad`} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor={active ? '#6EE7B7' : '#CBD5E1'} />
          <stop offset="100%" stopColor={active ? '#059669' : '#64748B'} />
        </radialGradient>
      </defs>
      <rect x="3.5" y="8.5" width="21" height="12.5" rx="6.25" fill={`url(#${uid}-pad)`} />
      <path d="M9.5 12.2V17.2M7 14.7H12" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17.5" cy="13.5" r="1.3" fill="#FDE047" />
      <circle cx="20" cy="15.8" r="1.3" fill="#FB7185" />
    </svg>
  );
};

export const Store3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${uid}-bag`} x1="6" y1="9" x2="22" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FDBA74' : '#CBD5E1'} />
          <stop offset="100%" stopColor={active ? '#EA580C' : '#64748B'} />
        </linearGradient>
      </defs>
      <path d="M10 10V8.2C10 6 11.8 4.2 14 4.2C16.2 4.2 18 6 18 8.2V10" stroke={active ? '#FB923C' : '#94A3B8'} strokeWidth="2.3" strokeLinecap="round" />
      <rect x="5.5" y="9.2" width="17" height="14.6" rx="4.2" fill={`url(#${uid}-bag)`} />
      <ellipse cx="10" cy="13" rx="2.8" ry="1.2" transform="rotate(-25 10 13)" fill="#FFFFFF" fillOpacity="0.55" />
    </svg>
  );
};

export const Profile3DIcon: React.FC<Icon3DProps> = ({ size = 22, active = false, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <radialGradient id={`${uid}-usr`} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor={active ? '#93C5FD' : '#E2E8F0'} />
          <stop offset="100%" stopColor={active ? '#2563EB' : '#64748B'} />
        </radialGradient>
      </defs>
      <circle cx="14" cy="9.5" r="4.5" fill={`url(#${uid}-usr)`} />
      <path d="M6 22.5C6 18.2 9.6 15.5 14 15.5C18.4 15.5 22 18.2 22 22.5C22 23.4 21.3 24 20.4 24H7.6C6.7 24 6 23.4 6 22.5Z" fill={`url(#${uid}-usr)`} />
    </svg>
  );
};

/**
 * 3D Clay Empty-State Illustrations
 */
export const CuteEmptyFeed: React.FC<CharmProps> = ({ size = 84, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`nz-cute-float ${className}`}
      style={{ filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.32))' }}
    >
      <defs>
        <linearGradient id={`${uid}-card`} x1="18" y1="20" x2="78" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.12" />
        </linearGradient>
        <radialGradient id={`${uid}-sun`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
      </defs>
      <ellipse cx="48" cy="84" rx="28" ry="5" fill="#000000" fillOpacity="0.24" />
      <rect x="18" y="22" width="60" height="50" rx="18" fill="var(--nz-elevated)" stroke="var(--nz-border)" strokeWidth="2" />
      <rect x="18" y="22" width="60" height="50" rx="18" fill={`url(#${uid}-card)`} />
      <circle cx="35" cy="40" r="6.5" fill={`url(#${uid}-sun)`} />
      <path d="M26 61L38 48L48 57L58 45L70 61H26Z" fill="var(--nz-accent)" fillOpacity="0.6" />
      <circle cx="72" cy="24" r="11" fill="#FFFDF9" stroke="var(--nz-border)" strokeWidth="1.5" />
      <circle cx="69.2" cy="23.4" r="1.4" fill="#18181B" />
      <circle cx="74.8" cy="23.4" r="1.4" fill="#18181B" />
      <path d="M70.4 26.8C71.3 27.8 72.7 27.8 73.6 26.8" stroke="#18181B" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
};

export const CuteEmptySearch: React.FC<CharmProps> = ({ size = 78, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 90 90"
      fill="none"
      aria-hidden="true"
      className={`nz-cute-float ${className}`}
      style={{ filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.32))' }}
    >
      <defs>
        <radialGradient id={`${uid}-lens`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="60%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
      </defs>
      <ellipse cx="44" cy="79" rx="24" ry="4.5" fill="#000000" fillOpacity="0.24" />
      <path d="M51 51L66 66" stroke="var(--nz-accent)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="40" cy="40" r="19" fill={`url(#${uid}-lens)`} />
      <circle cx="40" cy="40" r="13.5" fill="var(--nz-card)" fillOpacity="0.82" />
      <circle cx="35" cy="38.5" r="2" fill="var(--nz-text)" />
      <circle cx="45" cy="38.5" r="2" fill="var(--nz-text)" />
      <path d="M37 44C38.4 45.4 41.6 45.4 43 44" stroke="var(--nz-text)" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="31.5" cy="42" rx="2.3" ry="1.3" fill="#FB7185" fillOpacity="0.7" />
      <ellipse cx="48.5" cy="42" rx="2.3" ry="1.3" fill="#FB7185" fillOpacity="0.7" />
    </svg>
  );
};

export const CuteEmptyMailbox: React.FC<CharmProps> = ({ size = 82, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 92 92"
      fill="none"
      aria-hidden="true"
      className={`nz-cute-float ${className}`}
      style={{ filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.32))' }}
    >
      <defs>
        <radialGradient id={`${uid}-b`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </radialGradient>
      </defs>
      <ellipse cx="46" cy="81" rx="24" ry="4.5" fill="#000000" fillOpacity="0.24" />
      <circle cx="46" cy="65" r="6" fill="#B45309" />
      <path
        d="M27 40C27 29 35.5 21 46 21C56.5 21 65 29 65 40V54L71 61H21L27 54V40Z"
        fill={`url(#${uid}-b)`}
      />
      <ellipse cx="37" cy="34" rx="3.2" ry="6.5" transform="rotate(15 37 34)" fill="#FFFFFF" fillOpacity="0.55" />
      <circle cx="40.5" cy="43" r="2.1" fill="#18181B" />
      <circle cx="51.5" cy="43" r="2.1" fill="#18181B" />
      <path d="M43.5 47.2C44.8 48.6 47.2 48.6 48.5 47.2" stroke="#18181B" strokeWidth="1.7" strokeLinecap="round" />
      <ellipse cx="36" cy="46.5" rx="2.6" ry="1.4" fill="#FB7185" fillOpacity="0.7" />
      <ellipse cx="56" cy="46.5" rx="2.6" ry="1.4" fill="#FB7185" fillOpacity="0.7" />
    </svg>
  );
};

export const CuteEmptyChat: React.FC<CharmProps> = ({ size = 82, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 92 92"
      fill="none"
      aria-hidden="true"
      className={`nz-cute-float ${className}`}
      style={{ filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.32))' }}
    >
      <defs>
        <radialGradient id={`${uid}-bbl`} cx="32%" cy="26%" r="75%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </radialGradient>
      </defs>
      <ellipse cx="46" cy="80" rx="25" ry="4.5" fill="#000000" fillOpacity="0.24" />
      <path
        d="M17 42C17 29.5 28.5 22 44.5 22C60.5 22 72 29.5 72 42C72 54.5 60.5 62 44.5 62C40.5 62 36.7 61.4 33.3 60.2L21 67L24.5 56.5C19.8 52.7 17 47.7 17 42Z"
        fill={`url(#${uid}-bbl)`}
      />
      <ellipse cx="32" cy="30" rx="8" ry="2.6" transform="rotate(-12 32 30)" fill="#FFFFFF" fillOpacity="0.52" />
      <circle cx="37.5" cy="42" r="2.2" fill="#0F172A" />
      <circle cx="51.5" cy="42" r="2.2" fill="#0F172A" />
      <circle cx="36.8" cy="41.2" r="0.8" fill="#FFFFFF" />
      <circle cx="50.8" cy="41.2" r="0.8" fill="#FFFFFF" />
      <path d="M41.5 46.2C43 47.8 46 47.8 47.5 46.2" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="32.5" cy="45.5" rx="2.8" ry="1.5" fill="#FDA4AF" fillOpacity="0.8" />
      <ellipse cx="56.5" cy="45.5" rx="2.8" ry="1.5" fill="#FDA4AF" fillOpacity="0.8" />
    </svg>
  );
};

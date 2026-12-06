import React, { useId } from 'react';
import { GIFT_BY_ID } from '../data/storeCatalog';

interface GiftVisualProps {
  giftId: string;
  size?: number;
  animate?: boolean;
  className?: string;
}

export const GiftVisual: React.FC<GiftVisualProps> = ({
  giftId,
  size = 64,
  animate = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = GIFT_BY_ID.get(giftId);
  const glowColor = meta?.glow_color || 'rgba(250, 204, 21, 0.36)';

  const renderArtwork = () => {
    switch (giftId) {
      case 'love':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-heartbeat' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`lv-${uid}`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#FF9EBB" />
                <stop offset="45%" stopColor="#FF2D55" />
                <stop offset="100%" stopColor="#9F1239" />
              </radialGradient>
            </defs>
            <circle cx="40" cy="40" r="32" fill={glowColor} opacity="0.35" />
            <path
              d="M40 67C38.5 67 12 49.5 12 29.5 12 19.8 19.6 12 28.8 12c5.2 0 9.8 2.6 11.2 6.5C41.4 14.6 46 12 51.2 12 60.4 12 68 19.8 68 29.5 68 49.5 41.5 67 40 67z"
              fill={`url(#lv-${uid})`}
              stroke="#FFE4E6"
              strokeWidth="1.4"
            />
            <ellipse
              cx="27"
              cy="25"
              rx="6.5"
              ry="3.6"
              transform="rotate(-32 27 25)"
              fill="#FFFFFF"
              opacity="0.6"
            />
            <path
              d="M64 13l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined}
            />
            <path
              d="M15 53l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
              fill="#FBCFE8"
              style={animate ? { animation: 'twinkle 1.9s ease-in-out 0.5s infinite' } : undefined}
            />
          </svg>
        );

      case 'bunga':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-sway' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`tp-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="55%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`wr-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="55%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#FBCFE8" />
              </linearGradient>
            </defs>
            {/* Back Pastel Wrap Flare */}
            <path
              d="M17 34c7-6 39-6 46 0l-9 18H26z"
              fill="#F9A8D4"
              stroke="#FFF1F2"
              strokeWidth="1.2"
            />
            {/* Tulip Leaves */}
            <path d="M26 39c-6-6-10-12-7-17 5 1 10 7 10 15z" fill="#22C55E" />
            <path d="M54 39c6-6 10-12 7-17-5 1-10 7-10 15z" fill="#4ADE80" />
            {/* Tulip Stems */}
            <path d="M29 33l7 15M40 28v20M51 33l-7 15" stroke="#16A34A" strokeWidth="2.8" strokeLinecap="round" />
            {/* Left Pink Tulip */}
            <g transform="rotate(-14 27 25)">
              <path
                d="M27 14c-4.5 2-7 6.5-7 11.5 0 4.5 3.2 7.5 7 7.5s7-3 7-7.5C34 20.5 31.5 16 27 14z"
                fill={`url(#tp-${uid})`}
                stroke="#FFF1F2"
                strokeWidth="1.1"
              />
              <path d="M23 18c1.5-2 4-2.5 5.5 0" stroke="#FDF2F8" strokeWidth="1.2" fill="none" opacity="0.85" />
            </g>
            {/* Right Pink Tulip */}
            <g transform="rotate(14 53 25)">
              <path
                d="M53 14c-4.5 2-7 6.5-7 11.5 0 4.5 3.2 7.5 7 7.5s7-3 7-7.5C60 20.5 57.5 16 53 14z"
                fill={`url(#tp-${uid})`}
                stroke="#FFF1F2"
                strokeWidth="1.1"
              />
              <path d="M49 18c1.5-2 4-2.5 5.5 0" stroke="#FDF2F8" strokeWidth="1.2" fill="none" opacity="0.85" />
            </g>
            {/* Center Hero Pink Tulip */}
            <path
              d="M40 10c-5.5 2.5-8.5 7.5-8.5 13.5 0 5.2 3.8 8.8 8.5 8.8s8.5-3.6 8.5-8.8C48.5 17.5 45.5 12.5 40 10z"
              fill={`url(#tp-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.3"
            />
            <path d="M35.5 15c2-3 7-3 9 0" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.85" />
            {/* Cute Baby's Breath Dots */}
            <circle cx="21" cy="34" r="2" fill="#FFFFFF" />
            <circle cx="59" cy="34" r="2" fill="#FFFFFF" />
            <circle cx="34" cy="34" r="1.8" fill="#FEF08A" />
            <circle cx="46" cy="34" r="1.8" fill="#FEF08A" />
            {/* Bouquet Wrap Cone */}
            <path
              d="M21 38c6-3 32-3 38 0L43.5 69c-1.5 2.8-5.5 2.8-7 0L21 38z"
              fill={`url(#wr-${uid})`}
              stroke="#F472B6"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path d="M27 42l13 24M53 42L40 66" stroke="#F9A8D4" strokeWidth="1.1" opacity="0.7" />
            {/* Cute Ribbon Bow */}
            <path d="M40 53l-9-5v10zM40 53l9-5v10z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.9" />
            <path d="M38 55l-4 9M42 55l4 9" stroke="#EC4899" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="40" cy="53" r="3" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1" />
            {/* Sparkles */}
            <path
              d="M14 17l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out infinite' } : undefined}
            />
            <path
              d="M65 15l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1z"
              fill="#FDE68A"
              style={animate ? { animation: 'twinkle 2s ease-in-out 0.55s infinite' } : undefined}
            />
          </svg>
        );

      case 'pita_pink':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`rb-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="50%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#BE185D" />
              </linearGradient>
            </defs>
            {/* Tails */}
            <path d="M35 42L20 67l9-3 3 7 8-24z" fill="#DB2777" />
            <path d="M45 42l15 25-9-3-3 7-8-24z" fill="#EC4899" />
            {/* Left & Right Wings */}
            <path
              d="M38 38C25 18 8 20 10 35c2 14 19 14 28 5z"
              fill={`url(#rb-${uid})`}
              stroke="#FCE7F3"
              strokeWidth="1.4"
            />
            <path
              d="M42 38c13-20 30-18 28-3-2 14-19 14-28 5z"
              fill={`url(#rb-${uid})`}
              stroke="#FCE7F3"
              strokeWidth="1.4"
            />
            {/* Inner folds */}
            <path d="M17 33c5-4 13-1 18 4" stroke="#FDF2F8" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7" />
            <path d="M63 33c-5-4-13-1-18 4" stroke="#FDF2F8" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7" />
            {/* Center Pearl Knot */}
            <circle cx="40" cy="39" r="7.5" fill="#F9A8D4" stroke="#FFF1F2" strokeWidth="1.8" />
            <circle cx="38" cy="37" r="2.2" fill="#FFFFFF" opacity="0.85" />
          </svg>
        );

      case 'lolipop':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-sway' : ''}`}
            aria-hidden="true"
          >
            {/* Stick */}
            <rect x="37.5" y="42" width="5" height="30" rx="2.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
            {/* Rotating Candy Swirl */}
            <g className={animate ? 'nz-gift-candy' : ''} style={{ transformOrigin: '40px 29px' }}>
              <circle cx="40" cy="29" r="20" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1.6" />
              <path
                d="M40 29c0-4 5-6 8-3 4 4 2 11-4 13-8 2-15-4-15-12 0-10 9-17 18-15"
                fill="none"
                stroke="#FEF08A"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M40 29c-3 2-6-1-5-5 1-5 7-7 11-5 6 3 7 11 3 16"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <ellipse cx="32" cy="19" rx="5" ry="2.6" transform="rotate(-30 32 19)" fill="#FFFFFF" opacity="0.55" />
            </g>
            {/* Mini Bow on Stick */}
            <path d="M40 50l-7-4v8zM40 50l7-4v8z" fill="#EC4899" />
            <circle cx="40" cy="50" r="2.5" fill="#FDE68A" />
          </svg>
        );

      case 'coklat':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`chb-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="50%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
              <linearGradient id={`chd-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7C2D12" />
                <stop offset="100%" stopColor="#431407" />
              </linearGradient>
              <linearGradient id={`chm-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B45309" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
            </defs>
            {/* Outer Square Chocolate Gift Box */}
            <rect
              x="10"
              y="18"
              width="60"
              height="48"
              rx="8"
              fill={`url(#chb-${uid})`}
              stroke="#FEF08A"
              strokeWidth="1.6"
            />
            {/* Inner Box Tray */}
            <rect
              x="14"
              y="22"
              width="52"
              height="40"
              rx="5"
              fill="#3B170B"
              stroke="#F59E0B"
              strokeWidth="1"
            />
            {/* 6 Small Square Chocolate Cubes (3x2 Grid) */}
            {/* Top Left Square */}
            <rect x="17" y="25" width="14" height="15" rx="2.5" fill={`url(#chd-${uid})`} stroke="#A16207" strokeWidth="0.9" />
            <rect x="20" y="28" width="8" height="9" rx="1.2" fill="#92400E" opacity="0.7" />
            {/* Top Center Square */}
            <rect x="33" y="25" width="14" height="15" rx="2.5" fill={`url(#chm-${uid})`} stroke="#FDE68A" strokeWidth="0.9" />
            <path d="M35 29l10 3M35 34l10 3" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
            {/* Top Right Square */}
            <rect x="49" y="25" width="14" height="15" rx="2.5" fill={`url(#chd-${uid})`} stroke="#A16207" strokeWidth="0.9" />
            <rect x="52" y="28" width="8" height="9" rx="1.2" fill="#9A3412" opacity="0.8" />
            {/* Bottom Left Square */}
            <rect x="17" y="43" width="14" height="15" rx="2.5" fill={`url(#chm-${uid})`} stroke="#FDE68A" strokeWidth="0.9" />
            <rect x="20" y="46" width="8" height="9" rx="1.2" fill="#D97706" opacity="0.6" />
            {/* Bottom Center Square */}
            <rect x="33" y="43" width="14" height="15" rx="2.5" fill={`url(#chd-${uid})`} stroke="#A16207" strokeWidth="0.9" />
            <circle cx="40" cy="50.5" r="2.8" fill="#FDE68A" />
            {/* Bottom Right Square */}
            <rect x="49" y="43" width="14" height="15" rx="2.5" fill={`url(#chm-${uid})`} stroke="#FDE68A" strokeWidth="0.9" />
            <path d="M51 47l10 3M51 52l10 3" stroke="#FEF3C7" strokeWidth="1.4" strokeLinecap="round" />
            {/* Satin Ribbon Corner Bow */}
            <path d="M55 18l11-7-3 10z" fill="#EF4444" stroke="#FECACA" strokeWidth="0.8" />
            <path d="M55 18l3-11 7 7z" fill="#DC2626" stroke="#FECACA" strokeWidth="0.8" />
            <circle cx="55.5" cy="18" r="2.5" fill="#FEF08A" />
          </svg>
        );

      case 'bola':
        return (
          <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
            <ellipse cx="40" cy="69" rx="18" ry="4" fill="#000000" opacity="0.32" />
            <g className={animate ? 'nz-gift-ball' : ''} style={{ transformOrigin: '40px 38px' }}>
              <defs>
                <radialGradient id={`bl-${uid}`} cx="34%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="70%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#94A3B8" />
                </radialGradient>
              </defs>
              <circle cx="40" cy="38" r="22" fill={`url(#bl-${uid})`} stroke="#334155" strokeWidth="1.6" />
              {/* Center Pentagon */}
              <polygon points="40,29 48,35 45,44 35,44 32,35" fill="#1E293B" />
              {/* Outer Patches */}
              <polygon points="40,16 45,21 35,21" fill="#1E293B" />
              <polygon points="60,31 55,37 58,43 62,38" fill="#1E293B" />
              <polygon points="20,31 25,37 22,43 18,38" fill="#1E293B" />
              <polygon points="32,57 36,52 44,52 48,57" fill="#1E293B" />
              <path
                d="M40 29V21M48 35l7 2M45 44l-1 8M35 44l1 8M32 35l-7 2"
                stroke="#334155"
                strokeWidth="1.6"
              />
            </g>
            <path
              d="M64 16l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#4ADE80"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'beruang_coklat':
      case 'beruang_pink': {
        const isPink = giftId === 'beruang_pink';
        const furMain = isPink ? '#FB7185' : '#C27838';
        const furDark = isPink ? '#E11D48' : '#854D0E';
        const furInner = isPink ? '#FCE7F3' : '#FDE68A';
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Ears */}
            <circle cx="23" cy="22" r="9" fill={furMain} stroke={furDark} strokeWidth="1.2" />
            <circle cx="23" cy="22" r="5" fill={furInner} />
            <circle cx="57" cy="22" r="9" fill={furMain} stroke={furDark} strokeWidth="1.2" />
            <circle cx="57" cy="22" r="5" fill={furInner} />
            {/* Body */}
            <ellipse cx="40" cy="56" rx="18" ry="15" fill={furMain} stroke={furDark} strokeWidth="1.2" />
            <ellipse cx="40" cy="57" rx="11" ry="10" fill={furInner} opacity="0.9" />
            {/* Head */}
            <circle cx="40" cy="34" r="19" fill={furMain} stroke={furDark} strokeWidth="1.2" />
            {/* Muzzle */}
            <ellipse cx="40" cy="39" rx="8.5" ry="6.5" fill={furInner} />
            <ellipse cx="40" cy="36.5" rx="3.2" ry="2.2" fill="#1F2937" />
            <path d="M40 38.7v2.2M37.5 41.5c1.5 1.3 3.5 1.3 5 0" stroke="#1F2937" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            {/* Eyes + Blush */}
            <circle cx="32" cy="31" r="2.6" fill="#111827" />
            <circle cx="31.2" cy="30.2" r="0.9" fill="#FFFFFF" />
            <circle cx="48" cy="31" r="2.6" fill="#111827" />
            <circle cx="47.2" cy="30.2" r="0.9" fill="#FFFFFF" />
            <ellipse cx="27" cy="36" rx="3.2" ry="1.8" fill="#F43F5E" opacity="0.45" />
            <ellipse cx="53" cy="36" rx="3.2" ry="1.8" fill="#F43F5E" opacity="0.45" />
            {/* Paws & Held Heart */}
            <circle cx="25" cy="54" r="6" fill={furMain} stroke={furDark} strokeWidth="1" />
            <circle cx="55" cy="54" r="6" fill={furMain} stroke={furDark} strokeWidth="1" />
            <path
              d="M40 63c-.6 0-9-5.5-9-11.5 0-3 2.3-5.2 5-5.2 1.7 0 3.2.9 4 2.2.8-1.3 2.3-2.2 4-2.2 2.7 0 5 2.2 5 5.2 0 6-8.4 11.5-9 11.5z"
              fill={isPink ? '#EC4899' : '#EF4444'}
              stroke="#FFF1F2"
              strokeWidth="1.2"
              style={animate ? { animation: 'heart-bounce 1.6s ease-in-out infinite', transformOrigin: '40px 55px' } : undefined}
            />
          </svg>
        );
      }

      case 'kue_ultah':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Plate */}
            <ellipse cx="40" cy="68" rx="28" ry="5" fill="#E2E8F0" />
            {/* Bottom Tier */}
            <rect x="17" y="46" width="46" height="20" rx="5" fill="#F472B6" stroke="#FCE7F3" strokeWidth="1.2" />
            <path d="M17 50c4 4 8 4 11 0s8 4 12 0 8 4 12 0 7 4 11 0v-4H17v4z" fill="#FFFBEB" />
            {/* Top Tier */}
            <rect x="24" y="30" width="32" height="16" rx="4" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.2" />
            <path d="M24 34c4 3 7 3 11 0s7 3 10 0 7 3 11 0v-4H24v4z" fill="#FFFFFF" />
            {/* Strawberries */}
            <circle cx="30" cy="29" r="3" fill="#EF4444" />
            <circle cx="50" cy="29" r="3" fill="#EF4444" />
            {/* Candle */}
            <rect x="38" y="17" width="4" height="13" rx="1.5" fill="#38BDF8" />
            {/* Animated Flame */}
            <path
              d="M40 6c2.5 3.2 3.8 5.4 3.8 7.6a3.8 3.8 0 1 1-7.6 0c0-2.2 1.3-4.4 3.8-7.6z"
              fill="#F59E0B"
              style={animate ? { animation: 'flicker 0.9s ease-in-out infinite', transformOrigin: '40px 15px' } : undefined}
            />
            <circle cx="40" cy="13.2" r="1.7" fill="#FEF08A" />
            {/* Confetti */}
            <circle cx="16" cy="22" r="2" fill="#38BDF8" />
            <circle cx="64" cy="20" r="2" fill="#FACC15" />
            <circle cx="66" cy="36" r="1.8" fill="#4ADE80" />
          </svg>
        );

      case 'gelang_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Pearl & Rose-gold Ring */}
            <ellipse cx="40" cy="36" rx="23" ry="17" fill="none" stroke="#F9A8D4" strokeWidth="4.5" />
            {[0, 30, 60, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const cx = 40 + Math.cos(rad) * 23;
              const cy = 36 + Math.sin(rad) * 17;
              return <circle key={deg} cx={cx} cy={cy} r="3.8" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1.2" />;
            })}
            {/* Dangling Heart Charm */}
            <g className={animate ? 'nz-gift-charm' : ''} style={{ transformOrigin: '40px 52px' }}>
              <circle cx="40" cy="53" r="2.5" fill="#FDE68A" />
              <path
                d="M40 72c-.8 0-11-6.5-11-13 0-3.5 2.8-6 6-6 2 0 3.8 1 5 2.6 1.2-1.6 3-2.6 5-2.6 3.2 0 6 2.5 6 6 0 6.5-10.2 13-11 13z"
                fill="#EC4899"
                stroke="#FDE68A"
                strokeWidth="1.6"
              />
              <circle cx="36" cy="59" r="1.5" fill="#FFFFFF" opacity="0.7" />
            </g>
          </svg>
        );

      case 'gelang_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Obsidian & Blue Metallic Bracelet */}
            <ellipse cx="40" cy="36" rx="23" ry="17" fill="none" stroke="#1E293B" strokeWidth="7" />
            <ellipse cx="40" cy="36" rx="23" ry="17" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="7 5" />
            {/* Metallic Clasp */}
            <rect x="33" y="16" width="14" height="6" rx="2.5" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1" />
            {/* Dangling Crown/Shield Charm */}
            <g className={animate ? 'nz-gift-charm' : ''} style={{ transformOrigin: '40px 52px' }}>
              <circle cx="40" cy="53" r="2.5" fill="#38BDF8" />
              <path
                d="M31 57h18l-2 11-7 5-7-5-2-11z"
                fill="#0F172A"
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
              <path d="M35 63l3-4 2 2 2-2 3 4z" fill="#60A5FA" />
            </g>
          </svg>
        );

      case 'cincin_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`ccw-glow-${uid}`} cx="50%" cy="46%" r="50%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.46" />
                <stop offset="60%" stopColor="#FBCFE8" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`ccw-band-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="40%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient id={`ccw-gem-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDF2F8" />
                <stop offset="45%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
            </defs>
            {/* Soft Cute Pink Aura */}
            <circle cx="40" cy="42" r="33" fill={`url(#ccw-glow-${uid})`} />
            {/* Rose-Pink Ring Band */}
            <circle cx="40" cy="50" r="18.5" fill="none" stroke="#BE185D" strokeWidth="7.2" opacity="0.32" />
            <circle cx="40" cy="50" r="18.5" fill="none" stroke={`url(#ccw-band-${uid})`} strokeWidth="5.8" />
            <circle cx="40" cy="50" r="18.5" fill="none" stroke="#FFF1F2" strokeWidth="1.6" />
            {/* Tiny Pearl Studs on Band */}
            <circle cx="24" cy="44" r="2.1" fill="#FFF1F2" stroke="#F472B6" strokeWidth="0.9" />
            <circle cx="56" cy="44" r="2.1" fill="#FFF1F2" stroke="#F472B6" strokeWidth="0.9" />
            <circle cx="23.5" cy="54" r="1.8" fill="#FDE68A" />
            <circle cx="56.5" cy="54" r="1.8" fill="#FDE68A" />
            {/* Cute Ribbon Bow on Lower Band */}
            <path d="M35 66.5c-3.2-2.2-5.5.8-3 3 2 .8 4-.4 5-1.4z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.8" />
            <path d="M45 66.5c3.2-2.2 5.5.8 3 3-2 .8-4-.4-5-1.4z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.8" />
            <circle cx="40" cy="67.5" r="2" fill="#FDE047" stroke="#FFF1F2" strokeWidth="0.8" />
            {/* Mini Crown Prongs Holding Gem */}
            <path d="M31 32l3-5 6 3 6-3 3 5z" fill="#FDE68A" stroke="#F59E0B" strokeWidth="0.9" strokeLinejoin="round" />
            {/* Heart-Cut Pink Gem */}
            <path
              d="M40 37.5c-.8 0-12.5-7.4-12.5-15 0-4 3.1-7 6.8-7 2.3 0 4.4 1.2 5.7 3 1.3-1.8 3.4-3 5.7-3 3.7 0 6.8 3 6.8 7 0 7.6-11.7 15-12.5 15z"
              fill={`url(#ccw-gem-${uid})`}
              stroke="#FFF1F2"
              strokeWidth="1.5"
              style={animate ? { animation: 'heart-bounce 1.6s ease-in-out infinite', transformOrigin: '40px 26px' } : undefined}
            />
            {/* Gem Facet Shine */}
            <path d="M34 21.5c1.5-1.5 3.4-1.5 4.6-.4" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
            <circle cx="35" cy="24.5" r="1.4" fill="#FFFFFF" opacity="0.75" />
            {/* Twinkling Cute Sparkles */}
            <path
              d="M16 20l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#FBCFE8"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <path
              d="M64 19l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.4s infinite' } : undefined}
            />
          </svg>
        );

      case 'cincin_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`ccv-glow-${uid}`} cx="50%" cy="46%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.46" />
                <stop offset="60%" stopColor="#1D4ED8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`ccv-band-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="45%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`ccv-gem-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="45%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
            </defs>
            {/* Electric Blue Aura */}
            <circle cx="40" cy="43" r="33" fill={`url(#ccv-glow-${uid})`} />
            {/* Bold Titanium Ring Band */}
            <circle cx="40" cy="50" r="19" fill="none" stroke="#020617" strokeWidth="8.5" />
            <circle cx="40" cy="50" r="19" fill="none" stroke={`url(#ccv-band-${uid})`} strokeWidth="6.8" />
            {/* Neon Cyan Armor Inlay Groove */}
            <circle cx="40" cy="50" r="19" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="10 4" />
            {/* Metallic Side Bevels */}
            <path d="M21 48l3-5h5v6h-7z" fill="#64748B" stroke="#94A3B8" strokeWidth="0.7" />
            <path d="M59 48l-3-5h-5v6h7z" fill="#64748B" stroke="#94A3B8" strokeWidth="0.7" />
            {/* Silver Claw Prongs */}
            <polygon points="27,31 32,27 33,35 28,36" fill="#CBD5E1" />
            <polygon points="53,31 48,27 47,35 52,36" fill="#CBD5E1" />
            {/* Angular Emerald-Cut Sapphire Crest */}
            <polygon
              points="33,13 47,13 53,20 49,33 40,38 31,33 27,20"
              fill={`url(#ccv-gem-${uid})`}
              stroke="#E0F2FE"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Inner Geometric Facets */}
            <polygon points="35,17 45,17 48,21 45,29 40,32 35,29 32,21" fill="#7DD3FC" opacity="0.42" />
            <path d="M27 20h26M33 13l2 4M47 13l-2 4M40 32v6" stroke="#FFFFFF" strokeWidth="1" opacity="0.75" />
            {/* Electric Spark Glints */}
            <path
              d="M17 17l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z"
              fill="#7DD3FC"
              style={animate ? { animation: 'twinkle 1.35s ease-in-out infinite' } : undefined}
            />
            <path
              d="M63 18l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
              fill="#60A5FA"
              style={animate ? { animation: 'twinkle 1.65s ease-in-out 0.35s infinite' } : undefined}
            />
            <circle
              cx="40"
              cy="69"
              r="2.1"
              fill="#38BDF8"
              style={animate ? { animation: 'twinkle 1.8s ease-in-out 0.5s infinite' } : undefined}
            />
          </svg>
        );

      case 'medali':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-charm' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`md-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            {/* Ribbon */}
            <path d="M24 10h12l6 24H32z" fill="#EF4444" />
            <path d="M56 10H44l-6 24h10z" fill="#2563EB" />
            {/* Medal */}
            <circle cx="40" cy="50" r="20" fill={`url(#md-${uid})`} stroke="#FEF9C3" strokeWidth="2" />
            <circle cx="40" cy="50" r="15" fill="none" stroke="#D97706" strokeWidth="1.5" />
            {/* Star */}
            <path
              d="M40 38l3.3 6.8 7.5 1.1-5.4 5.3 1.3 7.4L40 55l-6.7 3.6 1.3-7.4-5.4-5.3 7.5-1.1z"
              fill="#FFFBEB"
            />
            <path
              d="M61 31l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'cincin':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`dm-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ECFEFF" />
                <stop offset="50%" stopColor="#67E8F9" />
                <stop offset="100%" stopColor="#818CF8" />
              </linearGradient>
            </defs>
            {/* Ring Band */}
            <circle cx="40" cy="49" r="19" fill="none" stroke="#CBD5E1" strokeWidth="6" />
            <circle cx="40" cy="49" r="19" fill="none" stroke="#F8FAFC" strokeWidth="2" />
            {/* Diamond */}
            <polygon
              points="40,12 53,23 40,36 27,23"
              fill={`url(#dm-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <path d="M27 23h26M34 17l6 19 6-19" stroke="#FFFFFF" strokeWidth="1.1" fill="none" opacity="0.8" />
            {/* Sparkles */}
            <path
              d="M19 15l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z"
              fill="#A5F3FC"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <path
              d="M61 15l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.4s infinite' } : undefined}
            />
          </svg>
        );

      case 'kotak_cincin':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`rbx-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="50%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
              <linearGradient id={`rbl-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="100%" stopColor="#FECDD3" />
              </linearGradient>
              <linearGradient id={`rdm-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ECFEFF" />
                <stop offset="45%" stopColor="#67E8F9" />
                <stop offset="100%" stopColor="#818CF8" />
              </linearGradient>
            </defs>
            {/* Open Hinged Velvet Lid */}
            <path
              d="M17 34c0-11 8-20 23-20s23 9 23 20v6H17v-6z"
              fill={`url(#rbx-${uid})`}
              stroke="#FDA4AF"
              strokeWidth="1.4"
            />
            {/* Soft Satin Lid Interior */}
            <path
              d="M21 34c0-8.5 6.5-15.5 19-15.5s19 7 19 15.5v4H21v-4z"
              fill={`url(#rbl-${uid})`}
            />
            {/* Velvet Base Box */}
            <rect
              x="13"
              y="38"
              width="54"
              height="27"
              rx="8"
              fill={`url(#rbx-${uid})`}
              stroke="#FECDD3"
              strokeWidth="1.4"
            />
            {/* Inner Cushion Bed */}
            <rect x="18" y="38" width="44" height="10" rx="4.5" fill="#9F1239" stroke="#FB7185" strokeWidth="0.9" />
            <path d="M25 43h30" stroke="#4C0519" strokeWidth="2.4" strokeLinecap="round" />
            {/* Gold Clasp & Trim */}
            <rect x="13" y="48" width="54" height="2" fill="#FACC15" opacity="0.7" />
            <circle cx="40" cy="49" r="3.4" fill="#FDE047" stroke="#FFFBEB" strokeWidth="1" />
            {/* Platinum Ring Rising from Slot */}
            <path
              d="M29 44c0-7.5 4.9-13 11-13s11 5.5 11 13"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M30.5 43c0-6.2 4.3-11 9.5-11s9.5 4.8 9.5 11"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Solitaire Diamond */}
            <polygon
              points="40,18 49,25 40,34 31,25"
              fill={`url(#rdm-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.3"
            />
            <path d="M31 25h18M36 21l4 13 4-13" stroke="#FFFFFF" strokeWidth="0.95" fill="none" opacity="0.85" />
            {/* Sparkles & Mini Heart */}
            <path
              d="M17 17l1.5 3.6 3.6 1.5-3.6 1.5-1.5 3.6-1.5-3.6-3.6-1.5 3.6-1.5z"
              fill="#A5F3FC"
              style={animate ? { animation: 'twinkle 1.35s ease-in-out infinite' } : undefined}
            />
            <path
              d="M63 18l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.65s ease-in-out 0.35s infinite' } : undefined}
            />
            <path
              d="M62 61c-.4 0-4.5-2.8-4.5-5.8 0-1.6 1.2-2.8 2.6-2.8.9 0 1.6.4 1.9 1.1.3-.7 1-1.1 1.9-1.1 1.4 0 2.6 1.2 2.6 2.8 0 3-4.1 5.8-4.5 5.8z"
              fill="#FDA4AF"
              style={animate ? { animation: 'heart-bounce 1.6s ease-in-out infinite', transformOrigin: '62px 57px' } : undefined}
            />
          </svg>
        );

      case 'mahkota':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`cr-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
            </defs>
            <path
              d="M14 55L10 26l17 12 13-18 13 18 17-12-4 29H14z"
              fill={`url(#cr-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="14" y="55" width="52" height="9" rx="3.5" fill="#D97706" stroke="#FEF08A" strokeWidth="1.3" />
            {/* Crown Gems */}
            <circle cx="10" cy="24" r="3" fill="#FEF08A" />
            <circle cx="40" cy="18" r="3.8" fill="#FEF08A" />
            <circle cx="70" cy="24" r="3" fill="#FEF08A" />
            <circle cx="40" cy="45" r="4.2" fill="#EF4444" stroke="#FFF1F2" strokeWidth="1.2" />
            <circle cx="25" cy="47" r="3" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
            <circle cx="55" cy="47" r="3" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
          </svg>
        );

      case 'tongkat_sihir':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`wd-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#1E1B4B" />
                <stop offset="60%" stopColor="#312E81" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
              <radialGradient id={`ws-${uid}`} cx="40%" cy="35%" r="70%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="50%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#F59E0B" />
              </radialGradient>
              <linearGradient id={`wt-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="50%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            {/* Magic Stardust Ribbon Swirl */}
            <path
              d="M52 24c10-6 18 4 12 13-5 8-18 6-22 14-3 6 4 12 11 10"
              fill="none"
              stroke={`url(#wt-${uid})`}
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.88"
            />
            {/* Wand Shaft */}
            <g transform="rotate(-42 40 42)">
              <rect
                x="11"
                y="38.5"
                width="44"
                height="6.4"
                rx="3.2"
                fill={`url(#wd-${uid})`}
                stroke="#C7D2FE"
                strokeWidth="1"
              />
              {/* Classic White Tip & Gold Collar */}
              <rect x="11" y="38.5" width="9" height="6.4" rx="2.5" fill="#F8FAFC" />
              <rect x="48" y="38" width="5" height="7.4" rx="1.5" fill="#FACC15" />
            </g>
            {/* Glowing 5-Point Star Tip */}
            <circle cx="53" cy="25" r="13" fill="#FDE047" opacity="0.24" />
            <path
              d="M53 10l4 8.5 9.2 1.2-6.7 6.4 1.7 9.1L53 30.8l-8.2 4.4 1.7-9.1-6.7-6.4 9.2-1.2z"
              fill={`url(#ws-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="50.5" cy="21.5" r="2.2" fill="#FFFFFF" opacity="0.75" />
            {/* Twinkling 4-point Stardust */}
            <path
              d="M27 17l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <path
              d="M65 44l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
              fill="#A5F3FC"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.45s infinite' } : undefined}
            />
            <circle
              cx="38"
              cy="61"
              r="2.3"
              fill="#F9A8D4"
              style={animate ? { animation: 'twinkle 1.9s ease-in-out 0.8s infinite' } : undefined}
            />
            <circle
              cx="19"
              cy="34"
              r="1.9"
              fill="#C4B5FD"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.3s infinite' } : undefined}
            />
          </svg>
        );

      case 'kemerdekaan':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`id-pole-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            {/* Festive Bunting Rope Top Right */}
            <path d="M14 14Q46 21 71 13" fill="none" stroke="#FEF08A" strokeWidth="1.4" />
            <polygon points="36,16 42,16 39,23" fill="#EF4444" />
            <polygon points="44,16 50,16 47,23" fill="#F8FAFC" />
            <polygon points="52,16 58,15 55,22" fill="#EF4444" />
            <polygon points="60,15 66,14 63,21" fill="#F8FAFC" />

            {/* Flagpole & Waving Merah Putih Flag (Left) */}
            <rect x="11" y="12" width="3.5" height="56" rx="1.75" fill={`url(#id-pole-${uid})`} />
            <circle cx="12.75" cy="11" r="3" fill="#FACC15" stroke="#FFFBEB" strokeWidth="0.9" />
            <rect x="7" y="65" width="12" height="4.5" rx="2" fill="#B45309" />
            <path
              d="M14.5 14c7.5-3 15 3 22.5 0 4-1.6 7-1 9.5.8v9.5c-2.5-1.8-5.5-2.4-9.5-.8-7.5 3-15-3-22.5 0z"
              fill="#EF4444"
              stroke="#FCA5A5"
              strokeWidth="0.8"
            />
            <path
              d="M14.5 23.5c7.5-3 15 3 22.5 0 4-1.6 7-1 9.5.8v9.5c-2.5-1.8-5.5-2.4-9.5-.8-7.5 3-15-3-22.5 0z"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="0.8"
            />

            {/* Lomba Makan Kerupuk (Top-Right Hanging Kerupuk) */}
            <line x1="60" y1="15" x2="60" y2="27" stroke="#EF4444" strokeWidth="1.4" />
            <path
              d="M54 31c0-3.8 2.8-6 6-6s6 2.2 6 6c0 2.2-1.2 3.8-1.8 4.8 1 1.4.4 4.2-2 4.6-1.4.2-2.2-.3-2.2-.3s-.8.5-2.2.3c-2.4-.4-3-3.2-2-4.6-.6-1-1.8-2.6-1.8-4.8z"
              fill="#FEF3C7"
              stroke="#F59E0B"
              strokeWidth="1.3"
            />
            <circle cx="58" cy="31" r="1.3" fill="#FDE68A" />
            <circle cx="62" cy="33" r="1.2" fill="#FDE68A" />

            {/* Lomba Balap Karung (Cute Contestant Hopping in Burlap Sack) */}
            {/* Cheering Arms */}
            <path d="M35 47l-6-6M53 47l6-6" stroke="#FDBA74" strokeWidth="3.6" strokeLinecap="round" />
            {/* Head + Merah Putih Headband */}
            <circle cx="44" cy="40" r="7.5" fill="#FDBA74" stroke="#9A3412" strokeWidth="1" />
            <rect x="36.5" y="34.5" width="15" height="3" rx="1.2" fill="#EF4444" />
            <rect x="36.5" y="37" width="15" height="2" rx="0.8" fill="#FFFFFF" />
            <circle cx="41.5" cy="41.5" r="1.1" fill="#1E293B" />
            <circle cx="46.5" cy="41.5" r="1.1" fill="#1E293B" />
            <path d="M41.5 44.2c1.4 1.4 3.6 1.4 5 0" fill="none" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
            {/* Burlap Sack (Karung Goni) */}
            <path
              d="M34 49h20l3 16c.5 2.5-1.5 5-4.5 5h-17c-3 0-5-2.5-4.5-5l3-16z"
              fill="#D97706"
              stroke="#FEF3C7"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M33 50c4 2 18 2 22 0" fill="none" stroke="#92400E" strokeWidth="2" />
            <path d="M38 56l12 8M50 56l-12 8" stroke="#92400E" strokeWidth="1.1" opacity="0.55" />

            {/* Mini Trophy / Winner Sparkles */}
            <path
              d="M66 52l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z"
              fill="#FACC15"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <circle
              cx="24"
              cy="55"
              r="2.2"
              fill="#EF4444"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined}
            />
          </svg>
        );

      case 'lebaran':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-charm' : ''}`}
            aria-hidden="true"
          >
            {/* Glowing Crescent Moon Top Right */}
            <path
              d="M58 12a10 10 0 1 0 11 14.5A8 8 0 0 1 58 12z"
              fill="#FACC15"
              stroke="#FEF08A"
              strokeWidth="1"
            />
            {/* Hanging Palm Ribbon */}
            <path d="M36 9c-2 6-1 11 0 15M44 9c2 6 1 11 0 15" stroke="#84CC16" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Diamond Woven Ketupat */}
            <polygon
              points="40,21 61,42 40,63 19,42"
              fill="#22C55E"
              stroke="#FEF08A"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Weave Pattern */}
            <polygon points="40,28 54,42 40,56 26,42" fill="#4ADE80" opacity="0.65" />
            <path
              d="M30 32l20 20M50 32L30 52M24 37l19 19M56 37L37 56"
              stroke="#14532D"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Bottom Tassel Ribbons */}
            <path d="M37 62l-5 10M43 62l5 10" stroke="#84CC16" strokeWidth="2.8" strokeLinecap="round" />
            <path
              d="M17 22l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'natal':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Trunk & Base */}
            <rect x="35" y="57" width="10" height="11" rx="2" fill="#92400E" />
            {/* Tree Layers */}
            <polygon points="40,33 65,59 15,59" fill="#15803D" stroke="#4ADE80" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points="40,22 60,44 20,44" fill="#16A34A" stroke="#86EFAC" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points="40,14 53,30 27,30" fill="#22C55E" stroke="#BBF7D0" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Garland */}
            <path d="M29 30c6 4 16 4 22 0M23 44c9 5 25 5 34 0" fill="none" stroke="#FEF08A" strokeWidth="1.7" strokeLinecap="round" />
            {/* Topper Star */}
            <path
              d="M40 5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L40 16.8l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z"
              fill="#FACC15"
              stroke="#FFFBEB"
              strokeWidth="1"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite', transformOrigin: '40px 13px' } : undefined}
            />
            {/* Ornaments */}
            <circle cx="34" cy="36" r="2.6" fill="#EF4444" />
            <circle cx="46" cy="38" r="2.6" fill="#38BDF8" />
            <circle cx="30" cy="51" r="2.8" fill="#FACC15" />
            <circle cx="41" cy="49" r="2.8" fill="#EC4899" />
            <circle cx="51" cy="52" r="2.8" fill="#EF4444" />
            {/* Mini Gift Under Tree */}
            <rect x="49" y="59" width="14" height="10" rx="2" fill="#EF4444" stroke="#FEF08A" strokeWidth="1" />
            <path d="M56 59v10M49 64h14" stroke="#FACC15" strokeWidth="1.6" />
          </svg>
        );

      case 'valentine':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`vbq-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="100%" stopColor="#F9A8D4" />
              </linearGradient>
              <linearGradient id={`vbx-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
            </defs>

            {/* Left/Back: Buket Bunga Cantik */}
            {/* Green Leaves */}
            <path d="M16 32c-5-4-7-10-4-14 4 1 7 6 7 12z" fill="#22C55E" />
            <path d="M36 30c5-5 6-11 3-15-4 1-7 6-6 13z" fill="#4ADE80" />
            {/* Bouquet Wrap Flare */}
            <path d="M11 32c5-4 25-4 30 0l-9 29H19z" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1" />
            <path d="M13 35l13 27 11-27c-6 3-18 3-24 0z" fill={`url(#vbq-${uid})`} stroke="#FECDD3" strokeWidth="1" />
            {/* Roses / Tulips Inside Bouquet */}
            <circle cx="19" cy="26" r="5.8" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1" />
            <path d="M17 25c1.2-1.5 3.2-1.5 4.2 0" fill="none" stroke="#FFF1F2" strokeWidth="1.1" strokeLinecap="round" />
            <circle cx="32" cy="25" r="5.8" fill="#EC4899" stroke="#FCE7F3" strokeWidth="1" />
            <path d="M30 24c1.2-1.5 3.2-1.5 4.2 0" fill="none" stroke="#FFF1F2" strokeWidth="1.1" strokeLinecap="round" />
            <circle cx="25.5" cy="19" r="6.6" fill="#E11D48" stroke="#FFF1F2" strokeWidth="1.1" />
            <path d="M23 18.5c1.5-1.8 3.8-1.8 5 0" fill="none" stroke="#FFE4E6" strokeWidth="1.2" strokeLinecap="round" />
            {/* Bouquet Bow */}
            <path d="M26 48l-6-4v8zM26 48l6-4v8z" fill="#E11D48" stroke="#FFF1F2" strokeWidth="0.9" />
            <circle cx="26" cy="48" r="2.3" fill="#FACC15" />

            {/* Right/Front: Box Coklat Valentine */}
            <rect
              x="35"
              y="39"
              width="34"
              height="27"
              rx="6"
              fill={`url(#vbx-${uid})`}
              stroke="#FFF1F2"
              strokeWidth="1.3"
            />
            {/* Cocoa Tray */}
            <rect x="38.5" y="42.5" width="27" height="20" rx="4" fill="#451A03" stroke="#92400E" strokeWidth="1" />
            {/* 4 Cute Chocolates Inside */}
            {/* Top-left heart choco */}
            <path
              d="M45.5 51.5c-.3 0-4-2.4-4-5 0-1.4 1.1-2.4 2.4-2.4.8 0 1.4.4 1.6 1 .2-.6.8-1 1.6-1 1.3 0 2.4 1 2.4 2.4 0 2.6-3.7 5-4 5z"
              fill="#F472B6"
              stroke="#FDF2F8"
              strokeWidth="0.8"
            />
            {/* Top-right square milk choco */}
            <rect x="53" y="44.5" width="9.5" height="7" rx="1.8" fill="#B45309" stroke="#FDE68A" strokeWidth="0.7" />
            <path d="M54.5 47.5l6.5 1.5" stroke="#FEF3C7" strokeWidth="1" strokeLinecap="round" />
            {/* Bottom-left dark choco square */}
            <rect x="41" y="53.5" width="9.5" height="7" rx="1.8" fill="#78350F" stroke="#D97706" strokeWidth="0.7" />
            <path d="M43 56h5.5" stroke="#F472B6" strokeWidth="1" strokeLinecap="round" />
            {/* Bottom-right caramel heart choco */}
            <path
              d="M58 61c-.3 0-4-2.4-4-5 0-1.4 1.1-2.4 2.4-2.4.8 0 1.4.4 1.6 1 .2-.6.8-1 1.6-1 1.3 0 2.4 1 2.4 2.4 0 2.6-3.7 5-4 5z"
              fill="#D97706"
              stroke="#FEF08A"
              strokeWidth="0.8"
            />

            {/* Floating Love Hearts & Sparkles */}
            <path
              d="M52 24c-.4 0-5-3-5-6.2 0-1.8 1.4-3.1 3-3.1 1 0 1.7.5 2 1.2.3-.7 1-1.2 2-1.2 1.6 0 3 1.3 3 3.1 0 3.2-4.6 6.2-5 6.2z"
              fill="#F43F5E"
              stroke="#FFF1F2"
              strokeWidth="0.9"
              style={animate ? { animation: 'heart-bounce 1.5s ease-in-out infinite', transformOrigin: '52px 19px' } : undefined}
            />
            <path
              d="M65 29l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.45s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'tahun_baru':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Bursting Fireworks Rays */}
            <g strokeLinecap="round">
              <path d="M42 32V12M42 32l14-14M42 32h20M42 32l14 14M42 32l-14-14M42 32H22" stroke="#FACC15" strokeWidth="2.6" />
              <path d="M42 32l8-18M42 32l19-7M42 32l-8-18M42 32l-19-7" stroke="#38BDF8" strokeWidth="2.2" />
            </g>
            {/* Burst Dots */}
            <circle cx="42" cy="11" r="2.6" fill="#FEF08A" />
            <circle cx="57" cy="17" r="2.6" fill="#F472B6" />
            <circle cx="63" cy="32" r="2.6" fill="#38BDF8" />
            <circle cx="27" cy="17" r="2.6" fill="#4ADE80" />
            <circle cx="21" cy="32" r="2.6" fill="#FACC15" />
            {/* Party Popper Cone */}
            <polygon points="15,66 26,42 39,55" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M21 53l10 10M24 47l10 10" stroke="#EF4444" strokeWidth="2.4" />
            {/* Twinkling Stars */}
            <path
              d="M61 52l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined}
            />
            <circle cx="42" cy="32" r="4" fill="#FFFBEB" />
          </svg>
        );

      case 'girlfriend_day':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Soft Pink Glow Ring */}
            <circle cx="40" cy="43" r="24" fill="#EC4899" opacity="0.18" />
            {/* Mini Tiara Crown on Heart */}
            <path
              d="M27 25l-3-10 9 5 7-8 7 8 9-5-3 10z"
              fill="#FDE047"
              stroke="#FFFBEB"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle cx="40" cy="21" r="2.2" fill="#EC4899" />
            {/* Main Plush Pink Heart */}
            <path
              d="M40 67c-1.2 0-23-13.5-23-28 0-8 6-14 13-14 4.2 0 8 2.1 10 5.5C42 27.1 45.8 25 50 25c7 0 13 6 13 14 0 14.5-21.8 28-23 28z"
              fill="#F472B6"
              stroke="#FFF1F2"
              strokeWidth="1.6"
              style={animate ? { animation: 'heart-bounce 1.5s ease-in-out infinite', transformOrigin: '40px 44px' } : undefined}
            />
            {/* Satin Bow on Heart */}
            <path d="M40 53l-9-5v10zM40 53l9-5v10z" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1" />
            <circle cx="40" cy="53" r="3" fill="#EC4899" stroke="#FFFBEB" strokeWidth="1" />
            <path
              d="M64 20l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#FBCFE8"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'boyfriend_day':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            {/* Cyan Glow Aura */}
            <circle cx="40" cy="43" r="24" fill="#38BDF8" opacity="0.16" />
            {/* Watch / Luxury Emblem Strap */}
            <rect x="31" y="10" width="18" height="60" rx="5" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.4" />
            {/* Sleek Dial Circle */}
            <circle cx="40" cy="40" r="18" fill="#0F172A" stroke="#60A5FA" strokeWidth="2.4" />
            <circle cx="40" cy="40" r="13.5" fill="none" stroke="#818CF8" strokeWidth="1" />
            {/* Watch Hands + Crown Accent */}
            <path d="M40 40V30M40 40l7 4" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="40" cy="40" r="2.2" fill="#38BDF8" />
            {/* Blue Heart Badge */}
            <path
              d="M57 59c-.4 0-6-3.8-6-7.6 0-2.1 1.6-3.6 3.5-3.6 1.1 0 2 .6 2.5 1.4.5-.8 1.4-1.4 2.5-1.4 1.9 0 3.5 1.5 3.5 3.6 0 3.8-5.6 7.6-6 7.6z"
              fill="#38BDF8"
              stroke="#E0F2FE"
              strokeWidth="1.2"
            />
            <path
              d="M17 20l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z"
              fill="#67E8F9"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'spiderman':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`spm-bg-${uid}`} cx="50%" cy="48%" r="52%">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#2563EB" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`spm-${uid}`} cx="38%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#FF6B6B" />
                <stop offset="42%" stopColor="#DC2626" />
                <stop offset="82%" stopColor="#991B1B" />
                <stop offset="100%" stopColor="#450A0A" />
              </radialGradient>
              <linearGradient id={`spm-eye-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="75%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#BAE6FD" />
              </linearGradient>
              <radialGradient id={`spm-spd-${uid}`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="60%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
            </defs>

            {/* Cosmic Blue & Red Aura */}
            <circle cx="40" cy="41" r="34" fill={`url(#spm-bg-${uid})`} />

            {/* Background Radial Spider-Web */}
            <g stroke="#E2E8F0" strokeWidth="0.85" fill="none" opacity="0.34">
              <path d="M40 7v68M9 41h62M15 16l50 50M65 16L15 66" />
              <polygon points="40,12 60,21 69,41 60,61 40,70 20,61 11,41 20,21" />
              <polygon points="40,21 53,27 59,41 53,55 40,61 27,55 21,41 27,27" />
            </g>

            {/* Shooting Web Strands (Animated) */}
            <g
              stroke="#F8FAFC"
              strokeWidth="1.45"
              strokeLinecap="round"
              fill="none"
              className={animate ? 'nz-spider-webshoot' : ''}
            >
              <path d="M22 28L5 15" />
              <path d="M20 35L4 31" />
              <path d="M56 26L74 14" />
            </g>

            {/* Spider-Sense Electric Tingling Arcs */}
            <g
              className={animate ? 'nz-spider-sense' : ''}
              style={{ transformOrigin: '40px 38px' }}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 20l4-4-2 5 4-2" stroke="#38BDF8" strokeWidth="1.6" />
              <path d="M9 28l4-2-1 4 4-1" stroke="#FACC15" strokeWidth="1.4" />
              <path d="M68 23l-4-4 2 5-4-2" stroke="#38BDF8" strokeWidth="1.6" />
            </g>

            {/* Blue Lower Rim Glow */}
            <path
              d="M20 44c2 12 10 21 20 24 10-3 18-12 20-24"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* Spider-Man Mask Head */}
            <path
              d="M40 13c12.5 0 20.5 9 20.5 22.5 0 14.5-9.2 27.2-20.5 30.2-11.3-3-20.5-15.7-20.5-30.2C19.5 22 27.5 13 40 13z"
              fill={`url(#spm-${uid})`}
              stroke="#FCA5A5"
              strokeWidth="1.25"
            />

            {/* Forehead Specular Highlight */}
            <ellipse
              cx="35"
              cy="20"
              rx="7.5"
              ry="3.2"
              transform="rotate(-14 35 20)"
              fill="#FFFFFF"
              opacity="0.24"
            />

            {/* Detailed Curved Web Lines on Mask */}
            <g stroke="#290505" strokeWidth="1.1" fill="none" opacity="0.82">
              {/* Radial spokes from nose bridge */}
              <path d="M40 13v52.5" />
              <path d="M40 38L27 16.5M40 38L53 16.5" />
              <path d="M40 38L20 27M40 38L60 27" />
              <path d="M40 39L20 42M40 39L60 42" />
              <path d="M40 40L24 55M40 40L56 55" />
              <path d="M40 41L31 63M40 41L49 63" />
              {/* Concentric curved web rings */}
              <path d="M31 28q9-4 18 0" />
              <path d="M24 23q16-6.5 32 0" />
              <path d="M26 48q14 5.5 28 0" />
              <path d="M30 56q10 4.5 20 0" />
            </g>

            {/* Iconic Sharp Spider-Man Lenses */}
            {/* Left Lens */}
            <path
              d="M21.5 31.5c3.5-2.5 10.2.5 14.5 6.8-3.8 4.2-10.8 3.6-14.5-6.8z"
              fill="#09090B"
            />
            <path
              d="M23.5 32.5c2.8-1.4 8 1 11.2 5.4-3 2.8-8.2 2.4-11.2-5.4z"
              fill={`url(#spm-eye-${uid})`}
            />
            <path d="M25.5 33.2c2-.4 4.5.8 6.2 2.7" stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" fill="none" />

            {/* Right Lens */}
            <path
              d="M58.5 31.5c-3.5-2.5-10.2.5-14.5 6.8 3.8 4.2 10.8 3.6 14.5-6.8z"
              fill="#09090B"
            />
            <path
              d="M56.5 32.5c-2.8-1.4-8 1-11.2 5.4 3 2.8 8.2 2.4 11.2-5.4z"
              fill={`url(#spm-eye-${uid})`}
            />
            <path d="M54.5 33.2c-2-.4-4.5.8-6.2 2.7" stroke="#FFFFFF" strokeWidth="0.9" strokeLinecap="round" fill="none" />

            {/* Mini Chest Spider Medallion at Chin/Collar */}
            <g transform="translate(40, 68)">
              <circle cx="0" cy="0" r="6.2" fill="#0F172A" stroke="#EF4444" strokeWidth="1.2" />
              <ellipse cx="0" cy="0.5" rx="1.6" ry="2.2" fill="#EF4444" />
              <circle cx="0" cy="-2" r="1" fill="#EF4444" />
              <path
                d="M-1.5-1L-4-3M1.5-1L4-3M-1.6 0L-4.5 0M1.6 0L4.5 0M-1.4 1.2L-3.8 3.4M1.4 1.2L3.8 3.4"
                stroke="#F8FAFC"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
            </g>

            {/* Crawling Mini-Spider Orbiting Bottom-Left Web */}
            <g className={animate ? 'nz-spider-crawl' : ''}>
              <g transform="translate(16, 56) rotate(-32)">
                <g className={animate ? 'nz-spider-legs' : ''} style={{ transformOrigin: '0px 0px' }}>
                  <path
                    d="M-2-1.5L-5.5-4M-2.2 0L-6-0.5M-2 1.4L-5.5 3.5M-1.2 2.2L-3.5 5.2M2-1.5L5.5-4M2.2 0L6-0.5M2 1.4L5.5 3.5M1.2 2.2L3.5 5.2"
                    stroke="#0F172A"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
                <ellipse cx="0" cy="1.2" rx="2.4" ry="2.9" fill="#09090B" stroke="#EF4444" strokeWidth="0.7" />
                <circle cx="0" cy="-1.7" r="1.5" fill="#09090B" />
                <circle cx="0" cy="1.2" r="0.8" fill="#EF4444" />
              </g>
            </g>

            {/* Hero Animated Dangling Spider (Top Right on Silk Thread) */}
            <g className={animate ? 'nz-spider-swing' : ''}>
              <line
                x1="63"
                y1="2"
                x2="63"
                y2="24"
                stroke="#F8FAFC"
                strokeWidth="1.2"
                strokeDasharray="2 1"
                className={animate ? 'nz-spider-thread' : ''}
              />
              <g className={animate ? 'nz-spider-drop' : ''}>
                <g transform="translate(63, 24)">
                  {/* 8 Articulated Wiggling Spider Legs */}
                  <g className={animate ? 'nz-spider-legs' : ''} style={{ transformOrigin: '0px 0px' }}>
                    <path
                      d="M-2.5-2L-7-6.5L-9.5-4M-3-0.2L-8.5-1.5L-10.5 1.5M-2.8 1.8L-8 4.2L-9.2 7.5M-1.8 3.2L-5.5 7L-5 10"
                      stroke="#020617"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                    <path
                      d="M2.5-2L7-6.5L9.5-4M3-0.2L8.5-1.5L10.5 1.5M2.8 1.8L8 4.2L9.2 7.5M1.8 3.2L5.5 7L5 10"
                      stroke="#020617"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                    {/* Red highlight tips on legs */}
                    <path
                      d="M-2.5-2L-6.5-5.8M2.5-2L6.5-5.8M-2.8 1.8L-7.2 3.8M2.8 1.8L7.2 3.8"
                      stroke="#EF4444"
                      strokeWidth="0.7"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </g>
                  {/* Spider Abdomen & Crimson Hourglass */}
                  <ellipse cx="0" cy="-2.2" rx="4" ry="4.6" fill={`url(#spm-spd-${uid})`} stroke="#EF4444" strokeWidth="0.85" />
                  <path d="M-1.3-3.7h2.6L0-2.1l1.3 1.6h-2.6L0-2.1z" fill="#EF4444" />
                  {/* Spider Head & Glowing Eyes */}
                  <circle cx="0" cy="3.2" r="2.5" fill="#09090B" stroke="#38BDF8" strokeWidth="0.55" />
                  <circle cx="-0.9" cy="4.2" r="0.65" fill="#FFFFFF" />
                  <circle cx="0.9" cy="4.2" r="0.65" fill="#FFFFFF" />
                </g>
              </g>
            </g>

            {/* Sparkles */}
            <path
              d="M11 11l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#38BDF8"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <circle
              cx="69"
              cy="61"
              r="2.1"
              fill="#FCA5A5"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.4s infinite' } : undefined}
            />
          </svg>
        );

      case 'ironman':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`irm-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="55%" stopColor="#B91C1C" />
                <stop offset="100%" stopColor="#7F1D1D" />
              </linearGradient>
              <linearGradient id={`irg-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            {/* Helmet Base */}
            <path
              d="M22 22c0-7 8-12 18-12s18 5 18 12l2 18c0 9-8 17-20 19-12-2-20-10-20-19l2-18z"
              fill={`url(#irm-${uid})`}
              stroke="#FCA5A5"
              strokeWidth="1.2"
            />
            {/* Gold Faceplate */}
            <path
              d="M27 18l5 6h16l5-6 1 17-5 4v11l-9 4-9-4V39l-5-4z"
              fill={`url(#irg-${uid})`}
              stroke="#FEF9C3"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Glowing Cyan Eyes */}
            <polygon
              points="26,33 36,35 35,38 27,36.5"
              fill="#ECFEFF"
              stroke="#38BDF8"
              strokeWidth="1"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined}
            />
            <polygon
              points="54,33 44,35 45,38 53,36.5"
              fill="#ECFEFF"
              stroke="#38BDF8"
              strokeWidth="1"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined}
            />
            {/* Chin Detail */}
            <path d="M35 49h10" stroke="#7F1D1D" strokeWidth="1.8" strokeLinecap="round" />
            {/* Glowing Arc Reactor Core Beneath Helmet */}
            <circle cx="40" cy="64" r="9.5" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.5" />
            <circle
              cx="40"
              cy="64"
              r="6.2"
              fill="#67E8F9"
              stroke="#ECFEFF"
              strokeWidth="1.2"
              style={animate ? { animation: 'twinkle 1.2s ease-in-out infinite' } : undefined}
            />
            <polygon points="40,59.5 44,66.5 36,66.5" fill="#FFFFFF" opacity="0.9" />
            {/* Tech Sparkles */}
            <path
              d="M14 21l1.5 3.4 3.4 1.5-3.4 1.5-1.5 3.4-1.5-3.4-3.4-1.5 3.4-1.5z"
              fill="#67E8F9"
              style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined}
            />
            <path
              d="M66 24l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.3s infinite' } : undefined}
            />
          </svg>
        );

      case 'batman':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`btm-${uid}`} cx="50%" cy="45%" r="65%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="60%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#CA8A04" />
              </radialGradient>
            </defs>
            {/* Gotham Night Spotlight Circle */}
            <circle cx="40" cy="41" r="27" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
            {/* Bat Signal Gold Oval */}
            <ellipse
              cx="40"
              cy="41"
              rx="23"
              ry="16"
              fill={`url(#btm-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="1.5"
            />
            {/* Iconic Sharp Bat Emblem */}
            <path
              d="M40 31l2.2 4.5c2.2-1.5 4.8-1 6-3 2.5 3.5 6.8 3.2 10.3 1.5-1.5 4-4.2 6.8-8.2 7.8 1.5 1.8 1 4.8-.8 6.5-3-1.5-5.6-1-7.5 1.7l-2 3-2-3c-1.9-2.7-4.5-3.2-7.5-1.7-1.8-1.7-2.3-4.7-.8-6.5-4-1-6.7-3.8-8.2-7.8 3.5 1.7 7.8 2 10.3-1.5 1.2 2 3.8 2.5 6 3z"
              fill="#09090B"
            />
            {/* Flying Mini Bat Top Right & Stars */}
            <path
              d="M62 17c1.8-1.5 3.8-1 4.8.2 1.2-1.2 3.2-1.7 4.8-.2-1.2 1.6-3 2.2-4.8 3.6-1.8-1.4-3.6-2-4.8-3.6z"
              fill="#94A3B8"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined}
            />
            <path
              d="M16 17l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.45s ease-in-out infinite' } : undefined}
            />
            <circle
              cx="63"
              cy="64"
              r="2.1"
              fill="#FACC15"
              style={animate ? { animation: 'twinkle 1.8s ease-in-out 0.4s infinite' } : undefined}
            />
          </svg>
        );

      case 'rockstar':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`rks-bg-${uid}`} cx="50%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#F97316" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`rks-cone1-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FACC15" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`rks-cone2-${uid}`} x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`rks-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FF4D4D" />
                <stop offset="48%" stopColor="#DC2626" />
                <stop offset="100%" stopColor="#18181B" />
              </linearGradient>
              <linearGradient id={`rks-neck-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3F3F46" />
                <stop offset="100%" stopColor="#18181B" />
              </linearGradient>
            </defs>

            {/* Stage Glow & Crossing Concert Spotlight Beams */}
            <circle cx="40" cy="41" r="34" fill={`url(#rks-bg-${uid})`} />
            <polygon points="10,8 28,8 62,72 28,72" fill={`url(#rks-cone1-${uid})`} />
            <polygon points="70,8 52,8 18,72 52,72" fill={`url(#rks-cone2-${uid})`} />

            {/* Soundwave Shock Ring Behind Guitar */}
            <circle
              cx="40"
              cy="45"
              r="23"
              fill="none"
              stroke="#FACC15"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.55"
              style={animate ? { animation: 'spin 8s linear infinite', transformOrigin: '40px 45px' } : undefined}
            />

            {/* Tilted Flying-V Rockstar Electric Guitar */}
            <g transform="rotate(32 40 42)">
              {/* Headstock */}
              <polygon
                points="36.2,6 44.5,4.5 42.8,14 37.2,14"
                fill="#18181B"
                stroke="#FACC15"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Tuning Pegs */}
              <circle cx="44.2" cy="6.4" r="1.25" fill="#FACC15" />
              <circle cx="43.7" cy="9.2" r="1.25" fill="#FACC15" />
              <circle cx="43.2" cy="12" r="1.25" fill="#FACC15" />

              {/* Guitar Neck & Frets */}
              <rect
                x="37.4"
                y="13.5"
                width="5.2"
                height="24"
                rx="1"
                fill={`url(#rks-neck-${uid})`}
                stroke="#E4E4E7"
                strokeWidth="0.8"
              />
              <g stroke="#A1A1AA" strokeWidth="0.7" opacity="0.85">
                <line x1="37.6" y1="17" x2="42.4" y2="17" />
                <line x1="37.6" y1="20.5" x2="42.4" y2="20.5" />
                <line x1="37.6" y1="24" x2="42.4" y2="24" />
                <line x1="37.6" y1="27.5" x2="42.4" y2="27.5" />
                <line x1="37.6" y1="31" x2="42.4" y2="31" />
                <line x1="37.6" y1="34.5" x2="42.4" y2="34.5" />
              </g>

              {/* Sharp Flying-V Electric Guitar Body */}
              <path
                d="M35.5 34.5 L44.5 34.5 L55.5 64.5 C56.4 67.8 52.8 70.2 49.6 67.6 L40 56.5 L30.4 67.6 C27.2 70.2 23.6 67.8 24.5 64.5 Z"
                fill={`url(#rks-body-${uid})`}
                stroke="#FACC15"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Glossy Flame Accent Strip */}
              <path
                d="M37 37.5 L43 37.5 L51 61 L46 57.5 L40 50.5 L34 57.5 L29 61 Z"
                fill="#FFFFFF"
                opacity="0.12"
              />

              {/* White Pickguard & Dual Humbuckers */}
              <polygon
                points="36.5,38 43.5,38 45.5,48 34.5,48"
                fill="#F8FAFC"
                opacity="0.92"
              />
              <rect
                x="35.8"
                y="39.5"
                width="8.4"
                height="2.8"
                rx="0.8"
                fill="#111827"
                stroke="#FACC15"
                strokeWidth="0.7"
              />
              <rect
                x="35.8"
                y="45.2"
                width="8.4"
                height="3.2"
                rx="0.8"
                fill="#111827"
                stroke="#FACC15"
                strokeWidth="0.7"
              />
              {/* Bridge & Gold Control Knobs */}
              <rect x="35.5" y="51" width="9" height="2" rx="0.8" fill="#E4E4E7" />
              <circle cx="47.2" cy="54.2" r="1.4" fill="#FACC15" stroke="#18181B" strokeWidth="0.6" />
              <circle cx="49" cy="57.6" r="1.4" fill="#FACC15" stroke="#18181B" strokeWidth="0.6" />

              {/* Gleaming Guitar Strings */}
              <line x1="38.8" y1="12" x2="38.5" y2="51.5" stroke="#FEF08A" strokeWidth="0.65" strokeOpacity="0.9" />
              <line x1="40" y1="12" x2="40" y2="51.5" stroke="#FFFFFF" strokeWidth="0.65" strokeOpacity="0.9" />
              <line x1="41.2" y1="12" x2="41.5" y2="51.5" stroke="#FEF08A" strokeWidth="0.65" strokeOpacity="0.9" />
            </g>

            {/* Floating Gold Music Notes */}
            <path
              d="M15 27.5a2.4 2.4 0 1 1-1.4-2.2V16l10-2.3v9.3a2.4 2.4 0 1 1-1.4-2.2v-5l-7.2 1.7v10z"
              fill="#FACC15"
              stroke="#EA580C"
              strokeWidth="0.7"
              style={animate ? { animation: 'gift-sway 1.7s ease-in-out infinite', transformOrigin: '18px 23px' } : undefined}
            />
            <path
              d="M64 62a2.2 2.2 0 1 1-1.3-2v-7.5l6.5-1.5v2.2l-5.2 1.2V62z"
              fill="#FACC15"
              stroke="#EA580C"
              strokeWidth="0.7"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite', transformOrigin: '64px 58px' } : undefined}
            />

            {/* Electric Lightning Bolt & Stage Sparks */}
            <polygon
              points="16,54 20.5,54 18.5,59 23,59 16.5,67 18,61.5 14,61.5"
              fill="#FACC15"
              stroke="#EF4444"
              strokeWidth="0.7"
              strokeLinejoin="round"
              style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined}
            />
            <path
              d="M65 18l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.45s ease-in-out 0.3s infinite' } : undefined}
            />
          </svg>
        );

      case 'rockstar_pink':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`rksp-bg-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.48" />
                <stop offset="55%" stopColor="#FBCFE8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#831843" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`rksp-cone1-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBCFE8" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`rksp-cone2-${uid}`} x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`rksp-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FCE7F3" />
                <stop offset="45%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`rksp-neck-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="100%" stopColor="#FBCFE8" />
              </linearGradient>
            </defs>

            {/* Pastel Pink Concert Stage Glow & Crossing Spotlights */}
            <circle cx="40" cy="41" r="34" fill={`url(#rksp-bg-${uid})`} />
            <polygon points="10,8 28,8 62,72 28,72" fill={`url(#rksp-cone1-${uid})`} />
            <polygon points="70,8 52,8 18,72 52,72" fill={`url(#rksp-cone2-${uid})`} />

            {/* Spinning Pearl-Pink Soundwave Ring */}
            <circle
              cx="40"
              cy="45"
              r="23"
              fill="none"
              stroke="#F9A8D4"
              strokeWidth="1.4"
              strokeDasharray="4 4"
              opacity="0.7"
              style={animate ? { animation: 'spin 8s linear infinite', transformOrigin: '40px 45px' } : undefined}
            />

            {/* Tilted Cute Pink Flying-V Electric Guitar */}
            <g transform="rotate(32 40 42)">
              {/* Headstock */}
              <polygon
                points="36.2,6 44.5,4.5 42.8,14 37.2,14"
                fill="#EC4899"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Cute Heart Tuning Pegs */}
              <circle cx="44.2" cy="6.4" r="1.3" fill="#FDE047" />
              <circle cx="43.7" cy="9.2" r="1.3" fill="#FDE047" />
              <circle cx="43.2" cy="12" r="1.3" fill="#FDE047" />

              {/* Pearl Guitar Neck & Pink Frets */}
              <rect
                x="37.4"
                y="13.5"
                width="5.2"
                height="24"
                rx="1.2"
                fill={`url(#rksp-neck-${uid})`}
                stroke="#F472B6"
                strokeWidth="0.9"
              />
              <g stroke="#F472B6" strokeWidth="0.7" opacity="0.75">
                <line x1="37.6" y1="17" x2="42.4" y2="17" />
                <line x1="37.6" y1="20.5" x2="42.4" y2="20.5" />
                <line x1="37.6" y1="24" x2="42.4" y2="24" />
                <line x1="37.6" y1="27.5" x2="42.4" y2="27.5" />
                <line x1="37.6" y1="31" x2="42.4" y2="31" />
                <line x1="37.6" y1="34.5" x2="42.4" y2="34.5" />
              </g>

              {/* Cute Ribbon Bow Tied on Guitar Neck */}
              <g transform="translate(40 16)">
                <path d="M0 0 C-5 -3.5 -6.5 2.8 0 1.6 C6.5 2.8 5 -3.5 0 0 Z" fill="#DB2777" stroke="#FFFFFF" strokeWidth="0.8" />
                <path d="M-1 1.4 L-3.2 5.2 L-0.5 4 Z" fill="#EC4899" />
                <path d="M1 1.4 L3.2 5.2 L0.5 4 Z" fill="#EC4899" />
                <circle cx="0" cy="0.6" r="1.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.5" />
              </g>

              {/* Glossy Pink Flying-V Guitar Body (Rounded Cute Tips) */}
              <path
                d="M35.5 34.5 L44.5 34.5 L55.2 63.8 C56.2 67.4 52.4 70 49.2 67.4 L40 56.8 L30.8 67.4 C27.6 70 23.8 67.4 24.8 63.8 Z"
                fill={`url(#rksp-body-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Glossy Highlight Strip */}
              <path
                d="M37 37.5 L43 37.5 L50.5 60.5 L45.8 57 L40 50.5 L34.2 57 L29.5 60.5 Z"
                fill="#FFFFFF"
                opacity="0.22"
              />

              {/* Pearl Pickguard & Pink/Gold Pickups */}
              <polygon
                points="36.5,38 43.5,38 45.5,48 34.5,48"
                fill="#FFFFFF"
                opacity="0.95"
              />
              <rect
                x="35.8"
                y="39.5"
                width="8.4"
                height="2.8"
                rx="1"
                fill="#F472B6"
                stroke="#FFFFFF"
                strokeWidth="0.7"
              />
              <rect
                x="35.8"
                y="45.2"
                width="8.4"
                height="3.2"
                rx="1"
                fill="#EC4899"
                stroke="#FDE047"
                strokeWidth="0.7"
              />

              {/* Cute Heart Emblem on Guitar Body */}
              <path
                d="M40 55.6 C37.2 53.5 36.8 51.4 38.3 50.5 C39.3 49.9 40 51 40 51 C40 51 40.7 49.9 41.7 50.5 C43.2 51.4 42.8 53.5 40 55.6 Z"
                fill="#FFFFFF"
                opacity="0.95"
              />

              {/* Bridge & Gold Star Control Knobs */}
              <rect x="35.5" y="51" width="9" height="2" rx="0.9" fill="#FDE047" />
              <circle cx="47.2" cy="54.2" r="1.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.6" />
              <circle cx="49" cy="57.6" r="1.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.6" />

              {/* Gleaming Strings */}
              <line x1="38.8" y1="12" x2="38.5" y2="51.5" stroke="#FEF08A" strokeWidth="0.65" strokeOpacity="0.95" />
              <line x1="40" y1="12" x2="40" y2="51.5" stroke="#FFFFFF" strokeWidth="0.7" strokeOpacity="0.95" />
              <line x1="41.2" y1="12" x2="41.5" y2="51.5" stroke="#FEF08A" strokeWidth="0.65" strokeOpacity="0.95" />
            </g>

            {/* Floating Pink Music Notes */}
            <path
              d="M15 27.5a2.4 2.4 0 1 1-1.4-2.2V16l10-2.3v9.3a2.4 2.4 0 1 1-1.4-2.2v-5l-7.2 1.7v10z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              style={animate ? { animation: 'gift-sway 1.7s ease-in-out infinite', transformOrigin: '18px 23px' } : undefined}
            />
            <path
              d="M64 62a2.2 2.2 0 1 1-1.3-2v-7.5l6.5-1.5v2.2l-5.2 1.2V62z"
              fill="#FBCFE8"
              stroke="#EC4899"
              strokeWidth="0.7"
              style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite', transformOrigin: '64px 58px' } : undefined}
            />

            {/* Floating Cute Pink Hearts & Sparkle Stars */}
            <path
              d="M18 63.5 C13.5 60 12.8 56.8 15 55.2 C16.6 54 18 55.8 18 55.8 C18 55.8 19.4 54 21 55.2 C23.2 56.8 22.5 60 18 63.5 Z"
              fill="#EC4899"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              style={animate ? { animation: 'heart-bounce 1.4s ease-in-out infinite', transformOrigin: '18px 59px' } : undefined}
            />
            <path
              d="M65 18l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z"
              fill="#FDE047"
              style={animate ? { animation: 'twinkle 1.45s ease-in-out 0.3s infinite' } : undefined}
            />
            <circle
              cx="23"
              cy="45"
              r="1.8"
              fill="#FBCFE8"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.2s infinite' } : undefined}
            />
          </svg>
        );

      case 'pink_keycap':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            <defs>
              <linearGradient id={`pkc-side-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#BE185D" />
              </linearGradient>
              <linearGradient id={`pkc-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="100%" stopColor="#FBCFE8" />
              </linearGradient>
            </defs>
            <ellipse cx="40" cy="65" rx="25" ry="6" fill="#EC4899" opacity="0.28" />
            {/* Keycap 3D Base */}
            <rect x="13" y="20" width="54" height="44" rx="12" fill={`url(#pkc-side-${uid})`} stroke="#FDF2F8" strokeWidth="1.4" />
            {/* Keycap Top Face */}
            <rect x="17" y="15" width="46" height="36" rx="10" fill={`url(#pkc-top-${uid})`} stroke="#F9A8D4" strokeWidth="1.3" />
            {/* Cute Heart Symbol Inside Key */}
            <path
              d="M40 43c-.6 0-10-6.2-10-12 0-3.2 2.5-5.6 5.4-5.6 1.8 0 3.5 1 4.6 2.4 1.1-1.4 2.8-2.4 4.6-2.4 2.9 0 5.4 2.4 5.4 5.6 0 5.8-9.4 12-10 12z"
              fill="#EC4899"
              stroke="#FFF1F2"
              strokeWidth="1.2"
              style={animate ? { animation: 'heart-bounce 1.5s ease-in-out infinite', transformOrigin: '40px 33px' } : undefined}
            />
            <path d="M16 14l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined} />
            <circle cx="64" cy="18" r="2.2" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.4s infinite' } : undefined} />
          </svg>
        );

      case 'pastel_bouquet':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`pbq-halo-${uid}`} cx="50%" cy="40%" r="54%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.56" />
                <stop offset="55%" stopColor="#FBCFE8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`pbq-tulle-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#FCE7F3" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#F9A8D4" stopOpacity="0.88" />
              </linearGradient>
              <linearGradient id={`pbq-wrap-l-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="55%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`pbq-wrap-r-${uid}`} x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FCE7F3" />
                <stop offset="50%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#BE185D" />
              </linearGradient>
              <radialGradient id={`pbq-rose-a-${uid}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="42%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#BE123C" />
              </radialGradient>
              <radialGradient id={`pbq-rose-b-${uid}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="44%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#9D174D" />
              </radialGradient>
              <radialGradient id={`pbq-rose-c-${uid}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="48%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </radialGradient>
            </defs>

            {/* Radiant Pastel Aura & Soft Contact Shadow */}
            <circle cx="40" cy="36" r="34" fill={`url(#pbq-halo-${uid})`} />
            <ellipse cx="40" cy="73" rx="15" ry="3.5" fill="#9D174D" opacity="0.3" />

            {/* Articulated Breathing & Swaying Flower Cluster */}
            <g className={animate ? 'nz-gift-bouquet-breathe' : ''}>
              {/* Back Ruffled Korean Tulle Collar */}
              <path
                d="M12 31c1-6 7-9 11-5 2-7 8-10 12-6 3-7 7-7 10 0 4-4 10-1 12 6 4-4 10-1 11 5l-13 18H25Z"
                fill={`url(#pbq-tulle-${uid})`}
                stroke="#F472B6"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Mint Eucalyptus Leaves */}
              <ellipse cx="18" cy="27" rx="8.5" ry="3.8" transform="rotate(-38 18 27)" fill="#22C55E" stroke="#DCFCE7" strokeWidth="0.9" />
              <ellipse cx="62" cy="27" rx="8.5" ry="3.8" transform="rotate(38 62 27)" fill="#16A34A" stroke="#DCFCE7" strokeWidth="0.9" />
              <ellipse cx="26" cy="15" rx="6.5" ry="3.2" transform="rotate(-20 26 15)" fill="#4ADE80" stroke="#DCFCE7" strokeWidth="0.7" />
              <ellipse cx="54" cy="15" rx="6.5" ry="3.2" transform="rotate(20 54 15)" fill="#4ADE80" stroke="#DCFCE7" strokeWidth="0.7" />

              {/* Left 3D Peony Rose */}
              <g>
                <circle cx="24" cy="29" r="9.5" fill={`url(#pbq-rose-a-${uid})`} stroke="#FFF1F2" strokeWidth="1" />
                <path d="M19.5 29c1.5-4.5 7.5-4.5 9 0 1 3.2-3.5 5.2-6.2 3.2" fill="none" stroke="#FFE4E6" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M22 27.5c1.2-1.8 4-1.5 4.2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
              </g>

              {/* Right 3D Peony Rose */}
              <g>
                <circle cx="56" cy="29" r="9.5" fill={`url(#pbq-rose-b-${uid})`} stroke="#FFF1F2" strokeWidth="1" />
                <path d="M51.5 29c1.5-4.5 7.5-4.5 9 0 1 3.2-3.5 5.2-6.2 3.2" fill="none" stroke="#FDF2F8" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M54 27.5c1.2-1.8 4-1.5 4.2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
              </g>

              {/* Center Hero Crown Rose (Extra Jelly Bounce) */}
              <g className={animate ? 'nz-gift-jelly' : ''}>
                <circle cx="40" cy="18.5" r="11.2" fill={`url(#pbq-rose-b-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" />
                <path d="M33.5 18.5c2-5.5 11-5.5 13 0 1.2 4-5.2 6.5-9 3.8" fill="none" stroke="#FFE4E6" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M36.5 16.8c2-2.6 5.8-2 6 1" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="40" cy="18.5" r="2.2" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.6" />
              </g>

              {/* Front Lower Blossom Trio + Cute Pearl Clusters */}
              <g>
                <circle cx="31.5" cy="34" r="8.2" fill={`url(#pbq-rose-c-${uid})`} stroke="#FFFFFF" strokeWidth="1" />
                <circle cx="31.5" cy="34" r="2" fill="#FEF08A" />
                <circle cx="48.5" cy="34" r="8.2" fill={`url(#pbq-rose-a-${uid})`} stroke="#FFFFFF" strokeWidth="1" />
                <circle cx="48.5" cy="34" r="2" fill="#FFFBEB" />
                <circle cx="40" cy="30" r="8.4" fill={`url(#pbq-rose-c-${uid})`} stroke="#FFFFFF" strokeWidth="1.1" />
                <path d="M36.5 29.5c1.5-2.8 5.8-2.4 6.2.8" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="40" cy="30" r="2.2" fill="#FDE047" />
              </g>

              {/* Baby's Breath Pearl Droplets */}
              <circle cx="20" cy="35" r="2.2" fill="#FFFFFF" stroke="#FBCFE8" strokeWidth="0.6" />
              <circle cx="60" cy="35" r="2.2" fill="#FFFFFF" stroke="#FBCFE8" strokeWidth="0.6" />
              <circle cx="30" cy="21" r="2.1" fill="#FFF1F2" />
              <circle cx="50" cy="21" r="2.1" fill="#FFF1F2" />
            </g>

            {/* Sculpted 3D Pleated Satin Cone Wrapper */}
            <polygon points="16,35 40,43 40,72" fill={`url(#pbq-wrap-l-${uid})`} stroke="#EC4899" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points="64,35 40,43 40,72" fill={`url(#pbq-wrap-r-${uid})`} stroke="#EC4899" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Front Translucent Folded Flaps */}
            <path d="M16 35 Q28 45 40 43 Q52 45 64 35 L58 46 Q40 53 22 46 Z" fill="#FFF1F2" opacity="0.88" stroke="#F472B6" strokeWidth="1" strokeLinejoin="round" />
            <line x1="25" y1="43" x2="39" y2="69" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />

            {/* Puffy 3D Satin Ribbon Bow & Fluttering Tails */}
            <g className={animate ? 'nz-gift-ribbon' : ''}>
              <path d="M38 54l-6 12 4.2-2 2.8-8.5z" fill="#DB2777" stroke="#FFF1F2" strokeWidth="0.6" />
              <path d="M42 54l6 12-4.2-2-2.8-8.5z" fill="#F472B6" stroke="#FFF1F2" strokeWidth="0.6" />
            </g>
            <path d="M37 49c-6.5-5.5-13 0.5-7.5 6.8 3.2 1.8 7.2-1 9.2-4.2z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.1" />
            <path d="M43 49c6.5-5.5 13 0.5 7.5 6.8-3.2 1.8-7.2-1-9.2-4.2z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1.1" />
            <circle cx="40" cy="51.5" r="3.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.1" />

            {/* Falling Drifting Sakura Petals & Rising Love Sparkles */}
            <ellipse
              cx="16"
              cy="19"
              rx="3.3"
              ry="1.7"
              fill="#F9A8D4"
              stroke="#FFF1F2"
              strokeWidth="0.5"
              className={animate ? 'nz-gift-petal' : ''}
            />
            <ellipse
              cx="63"
              cy="22"
              rx="3"
              ry="1.6"
              fill="#F472B6"
              stroke="#FFF1F2"
              strokeWidth="0.5"
              className={animate ? 'nz-gift-petal' : ''}
              style={animate ? { animationDelay: '0.9s' } : undefined}
            />
            <path
              d="M66 49c-.5 0-5-3-5-6 0-1.6 1.3-2.8 2.8-2.8 1 0 1.8.5 2.2 1.3.4-.8 1.2-1.3 2.2-1.3 1.5 0 2.8 1.2 2.8 2.8 0 3-4.5 6-5 6z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path
              d="M66 13l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.35s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'pink_locket':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-charm' : ''}`} style={{ transformOrigin: '40px 10px' }} aria-hidden="true">
            <defs>
              <linearGradient id={`plk-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
            </defs>
            {/* Pearl & Gold Chain */}
            <path d="M22 6l18 20 18-20" fill="none" stroke="#FDE68A" strokeWidth="2.4" strokeDasharray="3 2.5" />
            <circle cx="40" cy="26" r="3.2" fill="#FDE047" stroke="#FFFBEB" strokeWidth="1" />
            {/* Heart Locket Body */}
            <path
              d="M40 70c-1.3 0-22-13.5-22-27.5 0-7.4 5.6-13 12.2-13 4.2 0 7.8 2.1 9.8 5.4 2-3.3 5.6-5.4 9.8-5.4 6.6 0 12.2 5.6 12.2 13C62 56.5 41.3 70 40 70z"
              fill={`url(#plk-gold-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="1.6"
            />
            {/* Inner Pink Gem Heart */}
            <path
              d="M40 61c-.8 0-13-8-13-16.5 0-4.4 3.4-7.8 7.3-7.8 2.5 0 4.6 1.2 5.7 3.2 1.1-2 3.2-3.2 5.7-3.2 3.9 0 7.3 3.4 7.3 7.8C53 53 40.8 61 40 61z"
              fill="#EC4899"
              stroke="#FDF2F8"
              strokeWidth="1.2"
            />
            <circle cx="34" cy="43" r="2.2" fill="#FFFFFF" opacity="0.65" />
            <path d="M62 24l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'frost_wreath':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            {/* Pastel Wreath Ring */}
            <circle cx="40" cy="42" r="22" fill="none" stroke="#F9A8D4" strokeWidth="11" />
            <circle cx="40" cy="42" r="22" fill="none" stroke="#EC4899" strokeWidth="6" strokeDasharray="8 6" opacity="0.55" />
            <circle cx="40" cy="42" r="22" fill="none" stroke="#A5F3FC" strokeWidth="2.4" strokeDasharray="3 9" />
            {/* Cute Pastel Ornaments */}
            <circle cx="20" cy="34" r="3.4" fill="#FFF1F2" stroke="#F472B6" strokeWidth="1" />
            <circle cx="60" cy="34" r="3.4" fill="#A5F3FC" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="23" cy="54" r="3.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="57" cy="54" r="3.4" fill="#F43F5E" stroke="#FFF1F2" strokeWidth="1" />
            {/* Top Pink Satin Bow */}
            <path d="M36 18c-6-5-12 2-7 8 4 1 7-2 9-4z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="1.1" />
            <path d="M44 18c6-5 12 2 7 8-4 1-7-2-9-4z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="1.1" />
            <circle cx="40" cy="20" r="3.5" fill="#FBCFE8" stroke="#EC4899" strokeWidth="1.2" />
            <path d="M40 36l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#E0F2FE" style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'sakura_bloom':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`sak-${uid}`} cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="60%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </radialGradient>
            </defs>
            {/* 5 Notched Sakura Petals */}
            {[0, 72, 144, 216, 288].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 40 40)`}>
                <path
                  d="M40 40c-9-9-12-23-3-29 2 3 3 3 3 3s1 0 3-3c9 6 6 20-3 29z"
                  fill={`url(#sak-${uid})`}
                  stroke="#FFF1F2"
                  strokeWidth="1.1"
                />
              </g>
            ))}
            {/* Stamen Center */}
            <circle cx="40" cy="40" r="6" fill="#FDE047" stroke="#F43F5E" strokeWidth="1.2" />
            <circle cx="35" cy="36" r="1.4" fill="#FFFBEB" />
            <circle cx="45" cy="36" r="1.4" fill="#FFFBEB" />
            <circle cx="40" cy="46" r="1.4" fill="#FFFBEB" />
            {/* Floating Falling Petals */}
            <ellipse cx="16" cy="20" rx="4" ry="2.2" transform="rotate(-25 16 20)" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined} />
            <ellipse cx="64" cy="60" rx="4.2" ry="2.3" transform="rotate(30 64 60)" fill="#F472B6" style={animate ? { animation: 'twinkle 1.8s ease-in-out 0.4s infinite' } : undefined} />
          </svg>
        );

      case 'starlight_diary':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            {/* Cute Pink Spiral Notebook */}
            <rect x="20" y="13" width="42" height="54" rx="8" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1.5" />
            <rect x="25" y="15" width="35" height="50" rx="6" fill="#FBCFE8" />
            {/* Spiral Rings */}
            {[20, 29, 38, 47, 56].map((y) => (
              <rect key={y} x="15" y={y} width="9" height="3.2" rx="1.6" fill="#FFFBEB" stroke="#EC4899" strokeWidth="0.9" />
            ))}
            {/* Golden Star Emblem */}
            <path
              d="M43 26l3.2 6.8 7.4 1.1-5.4 5.2 1.3 7.4L43 43l-6.5 3.5 1.3-7.4-5.4-5.2 7.4-1.1z"
              fill="#FDE047"
              stroke="#EC4899"
              strokeWidth="1.2"
              style={animate ? { animation: 'heart-bounce 1.8s ease-in-out infinite', transformOrigin: '43px 37px' } : undefined}
            />
            {/* Cute Tilted Pink Pen */}
            <g transform="rotate(28 60 50)">
              <rect x="58" y="26" width="6" height="34" rx="2.5" fill="#EC4899" stroke="#FFF1F2" strokeWidth="1" />
              <polygon points="58,60 64,60 61,67" fill="#FDE047" />
            </g>
          </svg>
        );

      case 'berry_treat':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`brt-halo-${uid}`} cx="50%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#FB7185" stopOpacity="0.54" />
                <stop offset="55%" stopColor="#FBCFE8" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`brt-box-l-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`brt-box-r-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient id={`brt-lid-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="65%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <radialGradient id={`brt-berry-m-${uid}`} cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FDA4AF" />
                <stop offset="45%" stopColor="#F43F5E" />
                <stop offset="100%" stopColor="#9F1239" />
              </radialGradient>
              <radialGradient id={`brt-berry-s-${uid}`} cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFE4E6" />
                <stop offset="50%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#BE123C" />
              </radialGradient>
            </defs>

            {/* Pink Glow Aura & Isometric Shadow */}
            <circle cx="40" cy="44" r="33" fill={`url(#brt-halo-${uid})`} />
            <ellipse cx="40" cy="72" rx="22" ry="4.5" fill="#9D174D" opacity="0.28" />

            {/* Popping Tilted 3D Gift Box Lid at Top Left */}
            <g className={animate ? 'nz-gift-lid' : ''}>
              <polygon points="10,27 29,15 47,23 28,35" fill={`url(#brt-lid-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
              <polygon points="10,27 28,35 28,40 10,32" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.9" strokeLinejoin="round" />
              <line x1="19" y1="21" x2="37" y2="29" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.9" />
            </g>

            {/* Inner Dark Pink Box Interior Cavity */}
            <polygon points="15,43 40,32 65,43 40,54" fill="#9D174D" stroke="#FBCFE8" strokeWidth="1" strokeLinejoin="round" />

            {/* Fluffy Whipped Cream / Pastel Tissue Puffs */}
            <g>
              <circle cx="23" cy="40" r="6" fill="#FFF1F2" stroke="#FBCFE8" strokeWidth="0.8" />
              <circle cx="32" cy="37" r="6.5" fill="#FFFFFF" stroke="#FBCFE8" strokeWidth="0.8" />
              <circle cx="48" cy="37" r="6.5" fill="#FFFFFF" stroke="#FBCFE8" strokeWidth="0.8" />
              <circle cx="57" cy="40" r="6" fill="#FFF1F2" stroke="#FBCFE8" strokeWidth="0.8" />
            </g>

            {/* Left Cute Bouncing Strawberry */}
            <g className={animate ? 'nz-gift-sway' : ''} style={{ transformOrigin: '27px 41px' }}>
              <path d="M27 42c-6.5 0-9.5-7.5-7.5-13.5 2-5.5 13-5.5 15 0 2 6-1 13.5-7.5 13.5z" fill={`url(#brt-berry-s-${uid})`} stroke="#FFF1F2" strokeWidth="1.1" />
              <ellipse cx="24" cy="29.5" rx="2.2" ry="1.2" transform="rotate(-24 24 29.5)" fill="#FFFFFF" opacity="0.65" />
              <path d="M22 25l5 3.8 5-3.8-2-3.2h-6z" fill="#4ADE80" stroke="#DCFCE7" strokeWidth="0.7" strokeLinejoin="round" />
              <circle cx="24.5" cy="34" r="0.9" fill="#FEF08A" />
              <circle cx="29.5" cy="36" r="0.9" fill="#FEF08A" />
            </g>

            {/* Right Cute Bouncing Strawberry */}
            <g className={animate ? 'nz-gift-sway' : ''} style={animate ? { animationDelay: '0.45s', transformOrigin: '53px 41px' } : undefined}>
              <path d="M53 42c-6.5 0-9.5-7.5-7.5-13.5 2-5.5 13-5.5 15 0 2 6-1 13.5-7.5 13.5z" fill={`url(#brt-berry-s-${uid})`} stroke="#FFF1F2" strokeWidth="1.1" />
              <ellipse cx="50" cy="29.5" rx="2.2" ry="1.2" transform="rotate(-24 50 29.5)" fill="#FFFFFF" opacity="0.65" />
              <path d="M48 25l5 3.8 5-3.8-2-3.2h-6z" fill="#22C55E" stroke="#DCFCE7" strokeWidth="0.7" strokeLinejoin="round" />
              <circle cx="51" cy="34" r="0.9" fill="#FEF08A" />
              <circle cx="55.5" cy="36" r="0.9" fill="#FEF08A" />
            </g>

            {/* Center Hero Kawaii Strawberry (Jelly Squash & Stretch!) */}
            <g className={animate ? 'nz-gift-jelly' : ''}>
              <path d="M40 41c-8.5 0-13-10-10.5-18.5 2.5-7.5 18.5-7.5 21 0C53 31 48.5 41 40 41z" fill={`url(#brt-berry-m-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" />
              {/* Glossy Highlight */}
              <ellipse cx="34.5" cy="24.5" rx="3.4" ry="1.7" transform="rotate(-28 34.5 24.5)" fill="#FFFFFF" opacity="0.72" />
              {/* Green Leafy Crown */}
              <path d="M33 17l7 5 7-5-2.5-4.2h-9z" fill="#22C55E" stroke="#DCFCE7" strokeWidth="0.9" strokeLinejoin="round" />
              <circle cx="40" cy="14.5" r="1.8" fill="#4ADE80" />
              {/* Cute Kawaii Face (Sparkle Eyes, Blush & Smile) */}
              <circle cx="36.2" cy="29.5" r="1.5" fill="#1F2937" />
              <circle cx="43.8" cy="29.5" r="1.5" fill="#1F2937" />
              <circle cx="35.7" cy="28.9" r="0.55" fill="#FFFFFF" />
              <circle cx="43.3" cy="28.9" r="0.55" fill="#FFFFFF" />
              <ellipse cx="34" cy="31.8" rx="1.7" ry="0.9" fill="#FDA4AF" opacity="0.9" />
              <ellipse cx="46" cy="31.8" rx="1.7" ry="0.9" fill="#FDA4AF" opacity="0.9" />
              <path d="M38.5 31.8q1.5 1.7 3 0" fill="none" stroke="#FFF1F2" strokeWidth="1.1" strokeLinecap="round" />
              {/* Golden Seeds */}
              <circle cx="33" cy="26" r="0.85" fill="#FEF08A" />
              <circle cx="47" cy="26" r="0.85" fill="#FEF08A" />
              <circle cx="40" cy="36.5" r="0.9" fill="#FEF08A" />
            </g>

            {/* Isometric 3D Gift Box Front Left & Front Right Faces */}
            <polygon points="15,43 40,54 40,71 15,60" fill={`url(#brt-box-l-${uid})`} stroke="#FFF1F2" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points="65,43 40,54 40,71 65,60" fill={`url(#brt-box-r-${uid})`} stroke="#FFF1F2" strokeWidth="1.3" strokeLinejoin="round" />
            {/* Glossy Vertical Satin Ribbons on Box Faces */}
            <polygon points="24,47 30,49.6 30,66.6 24,64" fill="#FFF1F2" opacity="0.92" />
            <polygon points="50,49.6 56,47 56,64 50,66.6" fill="#FFFFFF" opacity="0.95" />
            {/* Front Center Ribbon Knot & Bow */}
            <g transform="translate(40 54)">
              <path d="M0 0c-5-4-9 1-4.5 4.5 2.5 1.2 4.5-1 4.5-3z" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.8" />
              <path d="M0 0c5-4 9 1 4.5 4.5-2.5 1.2-4.5-1-4.5-3z" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="0.8" />
              <circle cx="0" cy="0.5" r="2.5" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.9" />
            </g>

            {/* Rising Mini Hearts & Sugar Sparkles */}
            <path
              d="M15 24c-.4 0-4.2-2.6-4.2-5 0-1.4 1.1-2.4 2.4-2.4.8 0 1.5.4 1.8 1 .3-.6 1-1 1.8-1 1.3 0 2.4 1 2.4 2.4 0 2.4-3.8 5-4.2 5z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.6"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path
              d="M65 25c-.4 0-3.8-2.3-3.8-4.5 0-1.2 1-2.2 2.1-2.2.7 0 1.3.4 1.7.9.4-.5 1-.9 1.7-.9 1.1 0 2.1 1 2.1 2.2 0 2.2-3.4 4.5-3.8 4.5z"
              fill="#FB7185"
              stroke="#FFFFFF"
              strokeWidth="0.6"
              className={animate ? 'nz-gift-rise' : ''}
              style={animate ? { animationDelay: '0.8s' } : undefined}
            />
            <path
              d="M64 11l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z"
              fill="#FEF08A"
              style={animate ? { animation: 'twinkle 1.35s ease-in-out infinite' } : undefined}
            />
          </svg>
        );

      case 'pink_bells':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-bell' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`pbl-halo-${uid}`} cx="50%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.54" />
                <stop offset="55%" stopColor="#FDE047" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`pbl-l-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="38%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`pbl-r-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="42%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#BE185D" />
              </linearGradient>
              <radialGradient id={`pbl-gold-${uid}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="52%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </radialGradient>
            </defs>

            <circle cx="40" cy="43" r="33" fill={`url(#pbl-halo-${uid})`} />

            {/* Animated Musical Soundwave Ripples */}
            <g className={animate ? 'nz-gift-soundwave' : ''} fill="none" stroke="#F9A8D4" strokeWidth="1.6" strokeLinecap="round">
              <path d="M11 36c-2.8 4-2.8 10 0 14" />
              <path d="M69 36c2.8 4 2.8 10 0 14" />
            </g>

            {/* Left Independently Swinging 3D Bell */}
            <g className={animate ? 'nz-gift-bell-l' : ''}>
              <ellipse cx="28" cy="52" rx="13.8" ry="4.2" fill="#831843" stroke="#FDE047" strokeWidth="1" />
              <circle
                cx="28"
                cy="55.5"
                r="4"
                fill={`url(#pbl-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="0.9"
                style={animate ? { animation: 'gift-charm-swing 0.9s ease-in-out infinite', transformOrigin: '28px 43px' } : undefined}
              />
              <path d="M17 45c0-10.5 4.2-19 11-19s11 8.5 11 19l3.6 6.5H13.4L17 45z" fill={`url(#pbl-l-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" strokeLinejoin="round" />
              {/* Gold Rim Trim & Gloss Streak */}
              <path d="M14.5 50.8c8 2 19 2 27 0" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M21 43c0-7 2.2-12.5 5-14" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" opacity="0.8" />
              <path d="M28 43.5c-.4 0-3.6-2.2-3.6-4.2 0-1.1.9-2 2-2 .7 0 1.3.4 1.6 1 .3-.6.9-1 1.6-1 1.1 0 2 .9 2 2 0 2-3.2 4.2-3.6 4.2z" fill="#FFF1F2" opacity="0.95" />
            </g>

            {/* Right Independently Counter-Swinging 3D Bell */}
            <g className={animate ? 'nz-gift-bell-r' : ''}>
              <ellipse cx="52" cy="52" rx="13.8" ry="4.2" fill="#831843" stroke="#FDE047" strokeWidth="1" />
              <circle
                cx="52"
                cy="55.5"
                r="4"
                fill={`url(#pbl-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="0.9"
                style={animate ? { animation: 'gift-charm-swing 0.9s ease-in-out 0.3s infinite', transformOrigin: '52px 43px' } : undefined}
              />
              <path d="M41 45c0-10.5 4.2-19 11-19s11 8.5 11 19l3.6 6.5H37.4L41 45z" fill={`url(#pbl-r-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" strokeLinejoin="round" />
              {/* Gold Rim Trim & Gloss Streak */}
              <path d="M38.5 50.8c8 2 19 2 27 0" fill="none" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M45 43c0-7 2.2-12.5 5-14" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" opacity="0.78" />
              <path d="M52 43.5c-.4 0-3.6-2.2-3.6-4.2 0-1.1.9-2 2-2 .7 0 1.3.4 1.6 1 .3-.6.9-1 1.6-1 1.1 0 2 .9 2 2 0 2-3.2 4.2-3.6 4.2z" fill="#FFF1F2" opacity="0.95" />
            </g>

            {/* Bouncy Plush 3D Satin Bow Pivot */}
            <g className={animate ? 'nz-gift-jelly' : ''}>
              <g className={animate ? 'nz-gift-ribbon' : ''}>
                <path d="M36 22l-5 12 4.5-1.8 2.5-8.5z" fill="#DB2777" stroke="#FFF1F2" strokeWidth="0.6" />
                <path d="M44 22l5 12-4.5-1.8-2.5-8.5z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.6" />
              </g>
              <path d="M36 17c-8-6.8-14.5 1.5-8.2 8.8 4.2 1.6 7.8-1.5 9.8-5z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.2" />
              <path d="M44 17c8-6.8 14.5 1.5 8.2 8.8-4.2 1.6-7.8-1.5-9.8-5z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1.2" />
              <circle cx="40" cy="20.5" r="4.4" fill={`url(#pbl-gold-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" />
            </g>

            {/* Rising Pink Music Notes & Heart */}
            <path
              d="M14 23a2 2 0 1 1-1.2-1.8v-7l7-1.6v7.1a2 2 0 1 1-1.2-1.8v-3.5l-4.6 1v7.6z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path
              d="M65 24a2 2 0 1 1-1.2-1.8v-7.5l5.5-1.3v2l-4.3 1v7.6z"
              fill="#FACC15"
              stroke="#FFFFFF"
              strokeWidth="0.6"
              className={animate ? 'nz-gift-rise' : ''}
              style={animate ? { animationDelay: '0.7s' } : undefined}
            />
            <path
              d="M40 70c-.5 0-5.2-3.2-5.2-6.2 0-1.6 1.3-2.9 2.9-2.9 1 0 1.9.5 2.3 1.4.4-.9 1.3-1.4 2.3-1.4 1.6 0 2.9 1.3 2.9 2.9 0 3-4.7 6.2-5.2 6.2z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              style={animate ? { animation: 'heart-bounce 1.2s ease-in-out infinite', transformOrigin: '40px 66px' } : undefined}
            />
            <path d="M67 12l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.2s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'pink_heels':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`phl-halo-${uid}`} cx="50%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.54" />
                <stop offset="60%" stopColor="#BAE6FD" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`phl-shoe-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="40%" stopColor="#F9A8D4" />
                <stop offset="78%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`phl-heel-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="50%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <radialGradient id={`phl-cloud-${uid}`} cx="45%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="68%" stopColor="#F0F9FF" />
                <stop offset="100%" stopColor="#FCE7F3" />
              </radialGradient>
            </defs>

            <circle cx="40" cy="43" r="33" fill={`url(#phl-halo-${uid})`} />

            {/* Back Drifting Fluffy Pastel Cloud */}
            <g className={animate ? 'nz-gift-cloud-l' : ''} opacity="0.92">
              <circle cx="22" cy="56" r="8" fill={`url(#phl-cloud-${uid})`} />
              <circle cx="34" cy="55" r="9.5" fill={`url(#phl-cloud-${uid})`} />
              <circle cx="49" cy="56" r="9" fill={`url(#phl-cloud-${uid})`} />
              <circle cx="60" cy="57" r="7" fill={`url(#phl-cloud-${uid})`} />
            </g>

            {/* Floating 3D Cinderella Glass-Pink Stiletto Heel */}
            <g className={animate ? 'nz-gift-heel-float' : ''}>
              {/* Dangling Star Charm Under Heel Arch */}
              <g className={animate ? 'nz-gift-charm' : ''} style={{ transformOrigin: '25px 44px' }}>
                <line x1="25" y1="43" x2="25" y2="51" stroke="#FDE047" strokeWidth="1" />
                <path d="M25 50l1.2 2.4 2.6.4-1.9 1.8.4 2.6L25 56l-2.3 1.2.4-2.6-1.9-1.8 2.6-.4z" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.6" />
              </g>

              {/* Faceted Crystal Stiletto Heel */}
              <polygon points="16,38 22.5,40 19.5,60 16,60" fill={`url(#phl-heel-${uid})`} stroke="#FFFFFF" strokeWidth="1" strokeLinejoin="round" />
              <line x1="18.2" y1="40" x2="17.6" y2="58" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" />

              {/* Glossy Candy-Pink Crystal Upper Body */}
              <path
                d="M14 29c7.5 16 17.5 28 31.5 29h17.5c4.5 0 5.5-3.2 2.2-5.4-7.5-4.4-15-13-20.5-25.6-3.2 5.4-10.2 9.4-18.5 6.2-5-2-9-6-12.2-4.2z"
                fill={`url(#phl-shoe-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Translucent Blush Inner Lining & Specular Shine */}
              <path d="M17.5 30.5c4 6 9.5 11.2 17.5 12" fill="none" stroke="#FBCFE8" strokeWidth="2.3" strokeLinecap="round" opacity="0.85" />
              <path d="M35 43.5c6 7 14 11 24 12" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
              {/* Pearl Ankle Strap Accent */}
              <circle cx="17.5" cy="30" r="1.9" fill="#FFFFFF" stroke="#F472B6" strokeWidth="0.7" />
              <circle cx="20.5" cy="33.5" r="1.7" fill="#FFF1F2" stroke="#F472B6" strokeWidth="0.6" />

              {/* Bouncy Fluffy Ribbon Bow + Diamond Pearl on Toe */}
              <g className={animate ? 'nz-gift-jelly' : ''}>
                <g transform="translate(54 47) rotate(10)">
                  <path d="M0 0c-5.5-4.5-8.5 1.8-4.8 5.5 2.6 1 4.8-1 5.3-3.2z" fill="#FFFFFF" stroke="#EC4899" strokeWidth="0.9" />
                  <path d="M0 0c5.5-4.5 8.5 1.8 4.8 5.5-2.6 1-4.8-1-5.3-3.2z" fill="#FCE7F3" stroke="#EC4899" strokeWidth="0.9" />
                  <circle cx="0" cy="1" r="2.8" fill="#BAE6FD" stroke="#FFFFFF" strokeWidth="1" />
                </g>
              </g>
            </g>

            {/* Front Drifting Kawaii Fluffy Cloud Cushion */}
            <g className={animate ? 'nz-gift-cloud-r' : ''}>
              <circle cx="24" cy="63" r="6.8" fill={`url(#phl-cloud-${uid})`} stroke="#BAE6FD" strokeWidth="0.8" />
              <circle cx="35" cy="62" r="8" fill={`url(#phl-cloud-${uid})`} stroke="#BAE6FD" strokeWidth="0.8" />
              <circle cx="47" cy="62.5" r="7.5" fill={`url(#phl-cloud-${uid})`} stroke="#BAE6FD" strokeWidth="0.8" />
              <circle cx="57" cy="63.5" r="6.2" fill={`url(#phl-cloud-${uid})`} stroke="#BAE6FD" strokeWidth="0.8" />
              <rect x="20" y="61" width="41" height="8.5" rx="4.2" fill={`url(#phl-cloud-${uid})`} />
              {/* Cute Blush Cheeks & Tiny Smile on Cloud */}
              <ellipse cx="35.5" cy="64.5" rx="1.7" ry="0.9" fill="#F9A8D4" opacity="0.85" />
              <ellipse cx="44.5" cy="64.5" rx="1.7" ry="0.9" fill="#F9A8D4" opacity="0.85" />
              <path d="M38.5 64.5q1.5 1.6 3 0" fill="none" stroke="#F472B6" strokeWidth="1" strokeLinecap="round" />
            </g>

            {/* Rising Hearts & Twinkling Fairy Stars */}
            <path
              d="M25 21c-.5 0-5.2-3.2-5.2-6.2 0-1.7 1.3-3 3-3 1 0 1.8.6 2.2 1.4.4-.8 1.2-1.4 2.2-1.4 1.7 0 3 1.3 3 3 0 3-4.7 6.2-5.2 6.2z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.7"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path d="M58 18l1.5 3.4 3.4 1.5-3.4 1.5-1.5 3.4-1.5-3.4-3.4-1.5 3.4-1.5z" fill="#BAE6FD" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M13 48l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.5s ease-in-out 0.3s infinite' } : undefined} />
          </svg>
        );

      case 'pink_elixir':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            <defs>
              <linearGradient id={`pel-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
            </defs>
            {/* Cork & Bottle Neck */}
            <rect x="34" y="10" width="12" height="9" rx="2.5" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1" />
            <rect x="32" y="18" width="16" height="8" rx="3" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.2" />
            {/* Heart Glass Flask */}
            <path
              d="M40 69c-1.3 0-22-13-22-26.5 0-7 5.5-12.5 12-12.5 4.2 0 7.8 2 10 5 2.2-3 5.8-5 10-5 6.5 0 12 5.5 12 12.5C62 56 41.3 69 40 69z"
              fill={`url(#pel-${uid})`}
              stroke="#FFF1F2"
              strokeWidth="1.6"
            />
            <circle cx="31" cy="43" r="2.6" fill="#FFFFFF" opacity="0.65" />
            <circle cx="44" cy="52" r="2" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="36" cy="56" r="1.5" fill="#FFFFFF" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.3s infinite' } : undefined} />
            <path d="M62 20l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.5s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'pink_solitaire':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            <defs>
              <linearGradient id={`pdr-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="50%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#E0F2FE" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="50" r="19" fill="none" stroke="#F9A8D4" strokeWidth="6.5" />
            <circle cx="40" cy="50" r="19" fill="none" stroke="#FFF1F2" strokeWidth="2" />
            {/* Large Pink Diamond */}
            <polygon points="40,10 55,22 40,36 25,22" fill={`url(#pdr-${uid})`} stroke="#FFFFFF" strokeWidth="1.5" />
            <path d="M25 22h30M33 15l7 21 7-21" stroke="#FFFFFF" strokeWidth="1" fill="none" opacity="0.85" />
            <path d="M17 15l1.6 3.8 3.8 1.6-3.8 1.6-1.6 3.8-1.6-3.8-3.8-1.6 3.8-1.6z" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M63 16l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'crystal_rose':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`cr-halo-${uid}`} cx="50%" cy="42%" r="54%">
                <stop offset="0%" stopColor="#FB7185" stopOpacity="0.56" />
                <stop offset="55%" stopColor="#FDE047" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`cr-inner-glow-${uid}`} cx="50%" cy="34%" r="48%">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.52" />
                <stop offset="50%" stopColor="#F472B6" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`cr-dome-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
                <stop offset="45%" stopColor="#BAE6FD" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#FBCFE8" stopOpacity="0.3" />
              </linearGradient>
              <radialGradient id={`cr-rose-${uid}`} cx="34%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="42%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#BE123C" />
              </radialGradient>
              <linearGradient id={`cr-base-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#831843" />
                <stop offset="45%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#831843" />
              </linearGradient>
              <clipPath id={`cr-clip-${uid}`}>
                <path d="M19 60V34a21 21 0 0 1 42 0v26z" />
              </clipPath>
            </defs>

            <circle cx="40" cy="40" r="34" fill={`url(#cr-halo-${uid})`} />

            {/* 3D Crystal Cloche Dome Shell */}
            <path d="M19 60V34a21 21 0 0 1 42 0v26z" fill={`url(#cr-dome-${uid})`} stroke="#E0F2FE" strokeWidth="1.5" />
            {/* Faceted Crystal Top Finial Knob */}
            <polygon points="40,7 43.5,11 40,14.5 36.5,11" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.9" strokeLinejoin="round" />

            {/* Enchanted Inner Glow Pulse Behind Rose */}
            <circle
              cx="40"
              cy="32"
              r="18"
              fill={`url(#cr-inner-glow-${uid})`}
              style={animate ? { animation: 'pulse-glow 2s ease-in-out infinite', transformOrigin: '40px 32px' } : undefined}
            />

            {/* Floating Enchanted 3D Rose + Stem + Leaves Inside Dome */}
            <g className={animate ? 'nz-gift-rose-float' : ''}>
              <path d="M40 34 Q37.5 46 40 57" fill="none" stroke="#22C55E" strokeWidth="2.8" strokeLinecap="round" />
              <ellipse cx="32.5" cy="45" rx="6.2" ry="3" transform="rotate(-28 32.5 45)" fill="#4ADE80" stroke="#DCFCE7" strokeWidth="0.8" />
              <ellipse cx="47.5" cy="48" rx="5.8" ry="2.8" transform="rotate(24 47.5 48)" fill="#22C55E" stroke="#DCFCE7" strokeWidth="0.8" />

              {/* Multi-Layered Sculpted 3D Rose */}
              <circle cx="33.5" cy="29" r="6.5" fill="#E11D48" stroke="#FFE4E6" strokeWidth="0.8" />
              <circle cx="46.5" cy="29.5" r="6.2" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="0.8" />
              <circle cx="40" cy="29" r="10.8" fill={`url(#cr-rose-${uid})`} stroke="#FFFFFF" strokeWidth="1.1" />
              <path d="M33.5 28.5c2-5 10.5-5 12.5 0 1 3.8-5 6.2-8.8 3.6" fill="none" stroke="#FFF1F2" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M36.8 26.8c1.8-2.2 5-1.8 5.2.8" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
              <circle cx="40" cy="28.5" r="2.1" fill="#FEF08A" />
            </g>

            {/* Drifting Glowing Petals & Golden Pixie Dust Inside Glass */}
            <ellipse
              cx="30"
              cy="53"
              rx="3"
              ry="1.6"
              fill="#F9A8D4"
              className={animate ? 'nz-gift-petal' : ''}
            />
            <ellipse
              cx="49"
              cy="49"
              rx="3.2"
              ry="1.7"
              fill="#FB7185"
              className={animate ? 'nz-gift-petal' : ''}
              style={animate ? { animationDelay: '1.1s' } : undefined}
            />
            <circle
              cx="31"
              cy="37"
              r="1.4"
              fill="#FEF08A"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <circle
              cx="50"
              cy="39"
              r="1.3"
              fill="#FBCFE8"
              className={animate ? 'nz-gift-rise' : ''}
              style={animate ? { animationDelay: '0.8s' } : undefined}
            />

            {/* Animated Specular Glass Sheen Sweep Clipped to Dome */}
            <g clipPath={`url(#cr-clip-${uid})`}>
              <polygon
                points="10,60 22,12 31,12 19,60"
                fill="#FFFFFF"
                opacity="0.26"
                className={animate ? 'nz-glass-sweep' : ''}
              />
            </g>

            {/* Static Curved Glass Highlights */}
            <path d="M24 46V34a16 16 0 0 1 11.5-15.2" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" opacity="0.78" />
            <path d="M55 37v12" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.48" />

            {/* Sculpted Pearlescent Pedestal Base & Satin Bow */}
            <ellipse cx="40" cy="60" rx="22.5" ry="3.6" fill="#FBCFE8" stroke="#FDE047" strokeWidth="1" />
            <rect x="15" y="60" width="50" height="9" rx="4.2" fill={`url(#cr-base-${uid})`} stroke="#FBCFE8" strokeWidth="1.2" />
            <g transform="translate(40 65)">
              <path d="M0 0c-4.5-3.8-7.5 1.2-3.8 4.2 2.2 1 3.8-1 3.8-2.6z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.8" />
              <path d="M0 0c4.5-3.8 7.5 1.2 3.8 4.2-2.2 1-3.8-1-3.8-2.6z" fill="#F9A8D4" stroke="#FFFFFF" strokeWidth="0.8" />
              <circle cx="0" cy="0.5" r="2.2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.7" />
            </g>

            {/* Fairy Dust Sparkles */}
            <path d="M13 21l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M67 24l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.5s ease-in-out 0.4s infinite' } : undefined} />
          </svg>
        );

      case 'glam_dryer':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            {/* Pastel Pink Dryer Nozzle & Body */}
            <g transform="rotate(-12 40 38)">
              <rect x="16" y="23" width="34" height="20" rx="10" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1.4" />
              <polygon points="48,25 60,22 60,44 48,41" fill="#FBCFE8" stroke="#EC4899" strokeWidth="1.2" />
              <rect x="24" y="42" width="10" height="22" rx="4" fill="#EC4899" stroke="#FFF1F2" strokeWidth="1.2" />
              <circle cx="24" cy="33" r="6" fill="#FDF2F8" stroke="#EC4899" strokeWidth="1" />
            </g>
            {/* Sparkling Wind Gust */}
            <path d="M62 28c4-2 8 0 10-2M63 36c5-1 8 1 11-1" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" fill="none" style={animate ? { animation: 'twinkle 1.2s ease-in-out infinite' } : undefined} />
            <path d="M68 20l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.4s ease-in-out 0.2s infinite' } : undefined} />
          </svg>
        );

      case 'pink_parfum':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-bob' : ''}`} aria-hidden="true">
            {/* Crystal Cap & Neck */}
            <polygon points="32,12 48,12 45,22 35,22" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.3" />
            <rect x="35" y="22" width="10" height="5" rx="1.5" fill="#FDE047" />
            {/* Faceted Pink Glass Bottle */}
            <rect x="19" y="27" width="42" height="40" rx="12" fill="#F472B6" stroke="#FFF1F2" strokeWidth="1.6" />
            <rect x="25" y="34" width="30" height="24" rx="7" fill="#FDF2F8" opacity="0.88" />
            <path d="M40 52c-.6 0-7-4.4-7-8.5 0-2.2 1.8-4 4-4 1.3 0 2.4.7 3 1.7.6-1 1.7-1.7 3-1.7 2.2 0 4 1.8 4 4 0 4.1-6.4 8.5-7 8.5z" fill="#EC4899" />
            {/* Mist Sparkles */}
            <circle cx="13" cy="24" r="2" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="67" cy="24" r="2" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.5s ease-in-out 0.3s infinite' } : undefined} />
          </svg>
        );

      case 'cyber_keycap':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-press' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`ckc-glow-${uid}`} cx="50%" cy="62%" r="52%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
                <stop offset="60%" stopColor="#6366F1" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`ckc-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="55%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`ckc-left-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`ckc-right-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#020617" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
            </defs>

            {/* RGB Underglow Pool */}
            <ellipse cx="40" cy="64" rx="30" ry="8" fill={`url(#ckc-glow-${uid})`} />

            {/* 3D Isometric Keycap Side Walls */}
            <polygon points="12,35 40,49 40,67 14,51" fill={`url(#ckc-left-${uid})`} stroke="#38BDF8" strokeWidth="1.2" strokeLinejoin="round" />
            <polygon points="68,35 40,49 40,67 66,51" fill={`url(#ckc-right-${uid})`} stroke="#38BDF8" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Neon RGB Under-rim Strip */}
            <polyline points="14,50 40,66 66,50" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />

            {/* 3D Isometric Top Key Face */}
            <polygon points="40,14 66,27 40,41 14,27" fill="#0F172A" stroke="#7DD3FC" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points="40,16 62,27 40,39 18,27" fill={`url(#ckc-top-${uid})`} stroke="#38BDF8" strokeWidth="1" strokeLinejoin="round" />
            {/* Beveled Front Connecting Faces */}
            <polygon points="14,27 40,41 40,49 12,35" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" strokeLinejoin="round" />
            <polygon points="66,27 40,41 40,49 68,35" fill="#0F172A" stroke="#38BDF8" strokeWidth="1" strokeLinejoin="round" />

            {/* Holographic Floating Lightning Core */}
            <g style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite', transformOrigin: '40px 26px' } : undefined}>
              <polygon points="42,17 34,27 40,27 38,36 47,25 41,25" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.9" strokeLinejoin="round" />
            </g>

            {/* Corner Cyber Sparks */}
            <path d="M16 14l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M64 16l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#818CF8" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'executive_pen':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`epn-halo-${uid}`} cx="50%" cy="48%" r="52%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`epn-body-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#020617" />
                <stop offset="38%" stopColor="#475569" />
                <stop offset="56%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`epn-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="48%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="42" r="33" fill={`url(#epn-halo-${uid})`} />

            {/* Glowing Luminous Ink Signature Ribbon Beneath Nib */}
            <path
              d="M14 63c7-6 14 4 22-2s13-3 22 2"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="6 3"
              style={animate ? { animation: 'twinkle 1.6s ease-in-out infinite' } : undefined}
            />

            {/* 3D Cylindrical Luxury Fountain Pen */}
            <g transform="rotate(38 40 38)">
              {/* Sapphire Finial Crown */}
              <polygon points="36,7 44,7 42,11 38,11" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.8" />
              {/* Cylindrical Shaded Obsidian & Gunmetal Barrel */}
              <rect x="33.5" y="11" width="13" height="37" rx="4.5" fill={`url(#epn-body-${uid})`} stroke="#CBD5E1" strokeWidth="1" />
              {/* Vertical Specular Reflection Line */}
              <line x1="37.5" y1="13" x2="37.5" y2="45" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
              {/* Triple Gold Collar Bands */}
              <rect x="33" y="29" width="14" height="4.2" rx="1" fill={`url(#epn-gold-${uid})`} />
              <rect x="33.5" y="45" width="13" height="3" rx="1" fill={`url(#epn-gold-${uid})`} />
              {/* Sculpted 3D Pocket Clip */}
              <rect x="44.2" y="13" width="3.2" height="17" rx="1.4" fill={`url(#epn-gold-${uid})`} stroke="#78350F" strokeWidth="0.5" />
              {/* Engraved 18K Gold Fountain Nib */}
              <polygon points="34.5,48 45.5,48 40,67" fill={`url(#epn-gold-${uid})`} stroke="#FEF08A" strokeWidth="1" strokeLinejoin="round" />
              <line x1="40" y1="54" x2="40" y2="66" stroke="#78350F" strokeWidth="1.1" />
              <circle cx="40" cy="53.5" r="1.4" fill="#0F172A" />
            </g>

            {/* Nib Glint Sparkle & Floating Ink Drop */}
            <path d="M23 55l1.5 3.4 3.4 1.5-3.4 1.5-1.5 3.4-1.5-3.4-3.4-1.5 3.4-1.5z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="62" cy="22" r="2" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.5s ease-in-out 0.3s infinite' } : undefined} />
          </svg>
        );

      case 'retro_cruiser':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cruiser' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`rcr-neon-${uid}`} cx="50%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="65%" stopColor="#2563EB" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`rcr-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="48%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`rcr-glass-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="55%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`rcr-beam-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* 3D Neon Ground Underglow */}
            <ellipse cx="40" cy="61" rx="33" ry="7.5" fill={`url(#rcr-neon-${uid})`} />

            {/* Exhaust Turbo Flame (Left) */}
            <path
              d="M11 49l-7 2 4-4-5-1 7-2z"
              fill="#38BDF8"
              style={animate ? { animation: 'flicker 0.6s ease-in-out infinite', transformOrigin: '11px 47px' } : undefined}
            />

            {/* Headlight Beam (Right) */}
            <polygon points="68,42 79,36 79,52 68,47" fill={`url(#rcr-beam-${uid})`} />

            {/* Sculpted 3D Metallic Muscle Cruiser Body */}
            <path
              d="M8 46l7-9.5L29 25h22l12 11 8 5.5v10.5H8z"
              fill={`url(#rcr-body-${uid})`}
              stroke="#E2E8F0"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* 3D Glossy Roof & Hood Highlight */}
            <path d="M29 26.5h21l9 8.5H20z" fill="#93C5FD" opacity="0.28" />
            <polygon points="28,28 50,28 58,37 21,37" fill={`url(#rcr-glass-${uid})`} stroke="#BAE6FD" strokeWidth="0.9" />
            <line x1="39" y1="28" x2="38" y2="37" stroke="#0F172A" strokeWidth="1.2" />
            {/* Specular Glass Glint */}
            <line x1="27" y1="31" x2="34" y2="35" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />

            {/* Chrome Belt Trim & Hood Scoop */}
            <line x1="10" y1="45.5" x2="70" y2="45.5" stroke="#F8FAFC" strokeWidth="2.1" />
            <rect x="52" y="37" width="8" height="2.4" rx="1" fill="#0F172A" stroke="#93C5FD" strokeWidth="0.6" />
            {/* Front & Rear Chrome Bumpers */}
            <rect x="6" y="49" width="6" height="3.5" rx="1.5" fill="#E2E8F0" />
            <rect x="67" y="49" width="6" height="3.5" rx="1.5" fill="#E2E8F0" />

            {/* Spinning 3D Chrome Alloy Wheels */}
            <g>
              <circle cx="23" cy="54" r="8" fill="#0F172A" stroke="#E2E8F0" strokeWidth="2.1" />
              <g style={animate ? { animation: 'spin 1.6s linear infinite', transformOrigin: '23px 54px' } : undefined}>
                <circle cx="23" cy="54" r="4.6" fill="none" stroke="#94A3B8" strokeWidth="1.2" />
                <line x1="23" y1="49.5" x2="23" y2="58.5" stroke="#E2E8F0" strokeWidth="1.2" />
                <line x1="18.5" y1="54" x2="27.5" y2="54" stroke="#E2E8F0" strokeWidth="1.2" />
              </g>
              <circle cx="23" cy="54" r="2.2" fill="#38BDF8" />
            </g>
            <g>
              <circle cx="57" cy="54" r="8" fill="#0F172A" stroke="#E2E8F0" strokeWidth="2.1" />
              <g style={animate ? { animation: 'spin 1.6s linear infinite', transformOrigin: '57px 54px' } : undefined}>
                <circle cx="57" cy="54" r="4.6" fill="none" stroke="#94A3B8" strokeWidth="1.2" />
                <line x1="57" y1="49.5" x2="57" y2="58.5" stroke="#E2E8F0" strokeWidth="1.2" />
                <line x1="52.5" y1="54" x2="61.5" y2="54" stroke="#E2E8F0" strokeWidth="1.2" />
              </g>
              <circle cx="57" cy="54" r="2.2" fill="#38BDF8" />
            </g>

            {/* Glowing Headlight & Taillight */}
            <circle cx="69" cy="43.5" r="2.4" fill="#FEF08A" style={animate ? { animation: 'twinkle 1s ease-in-out infinite' } : undefined} />
            <circle cx="10" cy="43.5" r="1.8" fill="#EF4444" />
          </svg>
        );

      case 'chrono_watch':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`ctw-halo-${uid}`} cx="50%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.44" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`ctw-strap-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="45%" stopColor="#94A3B8" />
                <stop offset="65%" stopColor="#CBD5E1" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
              <linearGradient id={`ctw-bezel-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="48%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="40" r="34" fill={`url(#ctw-halo-${uid})`} />

            {/* 3D Brushed Titanium Segmented Straps */}
            <rect x="28" y="6" width="24" height="17" rx="3.5" fill={`url(#ctw-strap-${uid})`} stroke="#CBD5E1" strokeWidth="1" />
            <line x1="29" y1="12" x2="51" y2="12" stroke="#0F172A" strokeWidth="1.2" opacity="0.6" />
            <line x1="29" y1="17" x2="51" y2="17" stroke="#0F172A" strokeWidth="1.2" opacity="0.6" />
            <rect x="28" y="57" width="24" height="17" rx="3.5" fill={`url(#ctw-strap-${uid})`} stroke="#CBD5E1" strokeWidth="1" />
            <line x1="29" y1="63" x2="51" y2="63" stroke="#0F172A" strokeWidth="1.2" opacity="0.6" />
            <line x1="29" y1="68" x2="51" y2="68" stroke="#0F172A" strokeWidth="1.2" opacity="0.6" />

            {/* Side Chronograph Pushers & Crown */}
            <rect x="60" y="30" width="4" height="4.5" rx="1" transform="rotate(20 62 32)" fill="#94A3B8" />
            <rect x="60.5" y="37" width="5" height="6" rx="1.5" fill="#FACC15" stroke="#CBD5E1" strokeWidth="0.7" />
            <rect x="60" y="45" width="4" height="4.5" rx="1" transform="rotate(-20 62 47)" fill="#94A3B8" />

            {/* Heavy 3D Chamfered Titanium Bezel */}
            <circle cx="40" cy="40" r="21.5" fill={`url(#ctw-bezel-${uid})`} stroke="#475569" strokeWidth="1.5" />
            <circle cx="40" cy="40" r="17.2" fill="#020617" stroke="#38BDF8" strokeWidth="1.4" />

            {/* Glowing Cyan Hour Markers */}
            {[0, 90, 180, 270].map((deg) => (
              <rect
                key={deg}
                x="39"
                y="24.5"
                width="2"
                height="3.5"
                rx="0.8"
                fill="#38BDF8"
                transform={`rotate(${deg} 40 40)`}
              />
            ))}

            {/* Rotating 3D Skeleton Tourbillon Gear at Bottom of Dial */}
            <g style={animate ? { animation: 'spin 4.5s linear infinite', transformOrigin: '40px 47px' } : undefined}>
              <circle cx="40" cy="47" r="4.8" fill="none" stroke="#FACC15" strokeWidth="1.3" strokeDasharray="2.2 1.5" />
              <circle cx="40" cy="47" r="1.8" fill="#38BDF8" />
            </g>

            {/* Watch Hands & Sweeping Second Hand */}
            <line x1="40" y1="40" x2="40" y2="29" stroke="#E0F2FE" strokeWidth="2.3" strokeLinecap="round" />
            <line x1="40" y1="40" x2="49.5" y2="43" stroke="#FACC15" strokeWidth="1.9" strokeLinecap="round" />
            <line
              x1="40"
              y1="40"
              x2="40"
              y2="25.5"
              stroke="#38BDF8"
              strokeWidth="1.1"
              strokeLinecap="round"
              style={animate ? { animation: 'spin 3s linear infinite', transformOrigin: '40px 40px' } : undefined}
            />
            <circle cx="40" cy="40" r="2.2" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="0.7" />

            {/* Sapphire Crystal Gloss Arc */}
            <path d="M27 33a14 14 0 0 1 18-7" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.52" />
            <path d="M15 20l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.4s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'fresh_socks_pink':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`fsp-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#FF75B5" stopOpacity="0.48" />
                <stop offset="60%" stopColor="#F43F5E" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#831843" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`fsp-back-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="55%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#BE185D" />
              </linearGradient>
              <linearGradient id={`fsp-front-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F7" />
                <stop offset="40%" stopColor="#FF85C0" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`fsp-heart-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF5F7" />
                <stop offset="35%" stopColor="#FF4D79" />
                <stop offset="100%" stopColor="#BE123C" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="41" r="34" fill={`url(#fsp-halo-${uid})`} />

            {/* Ground Shadow */}
            <ellipse cx="40" cy="68.5" rx="24" ry="4.5" fill="#500724" opacity="0.42" />

            {/* Back Cute Pink Sock (Tilted Right) */}
            <g transform="translate(4, -2) rotate(14 44 42)">
              <path
                d="M35 15h17v25c0 4.5 2 6.8 6 8.5 5 2 7.5 6 6.2 10.5-1.3 4.3-6.5 6.2-12 4.3l-12.5-4.5C35.2 57 33 53 33 47V18c0-1.7 1-3 2-3z"
                fill={`url(#fsp-back-${uid})`}
                stroke="#FDF2F8"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Ribbed Cuff & White/Rose Stripes */}
              <rect x="33" y="13.5" width="21" height="8" rx="3" fill="#FDF2F8" stroke="#F472B6" strokeWidth="0.9" />
              <rect x="34" y="16" width="19" height="2" rx="1" fill="#F472B6" />
              <rect x="34" y="19" width="19" height="1.5" rx="0.8" fill="#FB7185" />
              {/* Toe & Heel Patch */}
              <path d="M55.5 48.2c4.5 1.8 7 5.5 5.8 9.6-.8 2.8-3.8 4.4-7.4 4.2-2.2-3.5-1.4-9.8 1.6-13.8z" fill="#FFF1F7" opacity="0.9" />
              <path d="M33.2 44.5c4 0 6.8 2.8 6.8 6.5 0 3-2 5.4-4.8 6.2-1.5-2.6-2.2-6-2-12.7z" fill="#FBCFE8" opacity="0.85" />
            </g>

            {/* Front Hero Pink Fresh Sock (Tilted Left) */}
            <g transform="rotate(-11 36 42)">
              <path
                d="M23 16h18.5v25.5c0 4.5 2 7 6.2 8.8 5.2 2.1 7.8 6.3 6.3 11-1.5 4.6-6.8 6.6-12.5 4.5l-13.2-4.8C23.4 59.2 21 55 21 48.5V18.5c0-1.5 1-2.5 2-2.5z"
                fill={`url(#fsp-front-${uid})`}
                stroke="#FFF5F7"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Plush Ribbed Cuff */}
              <rect x="20.5" y="13.5" width="22" height="9.2" rx="3.4" fill="#FFFFFF" stroke="#FF85C0" strokeWidth="1" />
              <rect x="21.5" y="16.2" width="20" height="2.2" rx="1" fill="#FF4D8D" />
              <rect x="21.5" y="19.5" width="20" height="1.8" rx="0.9" fill="#F43F5E" />
              {/* Soft Specular Highlight along Shin */}
              <path d="M25.5 26v21" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
              {/* Cute Heel & Toe Cream/Pink Patches */}
              <path d="M21 46c4.2 0 7.2 3 7.2 6.8 0 3.2-2.2 5.8-5.2 6.6-1.5-2.8-2.2-6.4-2-13.4z" fill="#FCE7F3" />
              <path d="M44.8 49.4c4.8 1.9 7.5 5.8 6.2 10.2-1 3.1-4.2 4.9-8 4.6-2.4-3.7-1.6-10.5 1.8-14.8z" fill="#FFFFFF" opacity="0.92" />

              {/* Satin Pink Bow on Cuff */}
              <g transform="translate(23, 18)">
                <path d="M0 0L-5-3.5v7zM0 0L5-3.5v7z" fill="#FF2D78" stroke="#FFF1F7" strokeWidth="0.7" strokeLinejoin="round" />
                <circle cx="0" cy="0" r="1.8" fill="#FFF1F7" />
              </g>

              {/* Glossy 3D Love Heart Crest on Front Sock */}
              <g transform="translate(32.5, 36.5)" className={animate ? 'heart-bounce' : ''} style={{ transformOrigin: '0px 0px' }}>
                <path
                  d="M0 6.5S-7.2 1.8-7.2-2.6c0-2.5 2-4.4 4.3-4.4 1.4 0 2.4.7 2.9 1.6.5-.9 1.5-1.6 2.9-1.6 2.3 0 4.3 1.9 4.3 4.4C7.2 1.8 0 6.5 0 6.5z"
                  fill={`url(#fsp-heart-${uid})`}
                  stroke="#FFFFFF"
                  strokeWidth="1.1"
                />
                <ellipse cx="-2.4" cy="-3.2" rx="1.6" ry="0.9" transform="rotate(-25 -2.4 -3.2)" fill="#FFFFFF" opacity="0.8" />
              </g>
            </g>

            {/* Floating Rising Pink Hearts */}
            <g className={animate ? 'nz-gift-rise' : ''} style={{ transformOrigin: '16px 26px' }}>
              <path
                d="M15 26s-3.5-2.3-3.5-4.4c0-1.2.9-2.1 2-2.1.7 0 1.2.3 1.5.8.3-.5.8-.8 1.5-.8 1.1 0 2 .9 2 2.1C18.5 23.7 15 26 15 26z"
                fill="#FF4D8D"
                stroke="#FFF1F7"
                strokeWidth="0.6"
              />
            </g>
            <g className={animate ? 'nz-gift-rise' : ''} style={{ transformOrigin: '64px 23px', animationDelay: '0.6s' }}>
              <path
                d="M64 23s-3-2-3-3.8c0-1 .8-1.8 1.7-1.8.6 0 1 .3 1.3.7.3-.4.7-.7 1.3-.7.9 0 1.7.8 1.7 1.8 0 1.8-3 3.8-3 3.8z"
                fill="#FB7185"
                stroke="#FFF1F7"
                strokeWidth="0.55"
              />
            </g>

            {/* Sparkles */}
            <path d="M62 12l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="13" cy="56" r="1.9" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.3s infinite' } : undefined} />
          </svg>
        );

      case 'fresh_socks_blue':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`fsb-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
                <stop offset="60%" stopColor="#2563EB" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`fsb-back-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="55%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`fsb-front-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="35%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
              <linearGradient id={`fsb-bolt-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#FACC15" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="41" r="34" fill={`url(#fsb-halo-${uid})`} />

            {/* Ground Shadow */}
            <ellipse cx="40" cy="68.5" rx="24" ry="4.5" fill="#020617" opacity="0.45" />

            {/* Back Royal Blue Sock */}
            <g transform="translate(4, -2) rotate(14 44 42)">
              <path
                d="M35 15h17v25c0 4.5 2 6.8 6 8.5 5 2 7.5 6 6.2 10.5-1.3 4.3-6.5 6.2-12 4.3l-12.5-4.5C35.2 57 33 53 33 47V18c0-1.7 1-3 2-3z"
                fill={`url(#fsb-back-${uid})`}
                stroke="#BAE6FD"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <rect x="33" y="13.5" width="21" height="8" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />
              <rect x="34" y="16" width="19" height="1.9" rx="0.9" fill="#FFFFFF" />
              <rect x="34" y="19" width="19" height="1.6" rx="0.8" fill="#38BDF8" />
              <path d="M55.5 48.2c4.5 1.8 7 5.5 5.8 9.6-.8 2.8-3.8 4.4-7.4 4.2-2.2-3.5-1.4-9.8 1.6-13.8z" fill="#0F172A" opacity="0.86" />
              <path d="M33.2 44.5c4 0 6.8 2.8 6.8 6.5 0 3-2 5.4-4.8 6.2-1.5-2.6-2.2-6-2-12.7z" fill="#1E293B" opacity="0.86" />
            </g>

            {/* Front Cool Electric Blue Fresh Sock */}
            <g transform="rotate(-11 36 42)">
              <path
                d="M23 16h18.5v25.5c0 4.5 2 7 6.2 8.8 5.2 2.1 7.8 6.3 6.3 11-1.5 4.6-6.8 6.6-12.5 4.5l-13.2-4.8C23.4 59.2 21 55 21 48.5V18.5c0-1.5 1-2.5 2-2.5z"
                fill={`url(#fsb-front-${uid})`}
                stroke="#E0F2FE"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Dark Navy & Cyan Varsity Ribbed Cuff */}
              <rect x="20.5" y="13.5" width="22" height="9.2" rx="3.4" fill="#0F172A" stroke="#7DD3FC" strokeWidth="1" />
              <rect x="21.5" y="16" width="20" height="2" rx="1" fill="#38BDF8" />
              <rect x="21.5" y="19.3" width="20" height="1.8" rx="0.9" fill="#FFFFFF" />
              {/* Specular Gloss Line */}
              <path d="M25.5 26v21" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
              {/* Armored Heel & Toe Panels */}
              <path d="M21 46c4.2 0 7.2 3 7.2 6.8 0 3.2-2.2 5.8-5.2 6.6-1.5-2.8-2.2-6.4-2-13.4z" fill="#0F172A" opacity="0.88" />
              <path d="M44.8 49.4c4.8 1.9 7.5 5.8 6.2 10.2-1 3.1-4.2 4.9-8 4.6-2.4-3.7-1.6-10.5 1.8-14.8z" fill="#0F172A" opacity="0.9" />

              {/* Stitched 3D Lightning Bolt Badge */}
              <g transform="translate(32, 36.5)">
                <circle cx="0" cy="0" r="6.8" fill="#0F172A" stroke="#7DD3FC" strokeWidth="1.1" />
                <path
                  d="M1-4.6L-3.2.5h3L-1 4.8 3.6-.5H.5z"
                  fill={`url(#fsb-bolt-${uid})`}
                  stroke="#FFFFFF"
                  strokeWidth="0.6"
                  strokeLinejoin="round"
                />
              </g>
            </g>

            {/* Cool Icy Stars & Sparkles */}
            <path d="M16 17l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M64 16l1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4 3-1.4z" fill="#FACC15" style={animate ? { animation: 'twinkle 1.5s ease-in-out 0.35s infinite' } : undefined} />
            <circle cx="67" cy="54" r="2" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.8s ease-in-out 0.6s infinite' } : undefined} />
          </svg>
        );

      case 'fresh_socks_spiderman':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`spms-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.46" />
                <stop offset="58%" stopColor="#2563EB" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`spms-blue-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`spms-red-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FCA5A5" />
                <stop offset="32%" stopColor="#EF4444" />
                <stop offset="100%" stopColor="#991B1B" />
              </linearGradient>
              <radialGradient id={`spms-mask-${uid}`} cx="38%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#FF7575" />
                <stop offset="48%" stopColor="#DC2626" />
                <stop offset="100%" stopColor="#7F1D1D" />
              </radialGradient>
            </defs>
            <circle cx="40" cy="41" r="34" fill={`url(#spms-halo-${uid})`} />

            {/* Shooting Web Strands */}
            <g stroke="#F8FAFC" strokeWidth="1.25" strokeLinecap="round" fill="none" className={animate ? 'nz-spider-webshoot' : ''}>
              <path d="M19 25L6 14" />
              <path d="M58 24L73 14" />
              <path d="M16 36L5 34" />
            </g>

            {/* Ground Shadow */}
            <ellipse cx="40" cy="69" rx="24" ry="4.4" fill="#020617" opacity="0.48" />

            {/* Back Royal Blue Spider-Man Fresh Sock */}
            <g transform="translate(5, -2) rotate(14 44 42)">
              <path
                d="M35 15h17v25c0 4.5 2 6.8 6 8.5 5 2 7.5 6 6.2 10.5-1.3 4.3-6.5 6.2-12 4.3l-12.5-4.5C35.2 57 33 53 33 47V18c0-1.7 1-3 2-3z"
                fill={`url(#spms-blue-${uid})`}
                stroke="#93C5FD"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <rect x="33" y="13.5" width="21" height="8" rx="3" fill="#DC2626" stroke="#FCA5A5" strokeWidth="0.9" />
              <rect x="34" y="16" width="19" height="1.8" rx="0.9" fill="#FFFFFF" />
              <rect x="34" y="19" width="19" height="1.6" rx="0.8" fill="#1D4ED8" />
              <path d="M55.5 48.2c4.5 1.8 7 5.5 5.8 9.6-.8 2.8-3.8 4.4-7.4 4.2-2.2-3.5-1.4-9.8 1.6-13.8z" fill="#DC2626" />
            </g>

            {/* Front Crimson Red & Blue Spider-Man Fresh Sock */}
            <g transform="rotate(-11 36 42)">
              <path
                d="M23 16h18.5v25.5c0 4.5 2 7 6.2 8.8 5.2 2.1 7.8 6.3 6.3 11-1.5 4.6-6.8 6.6-12.5 4.5l-13.2-4.8C23.4 59.2 21 55 21 48.5V18.5c0-1.5 1-2.5 2-2.5z"
                fill={`url(#spms-red-${uid})`}
                stroke="#FCA5A5"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Knit Web Lines across Front Sock */}
              <g stroke="#450A0A" strokeWidth="0.85" fill="none" opacity="0.65">
                <path d="M22 28h19M22 36h19M22 44h21M29 22v35M36 22v36" />
              </g>
              {/* Blue & White Varsity Cuff */}
              <rect x="20.5" y="13.5" width="22" height="9.2" rx="3.4" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
              <rect x="21.5" y="16" width="20" height="2" rx="1" fill="#EF4444" />
              <rect x="21.5" y="19.3" width="20" height="1.8" rx="0.9" fill="#FFFFFF" />
              {/* Blue Heel & Toe Accents */}
              <path d="M21 46c4.2 0 7.2 3 7.2 6.8 0 3.2-2.2 5.8-5.2 6.6-1.5-2.8-2.2-6.4-2-13.4z" fill="#1E40AF" />
              <path d="M44.8 49.4c4.8 1.9 7.5 5.8 6.2 10.2-1 3.1-4.2 4.9-8 4.6-2.4-3.7-1.6-10.5 1.8-14.8z" fill="#1D4ED8" />

              {/* 3D Spider-Man Mask Emblem on Front Sock */}
              <g transform="translate(32, 37)">
                <path
                  d="M0-7.5c4.4 0 7.2 3.1 7.2 7.5 0 4.8-3.3 9.1-7.2 10.1-3.9-1-7.2-5.3-7.2-10.1 0-4.4 2.8-7.5 7.2-7.5z"
                  fill={`url(#spms-mask-${uid})`}
                  stroke="#0F172A"
                  strokeWidth="1"
                />
                <path d="M-5.4-1.6c2-1 4.2.5 5 2.7-1.6 1.6-4 1.3-5-2.7z" fill="#FFFFFF" stroke="#09090B" strokeWidth="0.8" />
                <path d="M5.4-1.6c-2-1-4.2.5-5 2.7 1.6 1.6 4 1.3 5-2.7z" fill="#FFFFFF" stroke="#09090B" strokeWidth="0.8" />
              </g>
            </g>

            {/* Dangling Mini-Spider on Silk Thread */}
            <g className={animate ? 'nz-spider-swing' : ''}>
              <line x1="65" y1="6" x2="65" y2="25" stroke="#F8FAFC" strokeWidth="1.1" strokeDasharray="2 1" className={animate ? 'nz-spider-thread' : ''} />
              <g transform="translate(65, 25)" className={animate ? 'nz-spider-drop' : ''}>
                <g className={animate ? 'nz-spider-legs' : ''} style={{ transformOrigin: '0px 0px' }}>
                  <path d="M-2-1L-5.5-3.5M-2.2.4L-6 .5M-2 1.8L-5 4.2M2-1L5.5-3.5M2.2.4L6 .5M2 1.8L5 4.2" stroke="#09090B" strokeWidth="1.1" strokeLinecap="round" />
                </g>
                <ellipse cx="0" cy="-1.2" rx="2.6" ry="3.1" fill="#0F172A" stroke="#EF4444" strokeWidth="0.8" />
                <circle cx="0" cy="2.2" r="1.6" fill="#1D4ED8" />
              </g>
            </g>
          </svg>
        );

      case 'spidergwen':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`gwn-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.5" />
                <stop offset="58%" stopColor="#EC4899" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#500724" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`gwn-back-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F7" />
                <stop offset="55%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`gwn-front-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="58%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
              <linearGradient id={`gwn-pink-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FF85C0" />
                <stop offset="55%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
              <linearGradient id={`gwn-eye-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#FDF2F8" />
                <stop offset="100%" stopColor="#67E8F9" />
              </linearGradient>
            </defs>
            <circle cx="40" cy="41" r="34" fill={`url(#gwn-halo-${uid})`} />

            {/* Animated Shooting White & Pink Silk Web Strands */}
            <g stroke="#FDF2F8" strokeWidth="1.25" strokeLinecap="round" fill="none" className={animate ? 'nz-spider-webshoot' : ''}>
              <path d="M19 25L6 14" />
              <path d="M58 24L73 14" />
              <path d="M16 36L5 34" />
            </g>

            {/* Ground Shadow */}
            <ellipse cx="40" cy="69" rx="24" ry="4.4" fill="#500724" opacity="0.44" />

            {/* Back Hot-Pink & White Spider-Gwen Fresh Sock */}
            <g transform="translate(5, -2) rotate(14 44 42)">
              <path
                d="M35 15h17v25c0 4.5 2 6.8 6 8.5 5 2 7.5 6 6.2 10.5-1.3 4.3-6.5 6.2-12 4.3l-12.5-4.5C35.2 57 33 53 33 47V18c0-1.7 1-3 2-3z"
                fill={`url(#gwn-back-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Back Sock Web Knit */}
              <g stroke="#9D174D" strokeWidth="0.75" fill="none" opacity="0.42">
                <path d="M35 28h17M35 36h17M43 22v32" />
              </g>
              {/* Hot Pink & Cyan Cuff */}
              <rect x="33" y="13.5" width="21" height="8" rx="3" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.9" />
              <rect x="34" y="16" width="19" height="1.8" rx="0.9" fill="#FFFFFF" />
              <rect x="34" y="19" width="19" height="1.6" rx="0.8" fill="#22D3EE" />
              {/* Cyan/Pink Toe & Heel */}
              <path d="M55.5 48.2c4.5 1.8 7 5.5 5.8 9.6-.8 2.8-3.8 4.4-7.4 4.2-2.2-3.5-1.4-9.8 1.6-13.8z" fill="#EC4899" />
              <path d="M33.2 44.5c4 0 6.8 2.8 6.8 6.5 0 3-2 5.4-4.8 6.2-1.5-2.6-2.2-6-2-12.7z" fill="#22D3EE" opacity="0.82" />
            </g>

            {/* Front White & Pink Spider-Gwen Fresh Sock */}
            <g transform="rotate(-11 36 42)">
              <path
                d="M23 16h18.5v25.5c0 4.5 2 7 6.2 8.8 5.2 2.1 7.8 6.3 6.3 11-1.5 4.6-6.8 6.6-12.5 4.5l-13.2-4.8C23.4 59.2 21 55 21 48.5V18.5c0-1.5 1-2.5 2-2.5z"
                fill={`url(#gwn-front-${uid})`}
                stroke="#F472B6"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              {/* Soft Pink Spider-Web Knit on Front White Sock */}
              <g stroke="#EC4899" strokeWidth="0.85" fill="none" opacity="0.48">
                <path d="M22 28h19M22 36h19M22 44h21M29 22v35M36 22v36" />
              </g>
              {/* Iconic Gwen Hooded Pink/White/Cyan Ribbed Cuff */}
              <rect x="20.5" y="13.5" width="22" height="9.2" rx="3.4" fill={`url(#gwn-pink-${uid})`} stroke="#FFFFFF" strokeWidth="1" />
              <rect x="21.5" y="16" width="20" height="2" rx="1" fill="#FFFFFF" />
              <rect x="21.5" y="19.3" width="20" height="1.8" rx="0.9" fill="#22D3EE" />
              {/* Specular Highlight */}
              <path d="M24.8 25.5v19" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              {/* Hot Pink Heel & Cyan-Trimmed Pink Toe */}
              <path d="M21 46c4.2 0 7.2 3 7.2 6.8 0 3.2-2.2 5.8-5.2 6.6-1.5-2.8-2.2-6.4-2-13.4z" fill="#EC4899" />
              <path d="M44.8 49.4c4.8 1.9 7.5 5.8 6.2 10.2-1 3.1-4.2 4.9-8 4.6-2.4-3.7-1.6-10.5 1.8-14.8z" fill="#EC4899" stroke="#22D3EE" strokeWidth="0.9" />

              {/* 3D Spider-Gwen Hooded Mask Medallion on Front Sock */}
              <g transform="translate(32, 37)">
                {/* Pink Outer Hood Rim */}
                <path
                  d="M0-8.4c5.1 0 8.2 3.6 8.2 8.4 0 5.1-3.6 9.5-8.2 10.7C-4.6 9.5-8.2 5.1-8.2 0c0-4.8 3.1-8.4 8.2-8.4z"
                  fill={`url(#gwn-pink-${uid})`}
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
                {/* White Inner Mask Face */}
                <path
                  d="M0-6.2c3.7 0 6 2.7 6 6.3 0 3.9-2.6 7.3-6 8.2-3.4-.9-6-4.3-6-8.2 0-3.6 2.3-6.3 6-6.3z"
                  fill="#FFFFFF"
                />
                {/* Pink-Rimmed Cyan/White Spider-Gwen Lenses */}
                <path d="M-4.6-1.3c1.6-.9 3.6.4 4.3 2.4-1.3 1.4-3.4 1.1-4.3-2.4z" fill="#EC4899" />
                <path d="M-4-1c1.3-.6 2.8.4 3.3 1.9-1 1-2.6.8-3.3-1.9z" fill={`url(#gwn-eye-${uid})`} />
                <path d="M4.6-1.3c-1.6-.9-3.6.4-4.3 2.4 1.3 1.4 3.4 1.1 4.3-2.4z" fill="#EC4899" />
                <path d="M4-1c-1.3-.6-2.8.4-3.3 1.9 1 1 2.6.8 3.3-1.9z" fill={`url(#gwn-eye-${uid})`} />
              </g>
            </g>

            {/* Dangling Pink Spider-Gwen Spider on Silk Thread */}
            <g className={animate ? 'nz-spider-swing' : ''}>
              <line x1="65" y1="6" x2="65" y2="24" stroke="#FDF2F8" strokeWidth="1.1" strokeDasharray="2 1" className={animate ? 'nz-spider-thread' : ''} />
              <g transform="translate(65, 24)" className={animate ? 'nz-spider-drop' : ''}>
                <g className={animate ? 'nz-spider-legs' : ''} style={{ transformOrigin: '0px 0px' }}>
                  <path d="M-2-1L-5.5-3.5M-2.2.4L-6 .5M-2 1.8L-5 4.2M2-1L5.5-3.5M2.2.4L6 .5M2 1.8L5 4.2" stroke="#831843" strokeWidth="1.1" strokeLinecap="round" />
                </g>
                <ellipse cx="0" cy="-1.2" rx="2.6" ry="3.1" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.8" />
                <circle cx="0" cy="2.2" r="1.6" fill="#22D3EE" />
              </g>
            </g>

            {/* Sparkles */}
            <path d="M13 13l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#67E8F9" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="68" cy="59" r="1.9" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.4s infinite' } : undefined} />
          </svg>
        );

      case 'motor_cowo':
      case 'tas_cowo':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-bag-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`tcw-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.46" />
                <stop offset="56%" stopColor="#1D4ED8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`tcw-strap-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="45%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`tcw-shell-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="38%" stopColor="#1E293B" />
                <stop offset="78%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`tcw-flap-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="34%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#090D16" />
              </linearGradient>
              <linearGradient id={`tcw-gusset-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="55%" stopColor="#091124" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`tcw-metal-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="35%" stopColor="#94A3B8" />
                <stop offset="75%" stopColor="#334155" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
              <linearGradient id={`tcw-cobalt-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7DD3FC" />
                <stop offset="50%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`tcw-sheen-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="48%" stopColor="#E0F2FE" stopOpacity="0.28" />
                <stop offset="54%" stopColor="#FFFFFF" stopOpacity="0.46" />
                <stop offset="62%" stopColor="#38BDF8" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <pattern id={`tcw-carbon-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
                <rect width="6" height="6" fill="transparent" />
                <path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#94A3B8" fillOpacity="0.1" />
                <path d="M3 0h3v3H3zM0 3h3v3H0z" fill="#020617" fillOpacity="0.24" />
              </pattern>
              <clipPath id={`tcw-clip-${uid}`}>
                <path d="M16 25 Q16 20 22 20 L51 20 Q56 20 58 24 L62 29 L62 60 Q62 65 56 66 L21 66 Q16 66 16 60 Z" />
              </clipPath>
            </defs>

            <circle cx="40" cy="42" r="35" fill={`url(#tcw-halo-${uid})`} />

            {/* Soft Ground Shadow with Cobalt Rim */}
            <ellipse cx="40" cy="70.5" rx="23" ry="4.5" fill="#020617" opacity="0.65" />
            <ellipse cx="40" cy="70" rx="16" ry="2.2" fill="#38BDF8" opacity="0.22" />

            {/* 3D Crossbody Padded Webbing Strap */}
            <path
              d="M21 24 C20 6, 56 6, 58 26"
              fill="none"
              stroke={`url(#tcw-strap-${uid})`}
              strokeWidth="5.4"
              strokeLinecap="round"
            />
            <path
              d="M21 24 C20 6, 56 6, 58 26"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="0.9"
              strokeDasharray="2 2.2"
              opacity="0.65"
            />
            {/* Top Padded Shoulder Pad */}
            <path
              d="M29 10.5 Q39 7.5 49 10.5"
              fill="none"
              stroke="#0F172A"
              strokeWidth="7.4"
              strokeLinecap="round"
            />
            <path
              d="M30 10.2 Q39 7.8 48 10.2"
              fill="none"
              stroke="#64748B"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* 3D Side Gusset Depth Panel */}
            <path
              d="M52 21 L61 25 Q64 26.8 64 31 L63 59 Q63 64 57 65.5 L51 66 Z"
              fill={`url(#tcw-gusset-${uid})`}
              stroke="#1E293B"
              strokeWidth="1"
            />
            {/* Cobalt Gusset Piping & Compression Strap */}
            <path d="M55 24 L61 27 L61 59 Q61 62 56 63.5" fill="none" stroke="#38BDF8" strokeWidth="1.1" opacity="0.82" />
            <rect x="55" y="42" width="8.5" height="3.2" rx="1" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.75" />

            {/* Left & Right Titanium Strap Hardware Mounts */}
            <rect x="13.5" y="24.5" width="5.5" height="6.5" rx="1.6" fill={`url(#tcw-metal-${uid})`} stroke="#0F172A" strokeWidth="0.8" />
            <rect x="57" y="25.5" width="5.2" height="6" rx="1.6" fill={`url(#tcw-metal-${uid})`} stroke="#0F172A" strokeWidth="0.8" />

            {/* Main Structured Carbon-Fiber Front Body */}
            <path
              d="M16 25 Q16 20 22 20 L51 20 Q56 20 56 26 L56 60 Q56 66 50 66 L22 66 Q16 66 16 60 Z"
              fill={`url(#tcw-shell-${uid})`}
              stroke="#334155"
              strokeWidth="1.15"
            />
            <path
              d="M16 25 Q16 20 22 20 L51 20 Q56 20 56 26 L56 60 Q56 66 50 66 L22 66 Q16 66 16 60 Z"
              fill={`url(#tcw-carbon-${uid})`}
            />

            {/* Molded Bottom Armor Base */}
            <path
              d="M16 57.5 Q36 60 56 57.5 L56 61 Q56 66 50 66 L22 66 Q16 66 16 61 Z"
              fill="#020617"
              opacity="0.78"
            />
            <path d="M18 60.5 Q36 62.6 54 60.5" fill="none" stroke="#38BDF8" strokeWidth="1.05" opacity="0.7" />

            {/* Recessed Front Pocket & Waterproof Tech Zipper */}
            <path
              d="M20 48 L52 46 L52 57 Q52 60 48.5 60 L23.5 60 Q20 60 20 57 Z"
              fill="#090D16"
              stroke="#1E293B"
              strokeWidth="0.9"
            />
            <path d="M21.5 50.5 L50.5 48.8" stroke="#475569" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M21.5 50.5 L50.5 48.8" stroke="#CBD5E1" strokeWidth="1.1" strokeDasharray="1.4 1.3" />

            {/* Drop Shadow Cast Under Storm Flap */}
            <path
              d="M16.5 42.5 Q36 48.5 55.5 42.5 L55.5 46 Q36 52 16.5 46 Z"
              fill="#020617"
              opacity="0.72"
            />

            {/* 3D Angled Storm Flap with Beveled Edge */}
            <path
              d="M15.5 24.5 Q15.5 19.5 21 19.5 L51 19.5 Q56.5 19.5 56.5 24.5 L55.8 40.5 Q55.5 43.2 51 44 L36 46.2 L21 44 Q16.2 43.2 15.8 40.5 Z"
              fill={`url(#tcw-flap-${uid})`}
              stroke="#64748B"
              strokeWidth="1.05"
            />
            <path
              d="M15.5 24.5 Q15.5 19.5 21 19.5 L51 19.5 Q56.5 19.5 56.5 24.5 L55.8 40.5 Q55.5 43.2 51 44 L36 46.2 L21 44 Q16.2 43.2 15.8 40.5 Z"
              fill={`url(#tcw-carbon-${uid})`}
            />
            {/* Flap Cobalt Stitching & Rim Specular */}
            <path
              d="M18.2 25 Q18.2 22 21.8 22 L50.2 22 Q53.8 22 53.8 25 L53.2 39.2 Q52.8 41 49.5 41.6 L36 43.5 L22.5 41.6 Q19 41 18.6 39.2 Z"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="0.95"
              opacity="0.78"
            />
            <path d="M22 20.6 L49 20.6" stroke="#E0F2FE" strokeWidth="1.2" strokeLinecap="round" opacity="0.58" />

            {/* Vertical Webbing Strap + Titanium Quick-Release Cobra Buckle */}
            <rect x="32.5" y="21" width="7" height="28" rx="1.2" fill="#090D16" stroke="#334155" strokeWidth="0.7" />
            <path d="M36 22v26" stroke="#38BDF8" strokeWidth="0.85" strokeDasharray="2 1.8" opacity="0.7" />
            <g transform="translate(36, 42)">
              {/* Cobalt Side Release Ears */}
              <rect x="-7.6" y="-2.4" width="15.2" height="4.8" rx="1.4" fill={`url(#tcw-cobalt-${uid})`} stroke="#BAE6FD" strokeWidth="0.65" />
              {/* Brushed Gunmetal Center Clasp */}
              <rect x="-5.4" y="-4.3" width="10.8" height="8.6" rx="1.9" fill={`url(#tcw-metal-${uid})`} stroke="#0F172A" strokeWidth="0.85" />
              <rect x="-3" y="-1.8" width="6" height="3.6" rx="0.9" fill="#0F172A" />
              <circle cx="-3.6" cy="-2.7" r="0.6" fill="#E2E8F0" />
              <circle cx="3.6" cy="-2.7" r="0.6" fill="#E2E8F0" />
            </g>

            {/* Sleek Metallic Shield Crest on Top-Right Flap */}
            <g transform="translate(46.5, 29.5)">
              <polygon points="0,-4 3.6,-1.6 2.6,3 0,4.5 -2.6,3 -3.6,-1.6" fill={`url(#tcw-metal-${uid})`} stroke="#020617" strokeWidth="0.7" />
              <polygon points="0,-2 1.8,-0.7 1.2,1.6 0,2.5 -1.2,1.6 -1.8,-0.7" fill="#38BDF8" />
            </g>

            {/* Swinging 3D Carabiner & Cobalt Tech Tag Charm on Zipper */}
            <g transform="translate(23, 50)" className={animate ? 'nz-gift-charm' : ''}>
              <rect x="-1.6" y="-0.8" width="3.2" height="4.4" rx="1" fill={`url(#tcw-metal-${uid})`} stroke="#0F172A" strokeWidth="0.6" />
              <path d="M-2 3.4 L2 3.4 L2.6 10.5 Q0 12.2 -2.6 10.5 Z" fill={`url(#tcw-cobalt-${uid})`} stroke="#BAE6FD" strokeWidth="0.75" />
              <line x1="0" y1="5.2" x2="0" y2="9.2" stroke="#E0F2FE" strokeWidth="0.9" strokeLinecap="round" />
            </g>

            {/* Animated Diagonal Studio Light Sheen Across Carbon Shell */}
            <g clipPath={`url(#tcw-clip-${uid})`} pointerEvents="none">
              <rect
                x="-12"
                y="14"
                width="20"
                height="58"
                fill={`url(#tcw-sheen-${uid})`}
                className={animate ? 'nz-bag-sheen' : ''}
              />
            </g>

            {/* Cool Sparkle Accents */}
            <path d="M66 15l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <circle cx="11" cy="39" r="1.7" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.7s ease-in-out 0.45s infinite' } : undefined} />
          </svg>
        );

      case 'motor_cewe':
      case 'tas_cewe':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-bag-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`tce-halo-${uid}`} cx="50%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#F472B6" stopOpacity="0.5" />
                <stop offset="56%" stopColor="#FBCFE8" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#500724" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`tce-leather-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#FFF5FA" />
                <stop offset="32%" stopColor="#FBCFE8" />
                <stop offset="72%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </linearGradient>
              <linearGradient id={`tce-flap-${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="28%" stopColor="#FCE7F3" />
                <stop offset="76%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient id={`tce-gusset-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F472B6" />
                <stop offset="55%" stopColor="#DB2777" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
              <linearGradient id={`tce-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="38%" stopColor="#FDE047" />
                <stop offset="75%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <radialGradient id={`tce-pearl-${uid}`} cx="32%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="58%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#F472B6" />
              </radialGradient>
              <linearGradient id={`tce-ribbon-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="45%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
              <linearGradient id={`tce-sheen-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.46" />
                <stop offset="58%" stopColor="#FCE7F3" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <pattern id={`tce-quilt-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 5 L5 0 L10 5 L5 10 Z" fill="none" stroke="#BE185D" strokeWidth="0.7" strokeOpacity="0.28" />
                <path d="M0.6 5.6 L5.6 0.6 M5.6 10.6 L10.6 5.6" fill="none" stroke="#FFFFFF" strokeWidth="0.6" strokeOpacity="0.52" />
                <circle cx="5" cy="0" r="0.65" fill="#FEF08A" fillOpacity="0.7" />
                <circle cx="0" cy="5" r="0.65" fill="#FEF08A" fillOpacity="0.7" />
              </pattern>
              <clipPath id={`tce-bodyclip-${uid}`}>
                <path d="M18 27 Q18 23 23 23 L50 23 Q55 23 55 27 L57 59 Q57 65 50 65 L22 65 Q15 65 16 59 Z" />
              </clipPath>
              <clipPath id={`tce-flapclip-${uid}`}>
                <path d="M17 26 Q17 22 22 22 L51 22 Q56 22 56 26 L56.5 39.5 Q56.5 44 49 45.2 L36 47 L23 45.2 Q16 44 16.5 39.5 Z" />
              </clipPath>
            </defs>

            <circle cx="40" cy="42" r="35" fill={`url(#tce-halo-${uid})`} />

            {/* Soft Blush Ground Shadow */}
            <ellipse cx="39.5" cy="70.5" rx="23" ry="4.4" fill="#831843" opacity="0.44" />
            <ellipse cx="39.5" cy="70" rx="15" ry="2.1" fill="#F9A8D4" opacity="0.34" />

            {/* Draping 3D Shaded Pearl Chain Strap */}
            <g>
              <circle cx="15" cy="30" r="2.1" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="12.2" cy="34.5" r="2.2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="10.8" cy="39.8" r="2.2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="11.2" cy="45.2" r="2.2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="12.8" cy="50.4" r="2.1" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="15.4" cy="54.8" r="2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="60.5" cy="29.5" r="2.1" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="63.5" cy="34.2" r="2.2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="64.8" cy="39.6" r="2.2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="64.2" cy="45" r="2.1" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <circle cx="61.8" cy="49.8" r="2" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
            </g>

            {/* Curved 3D Leather Top Handle */}
            <path
              d="M25.5 24 C25.5 8.5, 47.5 8.5, 47.5 24"
              fill="none"
              stroke={`url(#tce-leather-${uid})`}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M27.5 22 C27.8 10.8, 45.2 10.8, 45.5 22"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Gold Handle Rings */}
            <circle cx="25.5" cy="23.5" r="2.4" fill="none" stroke={`url(#tce-gold-${uid})`} strokeWidth="1.6" />
            <circle cx="47.5" cy="23.5" r="2.4" fill="none" stroke={`url(#tce-gold-${uid})`} strokeWidth="1.6" />

            {/* Brushed Gold Base Protective Feet */}
            <ellipse cx="22" cy="66" rx="2.8" ry="1.4" fill={`url(#tce-gold-${uid})`} />
            <ellipse cx="51" cy="66" rx="2.8" ry="1.4" fill={`url(#tce-gold-${uid})`} />

            {/* 3D Side Accordion Gusset Depth */}
            <path
              d="M52 24 L59.5 27.5 Q62.5 29 62.5 34 L62 58.5 Q62 63.5 55.5 64.8 L51 65 Z"
              fill={`url(#tce-gusset-${uid})`}
              stroke="#FDF2F8"
              strokeWidth="0.9"
            />
            <path d="M56 27 Q59.5 42 58 62.5" fill="none" stroke="#9D174D" strokeWidth="1.2" opacity="0.55" />

            {/* Main Structured Quilted Front Leather Body */}
            <path
              d="M18 27 Q18 23 23 23 L50 23 Q55 23 55 27 L57 59 Q57 65 50 65 L22 65 Q15 65 16 59 Z"
              fill={`url(#tce-leather-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.25"
            />
            <g clipPath={`url(#tce-bodyclip-${uid})`}>
              <rect x="14" y="22" width="46" height="45" fill={`url(#tce-quilt-${uid})`} />
            </g>

            {/* Drop Shadow Beneath Top Flap */}
            <path
              d="M16.5 43 Q36 49.5 56 43 L56 46.5 Q36 53 16.5 46.5 Z"
              fill="#831843"
              opacity="0.34"
            />

            {/* 3D Curved Quilted Front Flap */}
            <path
              d="M17 26 Q17 22 22 22 L51 22 Q56 22 56 26 L56.5 39.5 Q56.5 44 49 45.2 L36 47 L23 45.2 Q16 44 16.5 39.5 Z"
              fill={`url(#tce-flap-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.25"
            />
            <g clipPath={`url(#tce-flapclip-${uid})`}>
              <rect x="15" y="21" width="44" height="28" fill={`url(#tce-quilt-${uid})`} />
            </g>
            {/* Flap Piping Highlight */}
            <path
              d="M18.5 39.5 Q18.5 42.3 23.5 43.2 L36 45 L48.5 43.2 Q54 42.3 54.2 39.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.95"
              opacity="0.72"
            />

            {/* 3D Brushed Gold Heart Turn-Lock Clasp */}
            <g transform="translate(36, 44.5)">
              <rect x="-5.4" y="-3.8" width="10.8" height="7.6" rx="3.4" fill={`url(#tce-gold-${uid})`} stroke="#92400E" strokeWidth="0.75" />
              <path
                d="M0 3.2s-3.6-2.3-3.6-4.4c0-1.2.95-2.1 2.1-2.1.72 0 1.25.4 1.5.95.25-.55.78-.95 1.5-.95 1.15 0 2.1.9 2.1 2.1C3.6.9 0 3.2 0 3.2z"
                fill={`url(#tce-gold-${uid})`}
                stroke="#FFFBEB"
                strokeWidth="0.75"
              />
              <circle cx="0" cy="-0.4" r="1.2" fill="#FFFFFF" />
            </g>

            {/* Tied Satin Bow Ribbon on Left Handle Lug */}
            <g transform="translate(24, 24)" className={animate ? 'nz-gift-ribbon' : ''}>
              <path d="M-1 0 C-7.5 -4.5, -9 3, -1 1.5 Z" fill={`url(#tce-ribbon-${uid})`} stroke="#FFF1F2" strokeWidth="0.75" />
              <path d="M1 0 C7.5 -4.5, 9 3, 1 1.5 Z" fill={`url(#tce-ribbon-${uid})`} stroke="#FFF1F2" strokeWidth="0.75" />
              <path d="M-1 1.2 L-5.2 10.2 L-2.4 8.8 L-0.4 10.6 Z" fill="#FB7185" stroke="#FFF1F2" strokeWidth="0.6" />
              <path d="M1 1.2 L4.5 9.8 L2 8.4 L0.2 10 Z" fill="#F43F5E" stroke="#FFF1F2" strokeWidth="0.6" />
              <circle cx="0" cy="0.6" r="2.1" fill="#FFE4E6" stroke="#E11D48" strokeWidth="0.75" />
            </g>

            {/* Independently Swinging 3D Pearl & Pink Heart Charm */}
            <g transform="translate(56.5, 28)" className={animate ? 'nz-gift-charm' : ''}>
              <line x1="0" y1="0" x2="0" y2="6.5" stroke={`url(#tce-gold-${uid})`} strokeWidth="1.25" />
              <circle cx="0" cy="4.2" r="1.8" fill={`url(#tce-pearl-${uid})`} stroke="#F9A8D4" strokeWidth="0.5" />
              <path
                d="M0 13.8s-4.5-2.9-4.5-5.6c0-1.5 1.2-2.6 2.6-2.6.9 0 1.55.48 1.9 1.15.35-.67 1-1.15 1.9-1.15 1.4 0 2.6 1.1 2.6 2.6C4.5 10.9 0 13.8 0 13.8z"
                fill="#FF4D8D"
                stroke="#FFF1F2"
                strokeWidth="0.9"
              />
              <circle cx="-1.5" cy="7.8" r="0.9" fill="#FFFFFF" opacity="0.85" />
            </g>

            {/* Animated Glossy Calfskin Light Sweep */}
            <g clipPath={`url(#tce-bodyclip-${uid})`} pointerEvents="none">
              <rect
                x="-12"
                y="18"
                width="19"
                height="52"
                fill={`url(#tce-sheen-${uid})`}
                className={animate ? 'nz-bag-sheen' : ''}
              />
            </g>

            {/* Floating Cute Love Heart & Twinkle Sparkles */}
            <path
              d="M15 18.5s-3.2-2.1-3.2-4.1c0-1.15.9-2 1.9-2 .65 0 1.15.35 1.3.8.15-.45.65-.8 1.3-.8 1 0 1.9.85 1.9 2 0 2-3.2 4.1-3.2 4.1z"
              fill="#FF4D8D"
              stroke="#FFF1F2"
              strokeWidth="0.55"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path d="M67 16l1.2 2.5 2.5 1.2-2.5 1.2-1.2 2.5-1.2-2.5-2.5-1.2 2.5-1.2z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.35s ease-in-out infinite' } : undefined} />
            <circle cx="69" cy="57" r="1.7" fill="#FBCFE8" style={animate ? { animation: 'twinkle 1.65s ease-in-out 0.4s infinite' } : undefined} />
          </svg>
        );

      case 'eskrim_cewe':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`icw-halo-${uid}`} cx="50%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#FB7185" stopOpacity="0.5" />
                <stop offset="58%" stopColor="#FBCFE8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#500724" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`icw-cone-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <radialGradient id={`icw-scoop1-${uid}`} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="48%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </radialGradient>
              <radialGradient id={`icw-scoop2-${uid}`} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#F472B6" />
              </radialGradient>
            </defs>
            <circle cx="40" cy="40" r="34" fill={`url(#icw-halo-${uid})`} />
            <ellipse cx="40" cy="72" rx="16" ry="3.8" fill="#831843" opacity="0.4" />

            <g className={animate ? 'nz-gift-bob' : ''}>
              {/* Crispy 3D Waffle Cone */}
              <path
                d="M27 42h26L41.8 69.5c-.7 1.7-2.9 1.7-3.6 0L27 42z"
                fill={`url(#icw-cone-${uid})`}
                stroke="#FEF3C7"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Waffle Criss-Cross Lines */}
              <g stroke="#92400E" strokeWidth="1" opacity="0.45">
                <path d="M31 46l13 13M36 43l11 11M29 51l9 9" />
                <path d="M49 46L36 59M44 43L33 54M50 51l-8 8" />
              </g>
              {/* Pink Waffle Collar */}
              <path d="M25.5 41c2-2.5 27-2.5 29 0l-1.5 4H27l-1.5-4z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1" />

              {/* Lower Strawberry Scoop */}
              <circle cx="40" cy="34" r="14.5" fill={`url(#icw-scoop1-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" />
              {/* Dripping Berry Glaze */}
              <path
                d="M27 36c3 2 5 6 7 2 2-3 4 4 6 4s4-5 6-2c2 3 4-1 7-4-2-5-8-8-13-8s-11 3-13 8z"
                fill="#FF4D8D"
                opacity="0.88"
              />

              {/* Top Pastel Swirl Scoop */}
              <circle cx="40" cy="23.5" r="10.8" fill={`url(#icw-scoop2-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" />
              {/* Cute Kawaii Blush & Happy Eyes on Scoop */}
              <circle cx="36.2" cy="24.2" r="1.15" fill="#831843" />
              <circle cx="43.8" cy="24.2" r="1.15" fill="#831843" />
              <ellipse cx="34" cy="26" rx="1.6" ry="0.9" fill="#FB7185" opacity="0.7" />
              <ellipse cx="46" cy="26" rx="1.6" ry="0.9" fill="#FB7185" opacity="0.7" />
              <path d="M38.3 25.5c.9 1.1 2.5 1.1 3.4 0" fill="none" stroke="#831843" strokeWidth="1" strokeLinecap="round" />

              {/* Colorful Sprinkles */}
              <rect x="31" y="34" width="3.5" height="1.5" rx="0.75" transform="rotate(-28 31 34)" fill="#FACC15" />
              <rect x="47" y="33" width="3.5" height="1.5" rx="0.75" transform="rotate(24 47 33)" fill="#67E8F9" />
              <rect x="39" y="37" width="3.5" height="1.5" rx="0.75" transform="rotate(-12 39 37)" fill="#FFFFFF" />

              {/* Glossy Wafer Stick */}
              <rect x="46" y="10" width="4.4" height="14" rx="2" transform="rotate(22 48 17)" fill="#FBBF24" stroke="#FFFBEB" strokeWidth="0.9" />

              {/* Shiny Cherry on Top */}
              <path d="M40 12c1-3 4-5 6.5-4.5" fill="none" stroke="#16A34A" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="40" cy="12" r="4.2" fill="#EF4444" stroke="#FFE4E6" strokeWidth="1" />
              <circle cx="38.7" cy="10.8" r="1.2" fill="#FFFFFF" opacity="0.8" />
            </g>

            {/* Sparkles */}
            <path d="M16 18l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#FEF08A" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M64 26l1.1 2.3 2.3 1.1-2.3 1.1-1.1 2.3-1.1-2.3-2.3-1.1 2.3-1.1z" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'eskrim_cowo':
        return (
          <svg viewBox="0 0 80 80" className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`} aria-hidden="true">
            <defs>
              <radialGradient id={`icc-halo-${uid}`} cx="50%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.48" />
                <stop offset="58%" stopColor="#1D4ED8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`icc-cone-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="55%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <radialGradient id={`icc-scoop1-${uid}`} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#A5F3FC" />
                <stop offset="48%" stopColor="#06B6D4" />
                <stop offset="100%" stopColor="#1E40AF" />
              </radialGradient>
              <radialGradient id={`icc-scoop2-${uid}`} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#E0F2FE" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0284C7" />
              </radialGradient>
            </defs>
            <circle cx="40" cy="40" r="34" fill={`url(#icc-halo-${uid})`} />
            <ellipse cx="40" cy="72" rx="16" ry="3.8" fill="#020617" opacity="0.52" />

            <g className={animate ? 'nz-gift-bob' : ''}>
              {/* Obsidian Black-Chrome Waffle Cone */}
              <path
                d="M27 42h26L41.8 69.5c-.7 1.7-2.9 1.7-3.6 0L27 42z"
                fill={`url(#icc-cone-${uid})`}
                stroke="#38BDF8"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Neon Blue Cyber Grid */}
              <g stroke="#38BDF8" strokeWidth="0.9" opacity="0.5">
                <path d="M31 46l13 13M36 43l11 11M29 51l9 9" />
                <path d="M49 46L36 59M44 43L33 54M50 51l-8 8" />
              </g>
              {/* Metallic Rim */}
              <path d="M25.5 41c2-2.5 27-2.5 29 0l-1.5 4H27l-1.5-4z" fill="#1E293B" stroke="#7DD3FC" strokeWidth="1" />

              {/* Lower Cyber Mint-Ice Scoop */}
              <circle cx="40" cy="34" r="14.5" fill={`url(#icc-scoop1-${uid})`} stroke="#BAE6FD" strokeWidth="1.2" />
              {/* Dark Choco & Frost Glaze */}
              <path
                d="M27 35c3 2 5 6 7 2 2-3 4 4 6 4s4-5 6-2c2 3 4-1 7-4-2-5-8-8-13-8s-11 3-13 8z"
                fill="#0F172A"
                stroke="#38BDF8"
                strokeWidth="0.7"
                opacity="0.92"
              />

              {/* Top Electric Ice Scoop */}
              <circle cx="40" cy="23.5" r="10.8" fill={`url(#icc-scoop2-${uid})`} stroke="#E0F2FE" strokeWidth="1.2" />
              {/* Specular Glint */}
              <ellipse cx="35.5" cy="20" rx="3.4" ry="1.8" transform="rotate(-24 35.5 20)" fill="#FFFFFF" opacity="0.65" />

              {/* Dark Wafer & Frost Crystal Shard */}
              <rect x="46" y="10" width="4.4" height="14" rx="1.6" transform="rotate(22 48 17)" fill="#0F172A" stroke="#38BDF8" strokeWidth="1" />
              <polygon
                points="40,7 44,14 40,18 36,14"
                fill="#67E8F9"
                stroke="#FFFFFF"
                strokeWidth="0.9"
              />
              {/* Choco Chips */}
              <polygon points="32,33 35,35 33,38" fill="#38BDF8" />
              <polygon points="47,33 50,35 48,38" fill="#E0F2FE" />
            </g>

            {/* Cool Icy Stars */}
            <path d="M16 18l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M64 25l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#FACC15" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'pedang_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-sword' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`swc-blade-top-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="48%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#E0F2FE" />
              </linearGradient>
              <linearGradient id={`swc-blade-bot-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="55%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`swc-core-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#0284C7" />
                <stop offset="50%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#A5F3FC" />
              </linearGradient>
              <linearGradient id={`swc-guard-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="50%" stopColor="#64748B" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
              <linearGradient id={`swc-slash-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#6366F1" stopOpacity="0.1" />
                <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#A5F3FC" stopOpacity="0.2" />
              </linearGradient>
              <clipPath id={`swc-clip-${uid}`}>
                <polygon points="31,43 63,11 69,11 69,17 37,49" />
              </clipPath>
            </defs>

            {/* 3D Energy Slash Arc */}
            <path
              d="M15 24C27 10 53 11 67 27C55 17 33 17 19 29Z"
              fill={`url(#swc-slash-${uid})`}
              className={animate ? 'nz-sword-slash' : ''}
            />
            <path
              d="M24 58C40 69 61 61 68 44C59 56 41 61 28 54Z"
              fill={`url(#swc-slash-${uid})`}
              opacity="0.7"
              className={animate ? 'nz-sword-slash' : ''}
            />

            {/* Soft 3D Ground Shadow */}
            <ellipse cx="41" cy="68" rx="22" ry="4" fill="#0F172A" opacity="0.26" />

            {/* Pommel */}
            <polygon points="10,69 17,67 20,60 13,62" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
            <polygon points="12,67 16,66 18,62 14,63" fill="#38BDF8" />

            {/* Grip */}
            <path d="M16 58L28 46L34 52L22 64Z" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
            <path d="M19 56L24 61M22 53L27 58M25 50L30 55" stroke="#38BDF8" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />

            {/* 3D Blade Lower Bevel */}
            <polygon points="34,46 69,11 69,17 37,49" fill={`url(#swc-blade-bot-${uid})`} />
            {/* 3D Blade Upper Bevel */}
            <polygon points="31,43 63,11 69,11 34,46" fill={`url(#swc-blade-top-${uid})`} />
            {/* Glowing Cyber Spine Channel */}
            <line x1="34.5" y1="45.5" x2="64" y2="16" stroke={`url(#swc-core-${uid})`} strokeWidth="2.3" strokeLinecap="round" />
            <line x1="35" y1="45" x2="64" y2="16" stroke="#E0F2FE" strokeWidth="0.9" strokeLinecap="round" opacity="0.95" />

            {/* Metallic Gleam Sweep */}
            {animate && (
              <g clipPath={`url(#swc-clip-${uid})`}>
                <polygon
                  points="20,40 28,32 48,52 40,60"
                  fill="#FFFFFF"
                  opacity="0.7"
                  className="nz-sword-gleam"
                />
              </g>
            )}

            {/* Blade Edge Highlight */}
            <polyline points="31,43 63,11 69,11 69,17 37,49" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.75" />

            {/* 3D Sculpted Winged Crossguard */}
            <polygon points="21,36 29,39 39,49 44,59 34,53 26,45" fill={`url(#swc-guard-${uid})`} stroke="#E2E8F0" strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points="24,39 30,41 37,48 40,54 33,50 28,45" fill="#1E293B" />
            {/* Center Energy Gem */}
            <polygon points="32,42 36,44 38,48 34,46" fill="#67E8F9" stroke="#FFFFFF" strokeWidth="0.8" />

            {/* Cool Twinkling Sparks */}
            <path d="M59 35l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M22 25l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#A5F3FC" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'pedang_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-cute-sword' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`swg-blade-top-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="50%" stopColor="#FFF1F2" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </linearGradient>
              <linearGradient id={`swg-blade-bot-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F472B6" />
                <stop offset="60%" stopColor="#DB2777" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
              <linearGradient id={`swg-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id={`swg-ribbon-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <clipPath id={`swg-clip-${uid}`}>
                <polygon points="32,42 62,12 68,12 68,18 38,48" />
              </clipPath>
            </defs>

            {/* Soft Starlight Aura */}
            <circle cx="43" cy="38" r="24" fill="#F472B6" opacity="0.14" />
            <path
              d="M17 24C29 11 52 13 65 27"
              fill="none"
              stroke="#F9A8D4"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.65"
              className={animate ? 'nz-sword-slash' : ''}
            />

            {/* Pommel Heart */}
            <path
              d="M15 62c-1.8-1.8-4.5-0.4-3.8 2.2 0.5 2 3.8 4.4 3.8 4.4s3.3-2.4 3.8-4.4c0.7-2.6-2-4-3.8-2.2z"
              fill={`url(#swg-gold-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="0.9"
            />

            {/* Pearl Pink Grip */}
            <path d="M17 57L28 46L34 52L23 63Z" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.2" />
            <path d="M20 55L25 60M23 52L28 57M26 49L31 54" stroke="#FACC15" strokeWidth="1.3" strokeLinecap="round" />

            {/* 3D Crystal Blade */}
            <polygon points="35,45 68,12 68,18 38,48" fill={`url(#swg-blade-bot-${uid})`} />
            <polygon points="32,42 62,12 68,12 35,45" fill={`url(#swg-blade-top-${uid})`} />
            <line x1="35" y1="45" x2="64.5" y2="15.5" stroke="#FDF2F8" strokeWidth="1.5" strokeLinecap="round" opacity="0.95" />

            {/* Blade Gleam */}
            {animate && (
              <g clipPath={`url(#swg-clip-${uid})`}>
                <polygon
                  points="20,40 28,32 48,52 40,60"
                  fill="#FFFFFF"
                  opacity="0.82"
                  className="nz-sword-gleam"
                />
              </g>
            )}

            <polyline points="32,42 62,12 68,12 68,18 38,48" fill="none" stroke="#FFFFFF" strokeWidth="0.95" opacity="0.85" />

            {/* Golden Fairy Wing Crossguard */}
            <path
              d="M21 37c3-2 7 0 11 4l7 7c4 4 6 8 4 11-3 2-8-1-12-5l-5-5c-4-4-7-9-5-12z"
              fill={`url(#swg-gold-${uid})`}
              stroke="#FFFBEB"
              strokeWidth="1"
            />
            {/* Center Ruby Heart Gem */}
            <path
              d="M34 43c-1.3-1.4-3.5-0.3-3 1.7 0.4 1.6 3 3.4 3 3.4s2.6-1.8 3-3.4c0.5-2-1.7-3.1-3-1.7z"
              fill="#EC4899"
              stroke="#FFF1F2"
              strokeWidth="0.8"
            />

            {/* Fluttering Satin Bow */}
            <g className={animate ? 'nz-gift-ribbon' : ''}>
              <path d="M27 52c-5 2-8 6-6 9 2 2 6-1 8-5z" fill={`url(#swg-ribbon-${uid})`} stroke="#FFF1F2" strokeWidth="0.8" />
              <path d="M29 53c1 5 5 8 8 7 2-1 0-6-4-8z" fill={`url(#swg-ribbon-${uid})`} stroke="#FFF1F2" strokeWidth="0.8" />
              <circle cx="28" cy="52" r="2.2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.7" />
            </g>

            {/* Cute Rising Heart & Twinkle Stars */}
            <path
              d="M21 26c-1.1-1.2-3-0.3-2.5 1.5 0.3 1.4 2.5 2.9 2.5 2.9s2.2-1.5 2.5-2.9c0.5-1.8-1.4-2.7-2.5-1.5z"
              fill="#F472B6"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path d="M58 34l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M44 16l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#F9A8D4" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.3s infinite' } : undefined} />
          </svg>
        );

      case 'cupid_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`cupc-heart-${uid}`} cx="36%" cy="32%" r="70%">
                <stop offset="0%" stopColor="#FFE4E6" />
                <stop offset="35%" stopColor="#F9A8D4" />
                <stop offset="78%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#BE185D" />
              </radialGradient>
              <linearGradient id={`cupc-wing-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#FBCFE8" />
              </linearGradient>
              <linearGradient id={`cupc-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>

            {/* Top Golden Charm Loop */}
            <circle cx="40" cy="11" r="4" fill="none" stroke={`url(#cupc-gold-${uid})`} strokeWidth="2.3" />
            <ellipse cx="40" cy="16" rx="10" ry="2.6" fill="none" stroke="#FDE047" strokeWidth="1.5" opacity="0.88" />

            {/* Flapping Angel Wings */}
            <g className={animate ? 'nz-cupid-wing-l' : ''}>
              <path
                d="M27 36C18 25 8 24 6 31c-1 5 4 9 10 9-4 2-5 6-1 8 4 2 10 0 13-4z"
                fill={`url(#cupc-wing-${uid})`}
                stroke="#F9A8D4"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M12 31c4 1 8 3 11 5M12 37c4 0 8 1 11 2" stroke="#F472B6" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
            </g>
            <g className={animate ? 'nz-cupid-wing-r' : ''}>
              <path
                d="M53 36C62 25 72 24 74 31c1 5-4 9-10 9 4 2 5 6 1 8-4 2-10 0-13-4z"
                fill={`url(#cupc-wing-${uid})`}
                stroke="#F9A8D4"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M68 31c-4 1-8 3-11 5M68 37c-4 0-8 1-11 2" stroke="#F472B6" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
            </g>

            {/* Arrow Tail Behind Heart */}
            <line x1="15" y1="21" x2="29" y2="33" stroke={`url(#cupc-gold-${uid})`} strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="12,18 19,19 16,24" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.7" />
            <polygon points="15,15 21,17 18,21" fill="#F9A8D4" stroke="#FFFFFF" strokeWidth="0.7" />

            {/* 3D Puffy Cupid Heart */}
            <path
              d="M40 27c-4.5-6.2-15.5-4.5-15.5 5.2 0 9.6 15.5 21.5 15.5 21.5S55.5 41.8 55.5 32.2c0-9.7-11-11.4-15.5-5.2z"
              fill={`url(#cupc-heart-${uid})`}
              stroke="#FFF1F2"
              strokeWidth="1.5"
            />
            {/* Glossy 3D Highlight */}
            <ellipse cx="32.5" cy="30" rx="4.2" ry="2.4" transform="rotate(-24 32.5 30)" fill="#FFFFFF" opacity="0.72" />
            <circle cx="30" cy="34.5" r="1.3" fill="#FFFFFF" opacity="0.6" />

            {/* Arrow Front Shaft & Cute Heart Tip */}
            <line x1="39" y1="41" x2="61" y2="57" stroke={`url(#cupc-gold-${uid})`} strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="58,52 67,61 55,58" fill={`url(#cupc-gold-${uid})`} stroke="#FFFBEB" strokeWidth="0.9" strokeLinejoin="round" />

            {/* Swinging Dangling Crystal Heart Charm */}
            <g className={animate ? 'nz-cupid-dangling' : ''}>
              <line x1="40" y1="53" x2="40" y2="60" stroke="#FACC15" strokeWidth="1.6" />
              <circle cx="40" cy="57" r="1.4" fill="#FEF08A" />
              <path
                d="M40 61.5c-1.5-1.7-4.2-0.5-3.6 2.1 0.5 2 3.6 4.4 3.6 4.4s3.1-2.4 3.6-4.4c0.6-2.6-2.1-3.8-3.6-2.1z"
                fill="#F472B6"
                stroke="#FFF1F2"
                strokeWidth="1"
              />
            </g>

            {/* Cute Rising Heart & Sparkles */}
            <path
              d="M62 20c-1.1-1.2-3-0.3-2.5 1.5 0.3 1.4 2.5 2.8 2.5 2.8s2.2-1.4 2.5-2.8c0.5-1.8-1.4-2.7-2.5-1.5z"
              fill="#F9A8D4"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path d="M18 52l1.2 2.5 2.5 1.2-2.5 1.2-1.2 2.5-1.2-2.5-2.5-1.2 2.5-1.2z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'cupid_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`cupm-heart-${uid}`} cx="34%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#BAE6FD" />
                <stop offset="35%" stopColor="#38BDF8" />
                <stop offset="76%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#0F172A" />
              </radialGradient>
              <linearGradient id={`cupm-wing-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id={`cupm-steel-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>

            {/* Top Titanium Charm Ring */}
            <circle cx="40" cy="11" r="4" fill="none" stroke={`url(#cupm-steel-${uid})`} strokeWidth="2.4" />
            <path d="M35 15h10" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" />

            {/* Flapping Sleek Mecha-Angel Wings */}
            <g className={animate ? 'nz-cupid-wing-l' : ''}>
              <path
                d="M27 35L7 22l4 10-5 4 10 5-3 4 15-2z"
                fill={`url(#cupm-wing-${uid})`}
                stroke="#E2E8F0"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <path d="M12 27l12 8M12 36l12 4" stroke="#38BDF8" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
            </g>
            <g className={animate ? 'nz-cupid-wing-r' : ''}>
              <path
                d="M53 35l20-13-4 10 5 4-10 5 3 4-15-2z"
                fill={`url(#cupm-wing-${uid})`}
                stroke="#E2E8F0"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <path d="M68 27l-12 8M68 36l-12 4" stroke="#38BDF8" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
            </g>

            {/* Precision Arrow Tail */}
            <line x1="15" y1="20" x2="29" y2="32" stroke={`url(#cupm-steel-${uid})`} strokeWidth="2.5" strokeLinecap="round" />
            <polygon points="11,16 19,17 15,23" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.7" />

            {/* 3D Sapphire Faceted Cupid Crest Heart */}
            <path
              d="M40 27c-4.5-6.2-15.5-4.5-15.5 5.2 0 9.6 15.5 21.5 15.5 21.5S55.5 41.8 55.5 32.2c0-9.7-11-11.4-15.5-5.2z"
              fill={`url(#cupm-heart-${uid})`}
              stroke="#E0F2FE"
              strokeWidth="1.5"
            />
            {/* Inner 3D Crystal Facet & Gloss */}
            <polygon points="40,30 49,34 40,48 31,34" fill="#60A5FA" opacity="0.32" />
            <ellipse cx="32.5" cy="30" rx="4" ry="2.2" transform="rotate(-24 32.5 30)" fill="#FFFFFF" opacity="0.7" />

            {/* Precision Arrow Front Shaft & Diamond Tip */}
            <line x1="39" y1="41" x2="61" y2="57" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="41" y1="42.5" x2="58" y2="54.8" stroke="#38BDF8" strokeWidth="1" strokeLinecap="round" />
            <polygon points="57,51 67,61 54,58" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.9" strokeLinejoin="round" />

            {/* Swinging Sapphire Prism Charm */}
            <g className={animate ? 'nz-cupid-dangling' : ''}>
              <line x1="40" y1="53" x2="40" y2="59" stroke="#CBD5E1" strokeWidth="1.6" />
              <polygon
                points="40,59 44.5,64.5 40,70 35.5,64.5"
                fill="#38BDF8"
                stroke="#E0F2FE"
                strokeWidth="1"
              />
              <polygon points="40,59 44.5,64.5 40,64.5" fill="#BAE6FD" opacity="0.75" />
            </g>

            {/* Cool Icy Stars */}
            <path d="M62 20l1.2 2.6 2.6 1.2-2.6 1.2-1.2 2.6-1.2-2.6-2.6-1.2 2.6-1.2z" fill="#7DD3FC" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M18 52l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#A5B4FC" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'headphone_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-headphone-bounce' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`hpc-band-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="48%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
              <radialGradient id={`hpc-cup-${uid}`} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="42%" stopColor="#FBCFE8" />
                <stop offset="82%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#BE185D" />
              </radialGradient>
              <radialGradient id={`hpc-pad-${uid}`} cx="40%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#FFF5F7" />
                <stop offset="65%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#DB2777" />
              </radialGradient>
              <linearGradient id={`hpc-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>

            {/* Pulsing Soundwave Arcs */}
            {animate && (
              <>
                <path
                  d="M11 36c-3 4-3 12 0 16"
                  fill="none"
                  stroke="#F9A8D4"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  className="nz-soundwave-pulse"
                />
                <path
                  d="M69 36c3 4 3 12 0 16"
                  fill="none"
                  stroke="#F9A8D4"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  className="nz-soundwave-pulse"
                />
              </>
            )}

            {/* Cute Cat Ears on Headband */}
            <path d="M22 25L18 10l12 8z" fill={`url(#hpc-band-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M22.5 22L20.5 13.5l7 5z" fill="#EC4899" opacity="0.72" />
            <path d="M58 25l4-15-12 8z" fill={`url(#hpc-band-${uid})`} stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M57.5 22l2-8.5-7 5z" fill="#EC4899" opacity="0.72" />

            {/* 3D Pearl-Pink Headband & Inner Cushion */}
            <path
              d="M17 44v-5c0-13 10.3-23 23-23s23 10 23 23v5"
              fill="none"
              stroke={`url(#hpc-band-${uid})`}
              strokeWidth="6.8"
              strokeLinecap="round"
            />
            <path
              d="M20 40v-1c0-11 9-19.5 20-19.5S60 28 60 39v1"
              fill="none"
              stroke="#FFF1F2"
              strokeWidth="2.3"
              strokeLinecap="round"
              opacity="0.92"
            />
            <path
              d="M29 18.5c3.2-1.8 7-2.6 11-2.6s7.8.8 11 2.6"
              fill="none"
              stroke="#F472B6"
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Rose-Gold Slider Hinges */}
            <rect x="14.5" y="34.5" width="4.8" height="7" rx="2" fill={`url(#hpc-gold-${uid})`} stroke="#FFFBEB" strokeWidth="0.7" />
            <rect x="60.7" y="34.5" width="4.8" height="7" rx="2" fill={`url(#hpc-gold-${uid})`} stroke="#FFFBEB" strokeWidth="0.7" />

            {/* Left Earcup Cushion + 3D Shell */}
            <ellipse cx="22.5" cy="49" rx="6.2" ry="12.5" fill={`url(#hpc-pad-${uid})`} stroke="#BE185D" strokeWidth="0.9" />
            <ellipse cx="18.2" cy="49" rx="7.6" ry="14" fill={`url(#hpc-cup-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" />
            <ellipse cx="16.4" cy="44" rx="2.4" ry="4.5" transform="rotate(-12 16.4 44)" fill="#FFFFFF" opacity="0.65" />
            <path d="M17.8 47.4c-.9-1-2.6-.3-2.2 1.2.3 1.1 2.2 2.4 2.2 2.4s1.9-1.3 2.2-2.4c.4-1.5-1.3-2.2-2.2-1.2z" fill="#FFFFFF" opacity="0.92" />

            {/* Right Earcup Cushion + 3D Shell */}
            <ellipse cx="57.5" cy="49" rx="6.2" ry="12.5" fill={`url(#hpc-pad-${uid})`} stroke="#BE185D" strokeWidth="0.9" />
            <ellipse cx="61.8" cy="49" rx="7.6" ry="14" fill={`url(#hpc-cup-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" />
            <ellipse cx="60" cy="44" rx="2.4" ry="4.5" transform="rotate(-12 60 44)" fill="#FFFFFF" opacity="0.65" />
            <path d="M61.8 47.4c-.9-1-2.6-.3-2.2 1.2.3 1.1 2.2 2.4 2.2 2.4s1.9-1.3 2.2-2.4c.4-1.5-1.3-2.2-2.2-1.2z" fill="#FFFFFF" opacity="0.92" />

            {/* Cute Satin Bow on Left Hinge */}
            <g transform="translate(17 34) rotate(-18)" className={animate ? 'nz-gift-ribbon' : ''}>
              <path d="M0 0c-4.5-3.2-6.5 2-0.5 1.8C5.5 2 4.5-3.2 0 0z" fill="#EC4899" stroke="#FFF1F2" strokeWidth="0.7" />
              <circle cx="0" cy="0.6" r="1.4" fill="#FDE047" stroke="#FFFFFF" strokeWidth="0.5" />
            </g>

            {/* Floating Music Note & Sparkles */}
            <path
              d="M42 9.5v-5l6.5-1.5v5.8a1.8 1.8 0 1 1-1.2-1.7V4.4L43.2 5.4v4.6a1.8 1.8 0 1 1-1.2-0.5z"
              fill="#F472B6"
              stroke="#FFFFFF"
              strokeWidth="0.5"
              className={animate ? 'nz-gift-rise' : ''}
            />
            <path d="M66 20l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'headphone_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-headphone-bounce' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`hpm-band-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#64748B" />
                <stop offset="45%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#090D16" />
              </linearGradient>
              <radialGradient id={`hpm-cup-${uid}`} cx="34%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="48%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
              <radialGradient id={`hpm-pad-${uid}`} cx="40%" cy="40%" r="70%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="65%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
              <linearGradient id={`hpm-steel-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="55%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>

            {/* Pulsing Electric Cyan Bass Waves */}
            {animate && (
              <>
                <path
                  d="M10 36c-3.5 5-3.5 16 0 21"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="nz-soundwave-pulse"
                />
                <path
                  d="M70 36c3.5 5 3.5 16 0 21"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="nz-soundwave-pulse"
                />
              </>
            )}

            {/* 3D Matte Carbon Headband */}
            <path
              d="M16 42v-4c0-13.5 10.7-24 24-24s24 10.5 24 24v4"
              fill="none"
              stroke={`url(#hpm-band-${uid})`}
              strokeWidth="7.4"
              strokeLinecap="round"
            />
            {/* Top Specular Highlight & Cyan Grip Strip */}
            <path
              d="M21 28c4.2-7.5 11.4-11.5 19-11.5s14.8 4 19 11.5"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path
              d="M31 14.5c2.8-.8 5.9-1.2 9-1.2s6.2.4 9 1.2"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Brushed Titanium Adjustment Sliders & Yokes */}
            <rect x="13.8" y="33" width="4.6" height="8.5" rx="1.6" fill={`url(#hpm-steel-${uid})`} stroke="#E2E8F0" strokeWidth="0.6" />
            <rect x="61.6" y="33" width="4.6" height="8.5" rx="1.6" fill={`url(#hpm-steel-${uid})`} stroke="#E2E8F0" strokeWidth="0.6" />

            {/* Left Memory-Foam Cushion + 3D Carbon Earcup */}
            <ellipse cx="23.2" cy="49.5" rx="6.6" ry="13.2" fill={`url(#hpm-pad-${uid})`} stroke="#334155" strokeWidth="1" />
            <ellipse cx="18.2" cy="49.5" rx="8.2" ry="14.8" fill={`url(#hpm-cup-${uid})`} stroke="#94A3B8" strokeWidth="1.1" />
            {/* Cyan RGB LED Halo Ring */}
            <ellipse cx="18.2" cy="49.5" rx="5.8" ry="11.2" fill="none" stroke="#00F0FF" strokeWidth="1.7" opacity="0.95" />
            {/* Lightning Crest on Left Cup */}
            <polygon points="19,43 15.8,49.8 18.4,49.8 17.2,55.5 21,48.5 18.4,48.5" fill="#E0F2FE" />

            {/* Right Memory-Foam Cushion + 3D Carbon Earcup */}
            <ellipse cx="56.8" cy="49.5" rx="6.6" ry="13.2" fill={`url(#hpm-pad-${uid})`} stroke="#334155" strokeWidth="1" />
            <ellipse cx="61.8" cy="49.5" rx="8.2" ry="14.8" fill={`url(#hpm-cup-${uid})`} stroke="#94A3B8" strokeWidth="1.1" />
            <ellipse cx="61.8" cy="49.5" rx="5.8" ry="11.2" fill="none" stroke="#00F0FF" strokeWidth="1.7" opacity="0.95" />
            <polygon points="62.5,43 59.3,49.8 61.9,49.8 60.7,55.5 64.5,48.5 61.9,48.5" fill="#E0F2FE" />

            {/* Sleek Boom Mic Detail */}
            <path d="M18 59c2 6 8 9 15 9.5" fill="none" stroke="#64748B" strokeWidth="2.1" strokeLinecap="round" />
            <rect x="31.5" y="66.8" width="5.5" height="3.2" rx="1.6" fill="#0F172A" stroke="#38BDF8" strokeWidth="0.9" />

            {/* Crisp Cyber Spark */}
            <path d="M67 19l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'puding_kucing_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-cute' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`pdc-plate-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="60%" stopColor="#FCE7F3" />
                <stop offset="100%" stopColor="#F9A8D4" />
              </linearGradient>
              <radialGradient id={`pdc-body-${uid}`} cx="38%" cy="32%" r="72%">
                <stop offset="0%" stopColor="#FFF5F7" />
                <stop offset="45%" stopColor="#FBCFE8" />
                <stop offset="82%" stopColor="#F472B6" />
                <stop offset="100%" stopColor="#DB2777" />
              </radialGradient>
              <linearGradient id={`pdc-glaze-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="55%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#9F1239" />
              </linearGradient>
              <linearGradient id={`pdc-spoon-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="52%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
            </defs>

            {/* Scalloped Pastel Porcelain Plate + Soft Shadow */}
            <ellipse cx="38" cy="65.5" rx="26" ry="7.5" fill="#BE185D" opacity="0.16" />
            <ellipse cx="37" cy="62" rx="26.5" ry="8.5" fill={`url(#pdc-plate-${uid})`} stroke="#F9A8D4" strokeWidth="1.2" />
            <ellipse cx="37" cy="61" rx="20.5" ry="5.6" fill="#FFF1F2" stroke="#FBCFE8" strokeWidth="0.9" />

            {/* Jiggly Wobbly Cat Pudding! */}
            <g className={animate ? 'nz-pudding-wobble' : ''}>
              {/* Soft Contact Shadow on Plate */}
              <ellipse cx="37" cy="59.5" rx="16.5" ry="3.8" fill="#DB2777" opacity="0.24" />

              {/* Plump Cat Pudding Dome + Ears */}
              <path
                d="M20 57c0-11 2.2-21 5.5-26.5l-1.8-7.5c-.4-1.5 1.2-2.6 2.5-1.7l6.2 4.6c1.5-.4 3-.6 4.6-.6s3.1.2 4.6.6l6.2-4.6c1.3-.9 2.9.2 2.5 1.7l-1.8 7.5C51.8 36 54 46 54 57c0 3.2-7.6 5.2-17 5.2S20 60.2 20 57z"
                fill={`url(#pdc-body-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Inner Pink Ears */}
              <polygon points="25.6,27.5 24.8,22.8 29.2,26" fill="#FB7185" opacity="0.72" />
              <polygon points="48.4,27.5 49.2,22.8 44.8,26" fill="#FB7185" opacity="0.72" />

              {/* Rich Berry Glaze Crown & Jelly Drips */}
              <path
                d="M25.2 31.5c2.8-4.2 7.2-6.2 11.8-6.2s9 2 11.8 6.2c.8 1.5.8 4.2-.8 5-1.8.8-2.6-2-4.2-1.8-1.6.2-1.8 4.2-3.8 4.4-2 .2-2.2-3.8-4.2-3.8s-2.4 3.4-4 3.2c-1.8-.2-2-3.4-3.8-3.4-1.6 0-2 2.2-3.4 1.5-1.4-.7-.4-3.4.6-5.1z"
                fill={`url(#pdc-glaze-${uid})`}
              />
              {/* Translucent Jelly Highlight */}
              <ellipse cx="30" cy="31" rx="3.4" ry="1.8" transform="rotate(-22 30 31)" fill="#FFFFFF" opacity="0.72" />

              {/* Top Cherry + Mint Leaf */}
              <path d="M37 22c1-3.5 3.5-5.5 6-6" fill="none" stroke="#15803D" strokeWidth="1.3" strokeLinecap="round" />
              <ellipse cx="42" cy="18.2" rx="3" ry="1.5" transform="rotate(-18 42 18.2)" fill="#4ADE80" stroke="#16A34A" strokeWidth="0.6" />
              <circle cx="37" cy="24.2" r="3.8" fill="#E11D48" stroke="#FFF1F2" strokeWidth="0.8" />
              <circle cx="35.8" cy="22.8" r="1.1" fill="#FFFFFF" opacity="0.82" />

              {/* Cute Kawaii Cat Face */}
              <circle cx="31.5" cy="45.2" r="2.1" fill="#1F1224" />
              <circle cx="30.9" cy="44.5" r="0.75" fill="#FFFFFF" />
              <circle cx="42.5" cy="45.2" r="2.1" fill="#1F1224" />
              <circle cx="41.9" cy="44.5" r="0.75" fill="#FFFFFF" />
              {/* Rosy Blush */}
              <ellipse cx="28" cy="48.2" rx="2.3" ry="1.2" fill="#FB7185" opacity="0.65" />
              <ellipse cx="46" cy="48.2" rx="2.3" ry="1.2" fill="#FB7185" opacity="0.65" />
              {/* Cat Mouth & Whiskers */}
              <path d="M34.6 47.6c.8 1.2 2 1.2 2.4 0 .4 1.2 1.6 1.2 2.4 0" fill="none" stroke="#1F1224" strokeWidth="1.15" strokeLinecap="round" />
              <line x1="23.5" y1="45" x2="26.5" y2="45.8" stroke="#BE185D" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
              <line x1="23.2" y1="47.8" x2="26.5" y2="47.6" stroke="#BE185D" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
              <line x1="50.5" y1="45" x2="47.5" y2="45.8" stroke="#BE185D" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
              <line x1="50.8" y1="47.8" x2="47.5" y2="47.6" stroke="#BE185D" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
            </g>

            {/* 3D Dessert Spoon (Sendok) Resting & Dipping Beside Pudding */}
            <g className={animate ? 'nz-spoon-bob' : ''}>
              <g transform="translate(56 46) rotate(26)">
                {/* Spoon Handle */}
                <rect x="-1.4" y="-22" width="2.8" height="23" rx="1.4" fill={`url(#pdc-spoon-${uid})`} stroke="#94A3B8" strokeWidth="0.6" />
                {/* Cute Pink Heart Tip on Spoon Handle */}
                <path d="M0 -24.5c-.9-1-2.5-.3-2.1 1.2.3 1.1 2.1 2.3 2.1 2.3s1.8-1.2 2.1-2.3c.4-1.5-1.2-2.2-2.1-1.2z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.6" />
                {/* Spoon Bowl */}
                <ellipse cx="0" cy="5.5" rx="4.6" ry="6.6" fill={`url(#pdc-spoon-${uid})`} stroke="#CBD5E1" strokeWidth="0.9" />
                <ellipse cx="-1" cy="4.2" rx="1.8" ry="3.2" fill="#FFFFFF" opacity="0.8" />
              </g>
            </g>

            {/* Cute Rising Heart & Sparkle */}
            <path d="M17 26c-.9-1-2.5-.3-2.1 1.2.3 1.1 2.1 2.3 2.1 2.3s1.8-1.2 2.1-2.3c.4-1.5-1.2-2.2-2.1-1.2z" fill="#F472B6" className={animate ? 'nz-gift-rise' : ''} />
            <path d="M62 15l1 2.1 2.1 1-2.1 1-1 2.1-1-2.1-2.1-1 2.1-1z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'puding_kucing_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-3d-cool' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`pdm-plate-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="55%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <radialGradient id={`pdm-body-${uid}`} cx="36%" cy="30%" r="74%">
                <stop offset="0%" stopColor="#78350F" />
                <stop offset="45%" stopColor="#451A03" />
                <stop offset="85%" stopColor="#1E1B4B" />
                <stop offset="100%" stopColor="#090D16" />
              </radialGradient>
              <linearGradient id={`pdm-glaze-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#0284C7" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`pdm-spoon-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="50%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>

            {/* Sleek Obsidian Slate Plate */}
            <ellipse cx="38" cy="65.5" rx="26" ry="7.5" fill="#020617" opacity="0.48" />
            <ellipse cx="37" cy="62" rx="26.5" ry="8.5" fill={`url(#pdm-plate-${uid})`} stroke="#38BDF8" strokeWidth="1.15" />
            <ellipse cx="37" cy="61" rx="20.5" ry="5.6" fill="#0F172A" stroke="#475569" strokeWidth="0.9" />

            {/* Jiggly Wobbly Cool Cat Pudding! */}
            <g className={animate ? 'nz-pudding-wobble' : ''}>
              <ellipse cx="37" cy="59.5" rx="16.5" ry="3.8" fill="#000000" opacity="0.45" />

              {/* Plump Chocolate-Obsidian Cat Pudding Dome + Ears */}
              <path
                d="M20 57c0-11 2.2-21 5.5-26.5l-1.8-7.5c-.4-1.5 1.2-2.6 2.5-1.7l6.2 4.6c1.5-.4 3-.6 4.6-.6s3.1.2 4.6.6l6.2-4.6c1.3-.9 2.9.2 2.5 1.7l-1.8 7.5C51.8 36 54 46 54 57c0 3.2-7.6 5.2-17 5.2S20 60.2 20 57z"
                fill={`url(#pdm-body-${uid})`}
                stroke="#38BDF8"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              {/* Inner Cyan Ears */}
              <polygon points="25.6,27.5 24.8,22.8 29.2,26" fill="#38BDF8" opacity="0.72" />
              <polygon points="48.4,27.5 49.2,22.8 44.8,26" fill="#38BDF8" opacity="0.72" />

              {/* Glossy Blue-Caramel Glaze Drips */}
              <path
                d="M25.2 31.5c2.8-4.2 7.2-6.2 11.8-6.2s9 2 11.8 6.2c.8 1.5.8 4.2-.8 5-1.8.8-2.6-2-4.2-1.8-1.6.2-1.8 4.2-3.8 4.4-2 .2-2.2-3.8-4.2-3.8s-2.4 3.4-4 3.2c-1.8-.2-2-3.4-3.8-3.4-1.6 0-2 2.2-3.4 1.5-1.4-.7-.4-3.4.6-5.1z"
                fill={`url(#pdm-glaze-${uid})`}
              />
              <ellipse cx="30" cy="31" rx="3.4" ry="1.8" transform="rotate(-22 30 31)" fill="#E0F2FE" opacity="0.7" />

              {/* Top Cool Gold/Crystal Star Garnish */}
              <polygon points="37,19 39.2,23.2 43.8,23.8 40.4,27 41.2,31.4 37,29.2 32.8,31.4 33.6,27 30.2,23.8 34.8,23.2" fill="#FACC15" stroke="#FFFBEB" strokeWidth="0.8" transform="translate(0 -1.5) scale(0.75) translate(12.2 6.5)" />

              {/* Cool Visor Sunglasses + Confident Cat Smirk */}
              <rect x="26.5" y="42.5" width="9.2" height="5.2" rx="1.6" fill="#020617" stroke="#38BDF8" strokeWidth="1" />
              <rect x="38.3" y="42.5" width="9.2" height="5.2" rx="1.6" fill="#020617" stroke="#38BDF8" strokeWidth="1" />
              <line x1="35.7" y1="44.2" x2="38.3" y2="44.2" stroke="#38BDF8" strokeWidth="1.2" />
              <line x1="28.2" y1="43.8" x2="31.4" y2="46.6" stroke="#FFFFFF" strokeWidth="1" opacity="0.7" />
              <line x1="40" y1="43.8" x2="43.2" y2="46.6" stroke="#FFFFFF" strokeWidth="1" opacity="0.7" />
              <path d="M35 50.5c1.5 1.1 3.6 1 5-.4" fill="none" stroke="#E0F2FE" strokeWidth="1.25" strokeLinecap="round" />
            </g>

            {/* 3D Sleek Titanium Dessert Spoon (Sendok) */}
            <g className={animate ? 'nz-spoon-bob' : ''}>
              <g transform="translate(56 46) rotate(26)">
                <rect x="-1.4" y="-22" width="2.8" height="23" rx="1.4" fill={`url(#pdm-spoon-${uid})`} stroke="#475569" strokeWidth="0.6" />
                <polygon points="0,-24.8 2.2,-22 0,-19.2 -2.2,-22" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.6" />
                <ellipse cx="0" cy="5.5" rx="4.6" ry="6.6" fill={`url(#pdm-spoon-${uid})`} stroke="#94A3B8" strokeWidth="0.9" />
                <ellipse cx="-1" cy="4.2" rx="1.8" ry="3.2" fill="#FFFFFF" opacity="0.72" />
              </g>
            </g>

            {/* Cool Blue Sparks */}
            <path d="M62 15l1.1 2.3 2.3 1.1-2.3 1.1-1.1 2.3-1.1-2.3-2.3-1.1 2.3-1.1z" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M16 25l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="#A5B4FC" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'gameboy_cewe':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gameboy-float' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`gbc-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="45%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
              <linearGradient id={`gbc-side-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#9D174D" />
              </linearGradient>
              <linearGradient id={`gbc-lcd-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ECFDF5" />
                <stop offset="55%" stopColor="#CCFBF1" />
                <stop offset="100%" stopColor="#BAE6FD" />
              </linearGradient>
            </defs>

            {/* Soft Shadow */}
            <ellipse cx="41" cy="72" rx="18" ry="3.5" fill="#BE185D" opacity="0.2" />

            {/* 3D Side & Bottom Extrusion Wall */}
            <path
              d="M25 11h31c2.4 0 4.2 1.8 4.2 4.2v44.3c0 5.5-4.5 10-10 10H25c-2.2 0-4-1.8-4-4V15c0-2.2 1.8-4 4-4z"
              transform="translate(3.2 2.4)"
              fill={`url(#gbc-side-${uid})`}
            />

            {/* Main 3D Pastel Pink Gameboy Shell (Rounded Bottom-Right Corner) */}
            <path
              d="M25 11h30c2.2 0 4 1.8 4 4v44c0 5.5-4.5 10-10 10H25c-2.2 0-4-1.8-4-4V15c0-2.2 1.8-4 4-4z"
              fill={`url(#gbc-body-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            {/* Top Ridge Lines */}
            <line x1="25" y1="14.5" x2="55" y2="14.5" stroke="#F472B6" strokeWidth="0.9" opacity="0.55" />

            {/* Cream Screen Bezel Lens */}
            <rect x="24.5" y="17" width="31" height="23.5" rx="3" fill="#FFF5F7" stroke="#F472B6" strokeWidth="1" />
            {/* Battery LED Indicator */}
            <circle cx="27.2" cy="26.5" r="1.35" fill="#FF375F" />

            {/* Glowing Backlit LCD Screen with Animated Pixel Kitty */}
            <rect x="29.8" y="19.6" width="22.8" height="17.8" rx="1.6" fill={`url(#gbc-lcd-${uid})`} stroke="#F9A8D4" strokeWidth="0.8" />
            <g className={animate ? 'nz-gb-pixel-pulse' : ''}>
              {/* Pixel Cat Ears & Face inside LCD */}
              <rect x="35.2" y="24.2" width="2.2" height="2.2" fill="#EC4899" />
              <rect x="44.2" y="24.2" width="2.2" height="2.2" fill="#EC4899" />
              <rect x="35.2" y="26.4" width="11.2" height="6.8" rx="1" fill="#F472B6" />
              <rect x="37.4" y="28.4" width="1.6" height="1.8" fill="#1F1224" />
              <rect x="42.6" y="28.4" width="1.6" height="1.8" fill="#1F1224" />
              <rect x="39.8" y="30.4" width="2" height="1.2" fill="#FFFFFF" />
              {/* Floating Pixel Heart */}
              <path d="M48 22.8c-.5-.6-1.4-.2-1.2.7.2.6 1.2 1.3 1.2 1.3s1-.7 1.2-1.3c.2-.9-.7-1.3-1.2-.7z" fill="#FF375F" />
            </g>

            {/* Classic Cross D-Pad (Left) */}
            <rect x="28.6" y="45" width="3.8" height="10.8" rx="1" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.6" />
            <rect x="25.1" y="48.5" width="10.8" height="3.8" rx="1" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.6" />
            <circle cx="30.5" cy="50.4" r="1.2" fill="#FBCFE8" />

            {/* Tactile A & B Buttons (Right, angled) */}
            <circle cx="46.2" cy="52" r="2.7" fill="#FB7185" stroke="#FFFFFF" strokeWidth="0.7" />
            <circle cx="52.6" cy="48.2" r="2.7" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.7" />

            {/* SELECT / START Pill Buttons */}
            <rect x="35.5" y="59.2" width="4.4" height="1.8" rx="0.9" transform="rotate(-24 37.7 60.1)" fill="#DB2777" />
            <rect x="41.2" y="59.2" width="4.4" height="1.8" rx="0.9" transform="rotate(-24 43.4 60.1)" fill="#DB2777" />

            {/* Speaker Grill Diagonal Slots (Bottom Right) */}
            <line x1="48" y1="63.5" x2="50.2" y2="61.3" stroke="#BE185D" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
            <line x1="50.5" y1="64.5" x2="52.7" y2="62.3" stroke="#BE185D" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
            <line x1="53" y1="65.5" x2="55.2" y2="63.3" stroke="#BE185D" strokeWidth="1" strokeLinecap="round" opacity="0.65" />

            {/* Dangling Cute Star Charm on Side */}
            <g className={animate ? 'nz-cupid-dangling' : ''}>
              <path d="M59 40h3" stroke="#FACC15" strokeWidth="1.2" strokeLinecap="round" />
              <polygon
                points="63.5,41 64.8,43.8 67.8,44.2 65.6,46.2 66.2,49.2 63.5,47.8 60.8,49.2 61.4,46.2 59.2,44.2 62.2,43.8"
                fill="#FDE047"
                stroke="#FFFFFF"
                strokeWidth="0.6"
              />
            </g>

            {/* Cute Sparkle Accent */}
            <path d="M15 20l1 2.1 2.1 1-2.1 1-1 2.1-1-2.1-2.1-1 2.1-1z" fill="#FDE047" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
          </svg>
        );

      case 'gameboy_cowo':
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gameboy-float' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`gbm-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="45%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#090D16" />
              </linearGradient>
              <linearGradient id={`gbm-side-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`gbm-lcd-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0C4A6E" />
                <stop offset="55%" stopColor="#0369A1" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>

            {/* Soft Shadow */}
            <ellipse cx="41" cy="72" rx="18" ry="3.5" fill="#000000" opacity="0.45" />

            {/* 3D Side & Bottom Extrusion Wall */}
            <path
              d="M25 11h31c2.4 0 4.2 1.8 4.2 4.2v44.3c0 5.5-4.5 10-10 10H25c-2.2 0-4-1.8-4-4V15c0-2.2 1.8-4 4-4z"
              transform="translate(3.2 2.4)"
              fill={`url(#gbm-side-${uid})`}
              stroke="#38BDF8"
              strokeWidth="0.6"
              strokeOpacity="0.45"
            />

            {/* Main 3D Smoked-Obsidian Gameboy Shell */}
            <path
              d="M25 11h30c2.2 0 4 1.8 4 4v44c0 5.5-4.5 10-10 10H25c-2.2 0-4-1.8-4-4V15c0-2.2 1.8-4 4-4z"
              fill={`url(#gbm-body-${uid})`}
              stroke="#94A3B8"
              strokeWidth="1.15"
            />
            {/* Subtle Internal Circuit Aesthetic Lines */}
            <path d="M25 44h6v18M55 44h-5v16" fill="none" stroke="#38BDF8" strokeWidth="0.6" opacity="0.22" />

            {/* Smoked Charcoal Screen Bezel */}
            <rect x="24.5" y="17" width="31" height="23.5" rx="3" fill="#090D16" stroke="#475569" strokeWidth="1" />
            {/* Glowing Cyan/Red Power LED */}
            <circle cx="27.2" cy="26.5" r="1.4" fill="#38BDF8" />

            {/* Glowing Retro Arcade LCD Screen with Pixel Starship/Bolt */}
            <rect x="29.8" y="19.6" width="22.8" height="17.8" rx="1.6" fill={`url(#gbm-lcd-${uid})`} stroke="#38BDF8" strokeWidth="0.8" />
            <g className={animate ? 'nz-gb-pixel-pulse' : ''}>
              {/* Retro Pixel Space Fighter */}
              <polygon points="41.2,23 45.2,31.5 41.2,29.5 37.2,31.5" fill="#00F0FF" stroke="#E0F2FE" strokeWidth="0.5" />
              <rect x="40.4" y="32.5" width="1.6" height="2.2" fill="#FACC15" />
              <circle cx="34.5" cy="24" r="0.9" fill="#E0F2FE" />
              <circle cx="48.5" cy="25.5" r="0.9" fill="#7DD3FC" />
            </g>

            {/* Precision Charcoal D-Pad (Left) */}
            <rect x="28.6" y="45" width="3.8" height="10.8" rx="0.9" fill="#020617" stroke="#94A3B8" strokeWidth="0.7" />
            <rect x="25.1" y="48.5" width="10.8" height="3.8" rx="0.9" fill="#020617" stroke="#94A3B8" strokeWidth="0.7" />
            <circle cx="30.5" cy="50.4" r="1.15" fill="#38BDF8" />

            {/* Crimson & Electric Cyan A / B Buttons */}
            <circle cx="46.2" cy="52" r="2.7" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.7" />
            <circle cx="52.6" cy="48.2" r="2.7" fill="#EF4444" stroke="#FECACA" strokeWidth="0.7" />

            {/* SELECT / START Pill Buttons */}
            <rect x="35.5" y="59.2" width="4.4" height="1.8" rx="0.9" transform="rotate(-24 37.7 60.1)" fill="#64748B" />
            <rect x="41.2" y="59.2" width="4.4" height="1.8" rx="0.9" transform="rotate(-24 43.4 60.1)" fill="#64748B" />

            {/* Speaker Grill Diagonal Slots */}
            <line x1="48" y1="63.5" x2="50.2" y2="61.3" stroke="#94A3B8" strokeWidth="1" strokeLinecap="round" opacity="0.75" />
            <line x1="50.5" y1="64.5" x2="52.7" y2="62.3" stroke="#94A3B8" strokeWidth="1" strokeLinecap="round" opacity="0.75" />
            <line x1="53" y1="65.5" x2="55.2" y2="63.3" stroke="#94A3B8" strokeWidth="1" strokeLinecap="round" opacity="0.75" />

            {/* Cyber Star Sparks */}
            <path d="M64 18l1.1 2.3 2.3 1.1-2.3 1.1-1.1 2.3-1.1-2.3-2.3-1.1 2.3-1.1z" fill="#38BDF8" style={animate ? { animation: 'twinkle 1.3s ease-in-out infinite' } : undefined} />
            <path d="M15 24l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="#FACC15" style={animate ? { animation: 'twinkle 1.6s ease-in-out 0.35s infinite' } : undefined} />
          </svg>
        );

      case 'rocket':
      default:
        return (
          <svg
            viewBox="0 0 80 80"
            className={`w-full h-full ${animate ? 'nz-gift-rocket' : ''}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`rk-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
            </defs>
            {/* Exhaust Flame */}
            <path
              d="M23 51c-7 4-11 13-11 17 5 0 13-4 17-11z"
              fill="#F97316"
              style={animate ? { animation: 'flicker 0.65s ease-in-out infinite', transformOrigin: '25px 53px' } : undefined}
            />
            <path d="M24 51c-4 3-7 8-7 11 3 0 8-3 11-7z" fill="#FEF08A" />
            {/* Fins */}
            <path d="M29 33L16 39l10 10z" fill="#EF4444" />
            <path d="M47 51l-6 13-10-10z" fill="#EF4444" />
            {/* Rocket Body */}
            <path
              d="M65 15c-15 1-29 9-37 22l15 15c13-8 21-22 22-37z"
              fill={`url(#rk-${uid})`}
              stroke="#FFFFFF"
              strokeWidth="1.3"
            />
            {/* Nose Cone */}
            <path d="M65 15c-5 0-11 2-16 5l11 11c3-5 5-11 5-16z" fill="#EF4444" />
            {/* Porthole */}
            <circle cx="44" cy="36" r="6.5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.2" />
            <circle cx="42.5" cy="34.5" r="2" fill="#FFFFFF" opacity="0.8" />
          </svg>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-1 rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 72%)`,
        }}
      />
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        {renderArtwork()}
      </div>
    </div>
  );
};

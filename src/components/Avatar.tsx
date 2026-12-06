import React from 'react';
import { User } from 'lucide-react';
import type { BorderItem, Player } from '../types';
import { useBorders } from '../context/BordersContext';
import { resolveBorderVisual } from '../utils/borderStyles';
import { getInitials, sanitizeMediaUrl } from '../utils/format';
import { AppleEmoji } from './AppleEmoji';

interface AvatarProps {
  player?: Pick<Player, 'name' | 'username' | 'avatar_url' | 'is_owner' | 'border_id' | 'has_blocked_me'> | null;
  size?: 28 | 32 | 36 | 44 | 56 | 64 | 72 | 80;
  storyRing?: 'unseen' | 'seen' | 'none';
  overrideBorder?: BorderItem | null;
  use3dFloat?: boolean;
  paused?: boolean;
  blankSilhouette?: boolean;
  onClick?: () => void;
  className?: string;
}

const AvatarComponent: React.FC<AvatarProps> = ({
  player,
  size = 36,
  storyRing = 'none',
  overrideBorder,
  use3dFloat = false,
  paused = false,
  blankSilhouette = false,
  onClick,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const { bordersById } = useBorders();
  const isMaskedBlocked = Boolean(blankSilhouette || player?.has_blocked_me);
  const safeSrc = isMaskedBlocked ? null : sanitizeMediaUrl(player?.avatar_url);
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [safeSrc]);

  const showImg = Boolean(!isMaskedBlocked && safeSrc && !imgError);
  const isOwner = Boolean(!isMaskedBlocked && player?.is_owner);
  const playerBorderId = isMaskedBlocked ? null : player?.border_id;

  const activeBorder = React.useMemo(() => {
    if (isMaskedBlocked) return null;
    if (overrideBorder !== undefined) return overrideBorder;
    if (playerBorderId) {
      const upperBid = String(playerBorderId).toUpperCase();
      return (
        bordersById.get(String(playerBorderId)) ||
        (isOwner && upperBid === 'FAIZ_SPIDERMAN'
          ? {
              id: 'FAIZ_SPIDERMAN',
              name: 'FAIZ SPIDERMAN',
              category: 'OWNER',
              price_coins: 0,
              is_owner_only: true,
              css_ring: null,
              icon_emoji: null,
            }
          : upperBid === 'ROCKSTAR'
            ? {
                id: 'ROCKSTAR',
                name: 'ROCKSTAR GUITAR',
                category: 'Musik',
                price_coins: 4500,
                is_owner_only: false,
                css_ring: null,
                icon_emoji: '🎸',
              }
            : upperBid === 'ROCKSTAR_PINK'
              ? {
                  id: 'ROCKSTAR_PINK',
                  name: 'PINK ROCKSTAR',
                  category: 'Musik',
                  price_coins: 4500,
                  is_owner_only: false,
                  css_ring: null,
                  icon_emoji: '🎸',
                }
              : upperBid === 'SAKURA_PINK'
                ? {
                    id: 'SAKURA_PINK',
                    name: 'SAKURA PINK',
                    category: 'Lucu',
                    price_coins: 3800,
                    is_owner_only: false,
                    css_ring: null,
                    icon_emoji: '🌸',
                  }
                : upperBid === 'KUCING_PITA_PINK'
                  ? {
                      id: 'KUCING_PITA_PINK',
                      name: 'KUCING PITA PINK',
                      category: 'Lucu',
                      price_coins: 3800,
                      is_owner_only: false,
                      css_ring: null,
                      icon_emoji: '🎀',
                    }
                  : upperBid === 'PETIR_COOL'
                    ? {
                        id: 'PETIR_COOL',
                        name: 'PETIR STORM',
                        category: 'Toko 3D',
                        price_coins: 4200,
                        is_owner_only: false,
                        css_ring: null,
                        icon_emoji: '⚡',
                      }
                    : upperBid === 'SAMURAI_COOL'
                      ? {
                          id: 'SAMURAI_COOL',
                          name: 'SAMURAI SHOGUN',
                          category: 'Toko 3D',
                          price_coins: 4600,
                          is_owner_only: false,
                          css_ring: null,
                          icon_emoji: '⚔️',
                        }
                      : upperBid === 'ELANG_EMAS'
                        ? {
                            id: 'ELANG_EMAS',
                            name: 'ELANG EMAS',
                            category: 'Toko 3D',
                            price_coins: 4800,
                            is_owner_only: false,
                            css_ring: null,
                            icon_emoji: '🦅',
                          }
                        : isOwner
                          ? bordersById.get('FAIZ_OWNER') ||
                            Array.from(bordersById.values()).find((b) => b.is_owner_only) ||
                            null
                          : null)
      );
    }
    return isOwner
      ? bordersById.get('FAIZ_OWNER') ||
        Array.from(bordersById.values()).find((b) => b.is_owner_only) ||
        null
      : null;
  }, [overrideBorder, playerBorderId, bordersById, isOwner]);

  const isPreviewMode = overrideBorder !== undefined;
  const visual = React.useMemo(
    () => resolveBorderVisual(activeBorder, !isPreviewMode && isOwner && !playerBorderId),
    [activeBorder, isPreviewMode, isOwner, playerBorderId]
  );

  const sizeStyle: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
  };

  const fontSize =
    size >= 72
      ? 'text-lg'
      : size >= 64
        ? 'text-base'
        : size >= 56
          ? 'text-sm'
          : size >= 36
            ? 'text-xs'
            : 'text-[10px]';

  const useStoryRing = storyRing !== 'none';
  const storyRingClass =
    storyRing === 'unseen'
      ? isOwner
        ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-[#0B0B0D]'
        : 'ring-2 ring-[#8B5CF6] ring-offset-2 ring-offset-[#0B0B0D]'
      : storyRing === 'seen'
        ? 'ring-1 ring-[#232328] ring-offset-2 ring-offset-[#0B0B0D]'
        : '';

  const hasBorder = Boolean(activeBorder) || visual.isFaizOwner;

  const isSlimRing =
    visual.effectKey === 'elegant_gold' || visual.effectKey === 'elegant_black';

  // Thick 8-10px main ring on preview/large avatars, slim for Elegant, proportional on small avatars
  const ringThickness = !hasBorder
    ? 1
    : isSlimRing
      ? size >= 64
        ? 5.5
        : size >= 44
          ? 3.5
          : 2.5
      : size >= 64
        ? 9
        : size >= 44
          ? 5
          : 3;

  const outerSize = size + ringThickness * 2;
  const layer3Size = outerSize + (size >= 56 ? 12 : 6);

  const innerAvatar = (
    <div
      style={{
        ...sizeStyle,
        boxShadow:
          'inset 0 4px 10px rgba(0,0,0,0.95), inset 0 -2px 6px rgba(255,255,255,0.14)',
      }}
      className={`relative rounded-full overflow-hidden bg-[#0E0E11] flex items-center justify-center shrink-0 select-none z-[3] ${
        visual.isGlitch && !useStoryRing ? 'nz-glitch' : ''
      }`}
    >
      {showImg ? (
        <img
          src={safeSrc!}
          alt={player?.name || 'Avatar'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : isMaskedBlocked ? (
        <User
          className="text-[#71717A]"
          style={{ width: Math.round(size * 0.48), height: Math.round(size * 0.48) }}
          strokeWidth={1.6}
        />
      ) : (
        <span className={`font-display font-bold tracking-[-0.5px] text-[#F4F4F5] ${fontSize}`}>
          {getInitials(player?.name || player?.username)}
        </span>
      )}

      {/* VALENTINE / UNGU KAWAII: Blushing Pink Cheeks */}
      {(visual.effectKey === 'valentine' || visual.effectKey === 'ungu_kawaii') && size >= 56 && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <span
            className="absolute bottom-3 left-2.5 w-3 h-1.5 rounded-full bg-[#FF375F]/75 blur-[1.5px]"
            style={{ animation: 'pulse-glow 1.2s ease-in-out infinite' }}
          />
          <span
            className="absolute bottom-3 right-2.5 w-3 h-1.5 rounded-full bg-[#FF375F]/75 blur-[1.5px]"
            style={{ animation: 'pulse-glow 1.2s ease-in-out infinite' }}
          />
        </div>
      )}

      {/* CYBER BLUE 3D: Cyber Visor Glasses worn on Avatar */}
      {visual.effectKey === 'cyber_blue' && size >= 56 && (
        <div
          aria-hidden="true"
          className="absolute top-[28%] left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-[4px] bg-gradient-to-r from-[#00F0FF]/90 via-[#0A84FF]/95 to-[#00F0FF]/90 border border-white/70 flex items-center justify-center pointer-events-none"
          style={{ boxShadow: '0 0 10px #00F0FF' }}
        >
          <span className="w-[82%] h-[1.5px] bg-white/80 rounded-full" />
        </div>
      )}

      {/* CYBER BLUE 3D: Vertical Hologram Scanline on Avatar */}
      {visual.effectKey === 'cyber_blue' && size >= 44 && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 h-[2px] bg-[#00F0FF] pointer-events-none"
          style={{
            animation: 'holo-scan 1.8s ease-in-out infinite',
            boxShadow: '0 0 8px #00F0FF',
          }}
        />
      )}

      {/* Subtle 3D glass inner rim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85)' }}
      />
    </div>
  );

  const crownClass =
    size >= 64
      ? 'text-[24px] -top-6'
      : size >= 44
        ? 'text-[15px] -top-4'
        : 'text-[11px] -top-3';

  const renderedAvatar = useStoryRing ? (
    <div style={sizeStyle} className={`relative rounded-full shrink-0 ${storyRingClass} ${className}`}>
      {innerAvatar}
    </div>
  ) : !hasBorder ? (
    <div
      style={{ width: `${size + 2}px`, height: `${size + 2}px`, border: '1px solid #232328' }}
      className={`relative rounded-full inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {innerAvatar}
    </div>
  ) : (
    <div
      style={{
        width: `${outerSize}px`,
        height: `${outerSize}px`,
      }}
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
    >
      {/* Floating Elliptical Floor Shadow Under Avatar (gives 3D levitation depth) */}
      {use3dFloat && (
        <div
          aria-hidden="true"
          className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-[78%] h-3 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse, rgba(0,0,0,0.42) 0%, transparent 72%)',
          }}
        />
      )}

      {/* RING DEPTH LAYER: Layer 1 Soft Radial Glow + Layer 2 Thick 8-10px Conic + Ring-Only Pattern + Layer 3 Thin Outer Spin */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          animation:
            !paused && visual.effectKey === 'basket'
              ? 'dribble-bounce 0.95s ease-in-out infinite'
              : !paused && visual.effectKey === 'voli'
                ? 'float-ring 2s ease-in-out infinite'
                : undefined,
        }}
        className="flex items-center justify-center pointer-events-none"
      >
        {/* LAYER 1: Soft Pre-Feathered Glow Behind (zero GPU blur pass) */}
        <div
          aria-hidden="true"
          className={`absolute -inset-3 rounded-full ${
            paused
              ? ''
              : visual.isHeartbeat
                ? 'nz-heartbeat'
                : visual.isAurora
                  ? 'nz-hue-rotate nz-pulse-glow'
                  : 'nz-pulse-glow'
          }`}
          style={{
            background: visual.ambientGlowBg,
            opacity: 0.78,
            animation:
              !paused && visual.effectKey === 'faiz_spiderman'
                ? 'glow-red-blue 2.6s ease-in-out infinite'
                : !paused && visual.effectKey === 'esport'
                  ? 'neon-blink 1.4s ease-in-out infinite'
                  : undefined,
          }}
        />

        {/* LAYER 3: Thin Outer Rotating Ring (dashed / dots) */}
        <div
          aria-hidden="true"
          style={{
            width: `${layer3Size}px`,
            height: `${layer3Size}px`,
            borderWidth: size >= 56 ? '2px' : '1.5px',
            borderStyle: visual.outerRingPattern,
            borderColor: visual.outerRingColor,
            filter: paused ? undefined : `drop-shadow(0 0 5px ${visual.primaryColor})`,
          }}
          className={`absolute rounded-full opacity-90 ${visual.outerSpinClass}`}
        />

        {/* LAYER 2: Main 8-10px 3D Conic-Gradient Ring */}
        {visual.dashed ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className={`absolute inset-0 w-full h-full ${visual.spinClass}`}
            style={{ filter: paused ? undefined : `drop-shadow(0 0 6px ${visual.primaryColor})` }}
          >
            <circle
              cx="50"
              cy="50"
              r="43"
              fill="none"
              stroke={visual.primaryColor}
              strokeWidth="10"
              strokeDasharray="14 9"
              strokeLinecap="round"
            />
            <circle
              cx="50"
              cy="50"
              r="43"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="3.5"
              strokeDasharray="6 17"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full ${
              visual.isAurora ? `${visual.spinClass} nz-hue-rotate` : visual.spinClass
            }`}
            style={{
              background: visual.conicGradient,
              boxShadow: visual.ringShadow,
              animation:
                visual.effectKey === 'faiz_spiderman'
                  ? 'spin 6s linear infinite, glow-red-blue 2.6s ease-in-out infinite'
                  : undefined,
            }}
          />
        )}

        {/* RING-ONLY SVG PATTERNS FOR THE 12 NEW BORDERS (Avatar FG remains 100% plain) */}
        {visual.effectKey === 'faiz_spiderman' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
          >
            <circle cx="50" cy="50" r="45.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.82" strokeWidth="1" />
            <circle cx="50" cy="50" r="41.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.9" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
              const r = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={50 + Math.cos(r) * 39}
                  y1={50 + Math.sin(r) * 39}
                  x2={50 + Math.cos(r) * 49}
                  y2={50 + Math.sin(r) * 49}
                  stroke="#FFFFFF"
                  strokeOpacity="0.85"
                  strokeWidth="1"
                />
              );
            })}
            <path
              d="M50 3 A47 47 0 0 1 97 50"
              fill="none"
              stroke="#EF4444"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
            <path
              d="M50 97 A47 47 0 0 1 3 50"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
          </svg>
        )}

        {visual.effectKey === 'ironman' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 6px #38BDF8)' }}
          >
            {[0, 90, 180, 270].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const cx = 50 + Math.cos(rad) * 44;
              const cy = 50 + Math.sin(rad) * 44;
              return (
                <g key={deg}>
                  <circle cx={cx} cy={cy} r="5.2" fill="#0EA5E9" stroke="#FFD60A" strokeWidth="1.2" />
                  <circle cx={cx} cy={cy} r="2.6" fill="#E0F2FE" />
                </g>
              );
            })}
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="1.4"
              strokeDasharray="8 14"
            />
          </svg>
        )}

        {visual.effectKey === 'batman' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 6px #FACC15)' }}
          >
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 6.5)`}>
                <path
                  d="M0 2.5 C-2 0.2 -5 0.5 -7 2.2 C-5.5 0 -4 -1.8 -2.5 -1.4 L-1.2 -2.6 L0 -1.2 L1.2 -2.6 L2.5 -1.4 C4 -1.8 5.5 0 7 2.2 C5 0.5 2 0.2 0 2.5 Z"
                  fill="#09090B"
                  stroke="#FACC15"
                  strokeWidth="0.7"
                />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'bola' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-3s"
          >
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 6)`}>
                <polygon
                  points="0,-3.5 3.3,-1.1 2,2.8 -2,2.8 -3.3,-1.1"
                  fill="#111113"
                  stroke="#FFFFFF"
                  strokeWidth="0.8"
                />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'basket' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
          >
            <circle cx="50" cy="50" r="44.5" fill="none" stroke="#18181B" strokeWidth="1.6" strokeDasharray="16 6" />
            <path d="M9 36 Q26 50 9 64" fill="none" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M91 36 Q74 50 91 64" fill="none" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M36 9 Q50 24 64 9" fill="none" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M36 91 Q50 76 64 91" fill="none" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        )}

        {visual.effectKey === 'voli' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
          >
            {[0, 120, 240].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg} 50 50)`}
                d="M50 4 Q68 18 82 28"
                fill="none"
                stroke="#1E293B"
                strokeOpacity="0.55"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            ))}
          </svg>
        )}

        {visual.effectKey === 'badminton' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 4px #22C55E)' }}
          >
            {[0, 120, 240].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 6.5)`}>
                <polygon points="-3.2,-3.5 3.2,-3.5 1.5,1.5 -1.5,1.5" fill="#FFFFFF" stroke="#16A34A" strokeWidth="0.7" />
                <circle cx="0" cy="2.3" r="1.6" fill="#16A34A" stroke="#FFFFFF" strokeWidth="0.5" />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'tenis' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full z-[2] nz-spin-3s"
            >
              <path d="M16 20 Q34 50 16 80" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M84 20 Q66 50 84 80" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            {/* Bouncing mini tennis ball along the ring */}
            <div
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[3]"
              style={{ animation: 'ball-bounce-ring 2.6s linear infinite' }}
            >
              <span className="block w-3 h-3 rounded-full bg-[#BEF264] border border-white shadow-[0_0_6px_#84CC16]" />
            </div>
          </>
        )}

        {visual.effectKey === 'renang' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 6px #38BDF8)' }}
          >
            <circle
              cx="50"
              cy="50"
              r="44.5"
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.2"
              strokeDasharray="10 6 4 6"
              strokeLinecap="round"
            />
            <circle
              cx="50"
              cy="50"
              r="41.5"
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="1.4"
              strokeDasharray="6 10"
              strokeLinecap="round"
            />
          </svg>
        )}

        {visual.effectKey === 'esport' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-3s"
            style={{ animation: 'spin 3s linear infinite, neon-blink 1.5s ease-in-out infinite' }}
          >
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#F0ABFC"
              strokeWidth="1.5"
              strokeDasharray="12 5 3 5"
            />
            {[0, 90, 180, 270].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <circle
                  key={deg}
                  cx={50 + Math.cos(rad) * 44}
                  cy={50 + Math.sin(rad) * 44}
                  r="2.4"
                  fill="#EC4899"
                  stroke="#FFFFFF"
                  strokeWidth="0.8"
                />
              );
            })}
          </svg>
        )}

        {visual.effectKey === 'ml' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-3s"
            style={{ filter: 'drop-shadow(0 0 6px #FFD60A)' }}
          >
            {[0, 180].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 6.5)`}>
                <polygon points="0,-4.5 1.8,2 -1.8,2" fill="#FEF08A" stroke="#92400E" strokeWidth="0.7" />
                <line x1="-3.5" y1="2" x2="3.5" y2="2" stroke="#D4AF37" strokeWidth="1.4" />
              </g>
            ))}
            {[90, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 6.5)`}>
                <path d="M-5 1 Q0 -3 5 1 Q0 -0.5 -5 1 Z" fill="#FFD60A" stroke="#1E3A8A" strokeWidth="0.6" />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'ff' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-2s"
            style={{ filter: 'drop-shadow(0 0 6px #FF453A)' }}
          >
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50)`}>
                <line x1="50" y1="1.5" x2="50" y2="10" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="50" cy="6" r="2.6" fill="none" stroke="#FF453A" strokeWidth="1.2" />
              </g>
            ))}
          </svg>
        )}

        {/* RING-ONLY SVG PATTERNS FOR THE 16 NEW BORDERS (Avatar FG stays 100% plain) */}
        {visual.effectKey === 'elegant_gold' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
            style={{ filter: 'drop-shadow(0 0 5px rgba(212,175,55,0.75))' }}
          >
            <circle cx="50" cy="50" r="46.5" fill="none" stroke="#FEF3C7" strokeWidth="1" strokeOpacity="0.9" />
            <circle cx="50" cy="50" r="43.5" fill="none" stroke="#D4AF37" strokeWidth="0.9" strokeDasharray="18 10" />
            {[0, 90, 180, 270].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const cx = 50 + Math.cos(rad) * 45.5;
              const cy = 50 + Math.sin(rad) * 45.5;
              return (
                <g key={deg} transform={`translate(${cx} ${cy}) rotate(${deg})`}>
                  <polygon points="0,-2.6 2.2,0 0,2.6 -2.2,0" fill="#FFFBEB" stroke="#B45309" strokeWidth="0.6" />
                </g>
              );
            })}
          </svg>
        )}

        {visual.effectKey === 'elegant_black' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
          >
            <circle cx="50" cy="50" r="46.5" fill="none" stroke="#E4E4E7" strokeWidth="1" strokeOpacity="0.85" />
            <circle cx="50" cy="50" r="44" fill="none" stroke="#71717A" strokeWidth="0.8" strokeDasharray="14 8" />
            <path d="M50 3.2 A46.8 46.8 0 0 1 83 17" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}

        {visual.effectKey === 'aesthetic_pink' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
            style={{ filter: 'drop-shadow(0 0 4px rgba(244,114,182,0.55))' }}
          >
            {[0, 180].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <circle cx="-2.4" cy="0.5" r="2.2" fill="#FFFFFF" />
                <circle cx="0" cy="-0.8" r="2.7" fill="#FFFFFF" />
                <circle cx="2.5" cy="0.5" r="2.1" fill="#FFFFFF" />
                <rect x="-3.4" y="0.5" width="6.8" height="2.1" rx="1" fill="#FFFFFF" />
              </g>
            ))}
            {[90, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                {[0, 72, 144, 216, 288].map((a) => {
                  const r = (a * Math.PI) / 180;
                  return (
                    <circle
                      key={a}
                      cx={Math.cos(r) * 2.1}
                      cy={Math.sin(r) * 2.1}
                      r="1.4"
                      fill="#FBCFE8"
                    />
                  );
                })}
                <circle cx="0" cy="0" r="1.1" fill="#FDE047" />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'aesthetic_blue' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
            style={{ filter: 'drop-shadow(0 0 4px rgba(96,165,250,0.6))' }}
          >
            {[45, 225].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <circle cx="-2.2" cy="0.5" r="2" fill="#FFFFFF" />
                <circle cx="0" cy="-0.8" r="2.5" fill="#FFFFFF" />
                <circle cx="2.3" cy="0.5" r="1.9" fill="#FFFFFF" />
                <rect x="-3.2" y="0.5" width="6.4" height="2" rx="1" fill="#FFFFFF" />
              </g>
            ))}
            {[135, 315].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <path
                  d="M0 -3.2 L0.8 -0.8 L3.2 0 L0.8 0.8 L0 3.2 L-0.8 0.8 L-3.2 0 L-0.8 -0.8 Z"
                  fill="#FEF08A"
                />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'aesthetic_sage' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s"
          >
            <circle cx="50" cy="50" r="44.5" fill="none" stroke="#DDECE4" strokeWidth="1.2" strokeDasharray="10 6" />
            {[0, 72, 144, 216, 288].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <path
                  d="M0 -3.2 C2.2 -2 2.4 1.6 0 3.2 C-2.4 1.6 -2.2 -2 0 -3.2 Z"
                  fill="#6B9080"
                  stroke="#ECFDF5"
                  strokeWidth="0.6"
                />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'lucu_bear' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
          >
            {/* Bear Ears perched on top rim of ring */}
            <g style={{ transformOrigin: '24px 12px', animation: 'ear-wiggle 2.2s ease-in-out infinite' }}>
              <circle cx="22" cy="11" r="8.2" fill="#B47B4C" stroke="#78350F" strokeWidth="1.2" />
              <circle cx="22" cy="11.5" r="4.4" fill="#FDE68A" />
            </g>
            <g style={{ transformOrigin: '76px 12px', animation: 'ear-wiggle 2.2s ease-in-out infinite reverse' }}>
              <circle cx="78" cy="11" r="8.2" fill="#B47B4C" stroke="#78350F" strokeWidth="1.2" />
              <circle cx="78" cy="11.5" r="4.4" fill="#FDE68A" />
            </g>
            {/* Blinking cute mini eyes & pink blush strictly on the top/side RING rim (not FG) */}
            <ellipse
              cx="42"
              cy="6.2"
              rx="1.5"
              ry="1.8"
              fill="#271408"
              style={{ transformOrigin: '42px 6.2px', animation: 'blink-eye 3.2s ease-in-out infinite' }}
            />
            <ellipse
              cx="58"
              cy="6.2"
              rx="1.5"
              ry="1.8"
              fill="#271408"
              style={{ transformOrigin: '58px 6.2px', animation: 'blink-eye 3.2s ease-in-out infinite' }}
            />
            <ellipse cx="35.5" cy="9.2" rx="2.7" ry="1.4" fill="#F472B6" fillOpacity="0.85" />
            <ellipse cx="64.5" cy="9.2" rx="2.7" ry="1.4" fill="#F472B6" fillOpacity="0.85" />
          </svg>
        )}

        {visual.effectKey === 'lucu_cat' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            >
              {/* Cat Ears on top rim of ring */}
              <g style={{ transformOrigin: '24px 12px', animation: 'ear-wiggle 2s ease-in-out infinite' }}>
                <polygon points="15,17 20,2 32,10" fill="#F472B6" stroke="#BE185D" strokeWidth="1.2" strokeLinejoin="round" />
                <polygon points="18,15 21,5.5 29,10.5" fill="#FCE7F3" />
              </g>
              <g style={{ transformOrigin: '76px 12px', animation: 'ear-wiggle 2s ease-in-out infinite reverse' }}>
                <polygon points="85,17 80,2 68,10" fill="#F472B6" stroke="#BE185D" strokeWidth="1.2" strokeLinejoin="round" />
                <polygon points="82,15 79,5.5 71,10.5" fill="#FCE7F3" />
              </g>
              {/* Tiny cat whiskers on left & right ring edges */}
              <line x1="-1" y1="47" x2="6.5" y2="48.5" stroke="#BE185D" strokeWidth="1.3" strokeLinecap="round" />
              <line x1="-1.5" y1="51.5" x2="6.5" y2="51.5" stroke="#BE185D" strokeWidth="1.3" strokeLinecap="round" />
              <line x1="101" y1="47" x2="93.5" y2="48.5" stroke="#BE185D" strokeWidth="1.3" strokeLinecap="round" />
              <line x1="101.5" y1="51.5" x2="93.5" y2="51.5" stroke="#BE185D" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            {/* Spinning cat tail along ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full z-[2] nz-spin-4s overflow-visible"
            >
              <path
                d="M50 94 Q61 97 65 89 Q68 84 63 82"
                fill="none"
                stroke="#EC4899"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
          </>
        )}

        {visual.effectKey === 'lucu_bunny' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            >
              {/* Tall Bunny Ears on top rim of ring */}
              <g style={{ transformOrigin: '34px 12px', animation: 'ear-wiggle 2.1s ease-in-out infinite' }}>
                <ellipse cx="32" cy="-2" rx="4.8" ry="12" transform="rotate(-12 32 -2)" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1.2" />
                <ellipse cx="32" cy="-1.5" rx="2.4" ry="8" transform="rotate(-12 32 -1.5)" fill="#F9A8D4" />
              </g>
              <g style={{ transformOrigin: '66px 12px', animation: 'ear-wiggle 2.1s ease-in-out infinite reverse' }}>
                <ellipse cx="68" cy="-2" rx="4.8" ry="12" transform="rotate(12 68 -2)" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1.2" />
                <ellipse cx="68" cy="-1.5" rx="2.4" ry="8" transform="rotate(12 68 -1.5)" fill="#F9A8D4" />
              </g>
            </svg>
            {/* Orbiting mini carrot along ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full z-[2] nz-spin-4s overflow-visible"
            >
              <g transform="translate(50 94.5)">
                <polygon points="-2.5,-2 2.5,-2 0,4.5" fill="#F97316" stroke="#C2410C" strokeWidth="0.6" />
                <path d="M0 -2 L-2 -4.5 M0 -2 L0 -5 M0 -2 L2 -4.5" stroke="#22C55E" strokeWidth="1" strokeLinecap="round" />
              </g>
            </svg>
          </>
        )}

        {visual.effectKey === 'couple_king' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px rgba(255,214,10,0.8))' }}
          >
            {/* Matching Royal Crown on top rim of ring (paired with Couple Queen) */}
            <g transform="translate(50 -2)">
              <path
                d="M-11 7 L-13 -3 L-5.5 2 L0 -6 L5.5 2 L13 -3 L11 7 Z"
                fill="#FFD60A"
                stroke="#92400E"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <rect x="-11" y="6.2" width="22" height="2.6" rx="1" fill="#F59E0B" stroke="#92400E" strokeWidth="0.8" />
              <circle cx="0" cy="2.5" r="1.4" fill="#2563EB" />
            </g>
            {/* Symmetrical paired royal arcs on ring */}
            <path d="M12 36 A43 43 0 0 0 12 64" fill="none" stroke="#FFD60A" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M88 36 A43 43 0 0 1 88 64" fill="none" stroke="#FFD60A" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}

        {visual.effectKey === 'couple_queen' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px rgba(236,72,153,0.75))' }}
          >
            {/* Matching Queen Tiara Crown on top rim of ring (paired with Couple King) */}
            <g transform="translate(50 -2)">
              <path
                d="M-11 7 L-13 -3 L-5.5 2 L0 -6 L5.5 2 L13 -3 L11 7 Z"
                fill="#F472B6"
                stroke="#9D174D"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <rect x="-11" y="6.2" width="22" height="2.6" rx="1" fill="#FFD60A" stroke="#9D174D" strokeWidth="0.8" />
              <circle cx="0" cy="2.5" r="1.4" fill="#FFF1F2" />
            </g>
            {/* Symmetrical paired arcs + tiny hearts on ring */}
            <path d="M12 36 A43 43 0 0 0 12 64" fill="none" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M88 36 A43 43 0 0 1 88 64" fill="none" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M50 97.5 C46 94 45 91.5 47.2 90 C48.7 89 50 90.4 50 90.4 C50 90.4 51.3 89 52.8 90 C55 91.5 54 94 50 97.5 Z" fill="#FF375F" />
          </svg>
        )}

        {visual.effectKey === 'couple_moon_cowo' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px #FFD60A)' }}
          >
            {/* Crescent Moon on top rim (paired with Moon Cewe Stars) */}
            <g transform="translate(50 4)">
              <path
                d="M2 -4.5 A5.5 5.5 0 1 0 5.5 4.2 A4.2 4.2 0 1 1 2 -4.5 Z"
                fill="#FFD60A"
                stroke="#B45309"
                strokeWidth="0.6"
              />
            </g>
            <circle cx="50" cy="50" r="44" fill="none" stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="10 12" />
          </svg>
        )}

        {visual.effectKey === 'couple_moon_cewe' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-6s overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px #E9D5FF)' }}
          >
            {/* Twinkling Stars matching Moon Cowo */}
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                <path
                  d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z"
                  fill="#FEF08A"
                  stroke="#9333EA"
                  strokeWidth="0.5"
                />
              </g>
            ))}
            <circle cx="50" cy="50" r="44" fill="none" stroke="#E9D5FF" strokeWidth="1.1" strokeDasharray="6 14" />
          </svg>
        )}

        {visual.effectKey === 'kpop_lightstick' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
          >
            <circle cx="50" cy="50" r="44.5" fill="none" stroke="#FBCFE8" strokeWidth="1.2" strokeDasharray="12 6" />
            {/* Mini Glowing K-Pop Lightstick on top-right rim */}
            <g
              transform="translate(83 17) rotate(32)"
              style={{ animation: 'lightstick-rgb 2.2s linear infinite' }}
            >
              <rect x="-1.4" y="2" width="2.8" height="8" rx="1.2" fill="#FFFFFF" stroke="#EC4899" strokeWidth="0.7" />
              <circle cx="0" cy="-1.5" r="4.2" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1" />
              <path d="M0 -4.2 L0.8 -2 L3 -1.5 L0.8 -0.8 L0 1.4 L-0.8 -0.8 L-3 -1.5 L-0.8 -2 Z" fill="#FFFFFF" />
            </g>
          </svg>
        )}

        {visual.effectKey === 'kpop_pink' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 5px #EC4899)' }}
          >
            {[0, 180].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <path
                  d="M0 3.2 C-3.2 0.4 -4 -2 -2 -3.2 C-0.7 -4 0 -2.4 0 -2.4 C0 -2.4 0.7 -4 2 -3.2 C4 -2 3.2 0.4 0 3.2 Z"
                  fill="#FF375F"
                  stroke="#FFFFFF"
                  strokeWidth="0.6"
                />
              </g>
            ))}
            {[90, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50) translate(50 5.5)`}>
                <path d="M0 -3.5 L0.9 -0.9 L3.5 0 L0.9 0.9 L0 3.5 L-0.9 0.9 L-3.5 0 L-0.9 -0.9 Z" fill="#FEF08A" />
              </g>
            ))}
          </svg>
        )}

        {visual.effectKey === 'gamers_neon' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2]"
          >
            {/* Sleek black keyboard keyframe chassis */}
            <circle cx="50" cy="50" r="46" fill="none" stroke="#09090B" strokeWidth="4.2" />
            {/* Spinning RGB neon streak inside black ring */}
            <circle
              cx="50"
              cy="50"
              r="45.5"
              fill="none"
              stroke="url(#nzRgbGrad)"
              strokeWidth="2.2"
              strokeDasharray="24 10"
              strokeLinecap="round"
              className="origin-center nz-spin-2s"
            />
            <defs>
              <linearGradient id="nzRgbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF0055" />
                <stop offset="50%" stopColor="#00FF88" />
                <stop offset="100%" stopColor="#00AAFF" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {visual.effectKey === 'gamers_pro' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px #DC2626)' }}
          >
            {/* Spinning red flame spikes around black-red ring */}
            <g className="origin-center nz-spin-3s">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                  <path d="M-2.2 2 L0 -3.5 L2.2 2 Z" fill="#FF453A" stroke="#FF9F0A" strokeWidth="0.6" />
                </g>
              ))}
            </g>
            {/* Small golden pro trophy emblem on top rim */}
            <g transform="translate(50 2.5)">
              <path d="M-3.5 -3 L3.5 -3 L2.2 1.5 L-2.2 1.5 Z" fill="#FFD60A" stroke="#92400E" strokeWidth="0.6" />
              <rect x="-1" y="1.5" width="2" height="2.2" fill="#FFD60A" />
              <rect x="-2.6" y="3.5" width="5.2" height="1.3" rx="0.4" fill="#F59E0B" />
            </g>
          </svg>
        )}

        {visual.effectKey === 'rockstar' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px #EF4444)' }}
          >
            {/* Dark metallic guitar fretboard track */}
            <circle cx="50" cy="50" r="46" fill="none" stroke="#18181B" strokeWidth="4.2" />
            <circle
              cx="50"
              cy="50"
              r="45.8"
              fill="none"
              stroke="url(#nzRockstarGrad)"
              strokeWidth="2.4"
              strokeDasharray="18 7 6 7"
              strokeLinecap="round"
              className="origin-center nz-spin-3s"
            />
            {/* Spinning golden lightning & star studs along the ring */}
            <g className="origin-center nz-spin-4s">
              {[0, 120, 240].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.2)`}>
                  <polygon points="1.2,-3.8 -2.2,0.5 0.4,0.5 -1,3.8 2.6,-0.6 0,-0.6" fill="#FACC15" stroke="#EA580C" strokeWidth="0.4" />
                </g>
              ))}
            </g>
            <defs>
              <linearGradient id="nzRockstarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="50%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {visual.effectKey === 'rockstar_pink' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: 'drop-shadow(0 0 6px #F472B6)' }}
          >
            {/* Pearl-pink guitar fretboard track */}
            <circle cx="50" cy="50" r="46" fill="none" stroke="#831843" strokeOpacity="0.45" strokeWidth="4.2" />
            <circle
              cx="50"
              cy="50"
              r="45.8"
              fill="none"
              stroke="url(#nzRockstarPinkGrad)"
              strokeWidth="2.6"
              strokeDasharray="16 6 5 6"
              strokeLinecap="round"
              className="origin-center nz-spin-3s"
            />
            {/* Spinning cute pink hearts & star studs along the ring */}
            <g className="origin-center nz-spin-4s">
              {[0, 120, 240].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.2)`}>
                  <path
                    d="M0 2.7 C-2.6 0.3 -3.3 -1.7 -1.6 -2.7 C-0.6 -3.3 0 -2 0 -2 C0 -2 0.6 -3.3 1.6 -2.7 C3.3 -1.7 2.6 0.3 0 2.7 Z"
                    fill="#F472B6"
                    stroke="#FFFFFF"
                    strokeWidth="0.55"
                  />
                </g>
              ))}
              {[60, 180, 300].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.2)`}>
                  <path d="M0 -3 L0.8 -0.8 L3 0 L0.8 0.8 L0 3 L-0.8 0.8 L-3 0 L-0.8 -0.8 Z" fill="#FDE047" />
                </g>
              ))}
            </g>
            <defs>
              <linearGradient id="nzRockstarPinkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FBCFE8" />
                <stop offset="50%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#FDE047" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {/* SAKURA PINK: Realistic 5-Notched Cherry Blossom Ring */}
        {visual.effectKey === 'sakura_pink' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: paused ? undefined : 'drop-shadow(0 0 6px #F472B6)' }}
          >
            <circle cx="50" cy="50" r="45.8" fill="none" stroke="#FFF1F2" strokeOpacity="0.65" strokeWidth="1.4" />
            <g className={paused ? '' : 'origin-center nz-spin-6s'}>
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                  {[0, 72, 144, 216, 288].map((pDeg) => (
                    <path
                      key={pDeg}
                      transform={`rotate(${pDeg})`}
                      d="M0 0 C-1.4 -2 -1.9 -4.5 -0.8 -5.4 L0 -4.2 L0.8 -5.4 C1.9 -4.5 1.4 -2 0 0 Z"
                      fill={`url(#nzSakuraPetal-${uid})`}
                      stroke="#FFFFFF"
                      strokeWidth="0.35"
                    />
                  ))}
                  <circle cx="0" cy="0" r="1.2" fill="#FDE047" />
                </g>
              ))}
              {[45, 135, 225, 315].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                  <path d="M0 -2.6 C1.8 -1.2 1.8 1.5 0 2.6 C-1.8 1.5 -1.8 -1.2 0 -2.6 Z" fill="#F9A8D4" stroke="#FFF1F2" strokeWidth="0.35" />
                </g>
              ))}
            </g>
            <defs>
              <linearGradient id={`nzSakuraPetal-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF1F2" />
                <stop offset="55%" stopColor="#FBCFE8" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {/* KUCING PITA PINK: Satin Ribbon & Cat Paw Ring */}
        {visual.effectKey === 'kucing_pita_pink' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: paused ? undefined : 'drop-shadow(0 0 6px #EC4899)' }}
          >
            <circle cx="50" cy="50" r="45.8" fill="none" stroke="#FBCFE8" strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray="10 6" />
            <g className={paused ? '' : 'origin-center nz-spin-4s'}>
              {[0, 120, 240].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                  <ellipse cx="0" cy="1" rx="2.1" ry="1.6" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.4" />
                  <circle cx="-2.1" cy="-1.2" r="0.75" fill="#F472B6" />
                  <circle cx="0" cy="-1.8" r="0.75" fill="#F472B6" />
                  <circle cx="2.1" cy="-1.2" r="0.75" fill="#F472B6" />
                </g>
              ))}
              {[60, 180, 300].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.5)`}>
                  <path d="M0 0 C-3.2 -2.2 -3.8 1.6 0 0.8 C3.8 1.6 3.2 -2.2 0 0 Z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.4" />
                  <circle cx="0" cy="0.3" r="0.9" fill="#FDE047" />
                </g>
              ))}
            </g>
          </svg>
        )}

        {/* PETIR STORM: Electric High-Voltage Arc & Lightning Bolt Ring */}
        {visual.effectKey === 'petir_cool' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: paused ? undefined : 'drop-shadow(0 0 7px #00F0FF)' }}
          >
            <circle cx="50" cy="50" r="45.5" fill="none" stroke="#00F0FF" strokeWidth="1.6" strokeDasharray="12 5 4 5" />
            <g className={paused ? '' : 'origin-center nz-spin-2s'}>
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.3)`}>
                  <polygon
                    points="1.6,-4.4 -2.5,0.4 0.3,0.4 -1.2,4.4 3,-0.6 0.2,-0.6"
                    fill="#E0F2FE"
                    stroke="#00F0FF"
                    strokeWidth="0.6"
                  />
                </g>
              ))}
            </g>
          </svg>
        )}

        {/* SAMURAI SHOGUN: Crimson-Gold Katana Slash & Stud Ring */}
        {visual.effectKey === 'samurai_cool' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: paused ? undefined : 'drop-shadow(0 0 6px #DC2626)' }}
          >
            <circle cx="50" cy="50" r="45.8" fill="none" stroke="#FACC15" strokeOpacity="0.82" strokeWidth="1.5" strokeDasharray="18 8" />
            <g className={paused ? '' : 'origin-center nz-spin-3s'}>
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.4)`}>
                  <polygon points="0,-3.5 2.5,0 0,3.5 -2.5,0" fill="#FACC15" stroke="#7F1D1D" strokeWidth="0.55" />
                </g>
              ))}
            </g>
          </svg>
        )}

        {/* ELANG EMAS: 24K Gold Feather Crest Ring */}
        {visual.effectKey === 'elang_emas' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full z-[2] overflow-visible"
            style={{ filter: paused ? undefined : 'drop-shadow(0 0 7px #FFD60A)' }}
          >
            <circle cx="50" cy="50" r="45.8" fill="none" stroke="#FEF08A" strokeOpacity="0.85" strokeWidth="1.6" strokeDasharray="14 6" />
            <g className={paused ? '' : 'origin-center nz-spin-3s'}>
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50) translate(50 4.4)`}>
                  <path d="M0 -3.4 C1.8 -1.4 1.8 1.4 0 3.4 C-1.8 1.4 -1.8 -1.4 0 -3.4 Z" fill="#FFD60A" stroke="#78350F" strokeWidth="0.45" />
                </g>
              ))}
            </g>
          </svg>
        )}

        {/* White Glossy Specular Highlight on Top of Main Ring */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full z-[1]"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.12) 40%, rgba(0,0,0,0.28) 100%)',
            maskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
          }}
        />
      </div>

      {/* AVATAR FLOATING LAYER */}
      <div
        className={`relative rounded-full bg-[#0B0B0D] flex items-center justify-center z-[5] ${
          use3dFloat && !paused ? 'nz-avatar-float' : ''
        }`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          boxShadow: use3dFloat ? '0 8px 18px rgba(0,0,0,0.45)' : undefined,
        }}
      >
        {innerAvatar}

        {/* FAIZ GANTENG: Large 👑 3D Crown + Flapping Golden Wings */}
        {visual.effectKey === 'faiz_owner' && (
          <>
            <span
              aria-hidden="true"
              className={`absolute left-1/2 leading-none pointer-events-none select-none z-20 nz-crown-rock ${crownClass}`}
              style={{ filter: 'drop-shadow(0 0 10px rgba(255, 214, 10, 0.95))' }}
            >
              <AppleEmoji emoji="👑" size={size >= 64 ? 24 : size >= 44 ? 15 : 11} />
            </span>
            {size >= 56 && (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 28 34"
                  className="absolute -left-6 top-1/2 -translate-y-1/2 w-7 h-8 z-20 pointer-events-none origin-right"
                  style={{
                    animation: 'flap-left 1.3s ease-in-out infinite',
                    filter: 'drop-shadow(0 0 6px #D4AF37)',
                  }}
                >
                  <path
                    fill="#FFD60A"
                    stroke="#B45309"
                    strokeWidth="1"
                    d="M27 18C18 4 6 0 1 4c5 4 5 8 1 11 5 2 6 5 4 8 6-1 13-2 21-5z"
                  />
                </svg>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 28 34"
                  className="absolute -right-6 top-1/2 -translate-y-1/2 w-7 h-8 z-20 pointer-events-none origin-left"
                  style={{
                    animation: 'flap-right 1.3s ease-in-out infinite',
                    filter: 'drop-shadow(0 0 6px #D4AF37)',
                  }}
                >
                  <path
                    fill="#FFD60A"
                    stroke="#B45309"
                    strokeWidth="1"
                    d="M1 18C10 4 22 0 27 4c-5 4-5 8-1 11-5 2-6 5-4 8-6-1-13-2-21-5z"
                  />
                </svg>
              </>
            )}
          </>
        )}

        {/* SETIA SUNKAT / NONGKRONG: Headset Attached Directly on Avatar */}
        {visual.effectKey === 'setia_nongkrong' && size >= 56 && (
          <svg
            aria-hidden="true"
            viewBox="0 0 88 64"
            className="absolute -top-3 left-1/2 -translate-x-1/2 w-[84px] h-14 z-20 pointer-events-none"
            style={{ filter: 'drop-shadow(0 0 6px #0A84FF)' }}
          >
            <path d="M12 40v-6a32 32 0 0 1 64 0v6" fill="none" stroke="#0A84FF" strokeWidth="5" strokeLinecap="round" />
            <rect x="4" y="34" width="11" height="20" rx="5" fill="#1D4ED8" stroke="#64D2FF" strokeWidth="1.5" />
            <rect x="73" y="34" width="11" height="20" rx="5" fill="#1D4ED8" stroke="#64D2FF" strokeWidth="1.5" />
          </svg>
        )}

        {/* UNGU KAWAII: Wiggling Purple Cat Ears on Avatar */}
        {visual.effectKey === 'ungu_kawaii' && size >= 56 && (
          <div
            aria-hidden="true"
            className="absolute -top-4 left-1/2 -translate-x-1/2 w-16 flex justify-between pointer-events-none z-20"
            style={{ animation: 'float 1.8s ease-in-out infinite' }}
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6 -rotate-12 drop-shadow-[0_0_5px_#A855F7]">
              <polygon points="4,22 10,2 22,18" fill="#A855F7" stroke="#7E22CE" strokeWidth="1.5" />
              <polygon points="8,19 11,7 18,17" fill="#FBCFE8" />
            </svg>
            <svg viewBox="0 0 24 24" className="w-6 h-6 rotate-12 drop-shadow-[0_0_5px_#A855F7]">
              <polygon points="20,22 14,2 2,18" fill="#A855F7" stroke="#7E22CE" strokeWidth="1.5" />
              <polygon points="16,19 13,7 6,17" fill="#FBCFE8" />
            </svg>
          </div>
        )}

        {/* NATAL: Santa Hat Perched on Avatar */}
        {visual.effectKey === 'natal' && size >= 56 && (
          <svg
            aria-hidden="true"
            viewBox="0 0 40 30"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-9 h-7 z-20 pointer-events-none"
            style={{
              animation: 'float 2s ease-in-out infinite',
              filter: 'drop-shadow(0 2px 5px rgba(220,38,38,0.65))',
            }}
          >
            <path d="M6 23C8 10 18 3 30 7l-6 16H6z" fill="#DC2626" />
            <circle cx="32" cy="8" r="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
            <rect x="4" y="21" width="24" height="6" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
          </svg>
        )}

        {/* GARUDA NUSANTARA: LARGE Flapping Red-White Garuda Wings + Shield */}
        {visual.effectKey === 'garuda_nusantara' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 30 36"
              className="absolute -left-6 top-1/2 -translate-y-1/2 w-8 h-9 z-20 pointer-events-none origin-right"
              style={{
                animation: 'flap-left 1.4s ease-in-out infinite',
                filter: 'drop-shadow(0 0 6px rgba(220,38,38,0.75))',
              }}
            >
              <path fill="#DC2626" d="M29 18C20 4 7 0 1 4c5 4 5 8 1 11 5 2 6 5 4 8 6-1 14-2 23-5z" />
              <path fill="#FFFFFF" d="M27 19c-7-6-13-8-18-8 3 3 3 5 1 7 4 1 10 1 17 1z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 30 36"
              className="absolute -right-6 top-1/2 -translate-y-1/2 w-8 h-9 z-20 pointer-events-none origin-left"
              style={{
                animation: 'flap-right 1.4s ease-in-out infinite',
                filter: 'drop-shadow(0 0 6px rgba(220,38,38,0.75))',
              }}
            >
              <path fill="#DC2626" d="M1 18C10 4 23 0 29 4c-5 4-5 8-1 11-5 2-6 5-4 8-6-1-14-2-23-5z" />
              <path fill="#FFFFFF" d="M3 19c7-6 13-8 18-8-3 3-3 5-1 7-4 1-10 1-17 1z" />
            </svg>
            {size >= 56 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 28"
                className="absolute -top-4 left-1/2 -translate-x-1/2 w-6 h-7 z-20 pointer-events-none"
                style={{ filter: 'drop-shadow(0 2px 5px rgba(220,38,38,0.6))' }}
              >
                <path d="M12 2l9 4v8c0 6-4 10-9 12-5-2-9-6-9-12V6l9-4z" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
                <path d="M4 14h16c-.5 5-4 8.5-8 10-4-1.5-7.5-5-8-10z" fill="#FFFFFF" />
              </svg>
            )}
          </>
        )}

        {/* API PHOENIX 3D: Flapping Phoenix Bird + Long Fire Tail */}
        {visual.effectKey === 'api_phoenix' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 32 38"
              className="absolute -left-6 top-1/2 -translate-y-1/2 w-8 h-9 z-20 pointer-events-none origin-right"
              style={{
                animation: 'flap-left 1s ease-in-out infinite',
                filter: 'drop-shadow(0 0 8px #FF453A)',
              }}
            >
              <path fill="#FF453A" d="M31 20C21 4 7 0 1 5c5 4 5 8 0 12 6 2 7 5 4 9 7-1 16-2 26-6z" />
              <path fill="#FFD60A" d="M27 20c-7-9-13-11-18-8 3 3 3 5 0 8 4 1 11 1 18 0z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 32 38"
              className="absolute -right-6 top-1/2 -translate-y-1/2 w-8 h-9 z-20 pointer-events-none origin-left"
              style={{
                animation: 'flap-right 1s ease-in-out infinite',
                filter: 'drop-shadow(0 0 8px #FF453A)',
              }}
            >
              <path fill="#FF453A" d="M1 20C11 4 25 0 31 5c-5 4-5 8 0 12-6 2-7 5-4 9-7-1-16-2-26-6z" />
              <path fill="#FFD60A" d="M5 20c7-9 13-11 18-8-3 3-3 5 0 8-4 1-11 1-18 0z" />
            </svg>
          </>
        )}

        {/* NAGA: Green Dragon Head with Glowing Eyes on Top */}
        {visual.effectKey === 'naga' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 36 26"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-9 h-7 z-20 pointer-events-none"
            style={{
              animation: 'float 2s ease-in-out infinite',
              filter: 'drop-shadow(0 0 7px #10B981)',
            }}
          >
            <path fill="#059669" stroke="#064E3B" strokeWidth="1" d="M8 22L4 8l7 4L18 3l7 9 7-4-4 14H8z" />
            <circle cx="13" cy="14" r="2.2" fill="#A3E635" />
            <circle cx="23" cy="14" r="2.2" fill="#A3E635" />
            <circle cx="13" cy="14" r="1" fill="#FEF08A" />
            <circle cx="23" cy="14" r="1" fill="#FEF08A" />
          </svg>
        )}

        {/* LEGENDA: Large Gold Crown */}
        {visual.effectKey === 'legenda_nongkrong' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 32 20"
            className="absolute -top-5 left-1/2 w-8 h-5 z-20 pointer-events-none nz-crown-rock"
            style={{ filter: 'drop-shadow(0 0 8px #D97706)' }}
          >
            <path fill="#FFD60A" stroke="#92400E" strokeWidth="1.2" d="M3 18L1 5l8 5.5L16 1l7 9.5L31 5l-2 13H3z" />
            <circle cx="16" cy="11" r="2" fill="#FFFBEB" />
          </svg>
        )}

        {/* SULTAN: Sultan Luxury Gold Crown */}
        {visual.effectKey === 'sultan' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 32 22"
            className="absolute -top-5 left-1/2 w-8 h-5 z-20 pointer-events-none nz-crown-rock"
            style={{ filter: 'drop-shadow(0 0 8px #D97706)' }}
          >
            <path fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" d="M4 19C4 8 10 3 16 3s12 5 12 16H4z" />
            <rect x="3" y="16" width="26" height="4" rx="2" fill="#FFD60A" stroke="#78350F" strokeWidth="1" />
            <polygon points="16,6 19,10 16,14 13,10" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.8" />
          </svg>
        )}

        {/* KRISTAL ES 3D: Sparkling Ice Crown */}
        {visual.effectKey === 'kristal_es' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 32 20"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-8 h-5 z-20 pointer-events-none"
            style={{
              animation: 'twinkle 1.8s ease-in-out infinite',
              filter: 'drop-shadow(0 0 7px #38BDF8)',
            }}
          >
            <polygon points="4,18 7,7 12,13 16,2 20,13 25,7 28,18" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.2" />
            <polygon points="16,2 18,13 16,18 14,13" fill="#FFFFFF" fillOpacity="0.7" />
          </svg>
        )}

        {/* LEBARAN: Spinning Ketupat */}
        {visual.effectKey === 'lebaran' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-6 h-6 z-20 pointer-events-none nz-spin-4s"
            style={{ filter: 'drop-shadow(0 0 6px #FFD60A)' }}
          >
            <polygon points="12,2 22,12 12,22 2,12" fill="#16A34A" stroke="#FFD60A" strokeWidth="1.8" />
            <line x1="7" y1="7" x2="17" y2="17" stroke="#FFD60A" strokeWidth="1.3" />
            <line x1="17" y1="7" x2="7" y2="17" stroke="#FFD60A" strokeWidth="1.3" />
          </svg>
        )}

        {/* KEMERDEKAAN: Waving Red-White Flag */}
        {visual.effectKey === 'kemerdekaan' && size >= 56 && (
          <svg
            aria-hidden="true"
            viewBox="0 0 32 22"
            className="absolute -top-5 left-1/2 -translate-x-1/2 w-8 h-6 z-20 pointer-events-none"
            style={{
              animation: 'wave 1.2s ease-in-out infinite',
              filter: 'drop-shadow(0 2px 5px rgba(220,38,38,0.6))',
            }}
          >
            <rect x="3" y="2" width="2" height="19" fill="#9CA3AF" rx="1" />
            <rect x="5" y="3" width="23" height="7" fill="#DC2626" />
            <rect x="5" y="10" width="23" height="7" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="0.6" />
          </svg>
        )}

        {/* ROCKSTAR GUITAR: Detailed Electric Guitar & Music Notes */}
        {visual.effectKey === 'rockstar' && size >= 44 && (
          <>
            {/* Detailed Flying-V / Electric Guitar on right rim */}
            <svg
              aria-hidden="true"
              viewBox="0 0 42 56"
              className={
                size >= 64
                  ? 'absolute -right-6 -bottom-1 w-10 h-14 z-20 pointer-events-none rotate-[14deg]'
                  : 'absolute -right-3 -bottom-1 w-6 h-8 z-20 pointer-events-none rotate-[14deg]'
              }
              style={{
                animation: 'float 1.7s ease-in-out infinite',
                filter: 'drop-shadow(0 0 8px rgba(239,68,68,0.85))',
              }}
            >
              <defs>
                <linearGradient id="nzGuitarBody" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#EF4444" />
                  <stop offset="55%" stopColor="#B91C1C" />
                  <stop offset="100%" stopColor="#18181B" />
                </linearGradient>
              </defs>
              {/* Headstock */}
              <polygon points="27,3 35,2 33,10 28,11" fill="#18181B" stroke="#FACC15" strokeWidth="1" />
              <circle cx="34" cy="4.2" r="1.1" fill="#FACC15" />
              <circle cx="33.5" cy="7.2" r="1.1" fill="#FACC15" />
              {/* Guitar Neck & Frets */}
              <rect x="20.5" y="9" width="4.4" height="20" rx="1" transform="rotate(24 22.7 19)" fill="#27272A" stroke="#D4D4D8" strokeWidth="0.7" />
              {/* Electric Guitar Body */}
              <path
                d="M17 25 L26 29 L31 45 C31 49 27 51 23 48 L17 42 L11 49 C7 50 5 46 7 41 L12 28 C13.5 25 15.2 24.4 17 25 Z"
                fill="url(#nzGuitarBody)"
                stroke="#FACC15"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Pickguard & Pickups */}
              <rect x="14.5" y="33" width="8" height="2.4" rx="0.8" transform="rotate(24 18.5 34.2)" fill="#F4F4F5" />
              <rect x="13" y="37" width="8" height="2.4" rx="0.8" transform="rotate(24 17 38.2)" fill="#111827" stroke="#FACC15" strokeWidth="0.6" />
              {/* Strings */}
              <line x1="29.5" y1="9" x2="17" y2="39" stroke="#FDE047" strokeWidth="0.6" strokeOpacity="0.85" />
              <line x1="30.8" y1="9.5" x2="18.5" y2="39.5" stroke="#FFFFFF" strokeWidth="0.55" strokeOpacity="0.8" />
            </svg>

            {/* Glowing Rock Note on top-left rim */}
            {size >= 56 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="absolute -left-3.5 -top-2.5 w-6 h-6 z-20 pointer-events-none"
                style={{
                  animation: 'twinkle 1.5s ease-in-out infinite',
                  filter: 'drop-shadow(0 0 6px #FACC15)',
                }}
              >
                <path
                  d="M9 17.5a2.5 2.5 0 1 1-1.5-2.3V6l11-2.5v10.2a2.5 2.5 0 1 1-1.5-2.3V6.8L9 8.6v8.9z"
                  fill="#FACC15"
                  stroke="#EA580C"
                  strokeWidth="0.8"
                />
              </svg>
            )}
          </>
        )}

        {/* PINK ROCKSTAR: Cute Pastel Pink Electric Guitar with Ribbon Bow & Heart */}
        {visual.effectKey === 'rockstar_pink' && size >= 44 && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 42 56"
              className={
                size >= 64
                  ? 'absolute -right-6 -bottom-1 w-10 h-14 z-20 pointer-events-none rotate-[14deg]'
                  : 'absolute -right-3 -bottom-1 w-6 h-8 z-20 pointer-events-none rotate-[14deg]'
              }
              style={{
                animation: 'float 1.7s ease-in-out infinite',
                filter: 'drop-shadow(0 0 8px rgba(244,114,182,0.9))',
              }}
            >
              <defs>
                <linearGradient id="nzPinkGuitarBody" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FBCFE8" />
                  <stop offset="52%" stopColor="#F472B6" />
                  <stop offset="100%" stopColor="#DB2777" />
                </linearGradient>
              </defs>
              {/* Headstock */}
              <polygon points="27,3 35,2 33,10 28,11" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1" />
              <circle cx="34" cy="4.2" r="1.1" fill="#FDE047" />
              <circle cx="33.5" cy="7.2" r="1.1" fill="#FDE047" />
              {/* Guitar Neck */}
              <rect x="20.5" y="9" width="4.4" height="20" rx="1.2" transform="rotate(24 22.7 19)" fill="#FDF2F8" stroke="#F472B6" strokeWidth="0.7" />
              {/* Cute Ribbon Bow on Guitar Neck */}
              <g transform="translate(24 14) rotate(24)">
                <path d="M0 0 C-3.5 -2.5 -4.5 2 0 1.2 C4.5 2 3.5 -2.5 0 0 Z" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.6" />
                <circle cx="0" cy="0.4" r="1.1" fill="#FDE047" />
              </g>
              {/* Cute Pink Electric Guitar Body */}
              <path
                d="M17 25 L26 29 L31 45 C31 49 27 51 23 48 L17 42 L11 49 C7 50 5 46 7 41 L12 28 C13.5 25 15.2 24.4 17 25 Z"
                fill="url(#nzPinkGuitarBody)"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* White Pearl Pickguard & Pink Pickups */}
              <rect x="14.5" y="33" width="8" height="2.4" rx="1" transform="rotate(24 18.5 34.2)" fill="#FFFFFF" />
              <rect x="13" y="37" width="8" height="2.4" rx="1" transform="rotate(24 17 38.2)" fill="#FDE047" stroke="#EC4899" strokeWidth="0.6" />
              {/* Tiny Cute Heart Inlay */}
              <path
                d="M19.5 43.2 C17.8 41.8 17.5 40.3 18.5 39.7 C19.2 39.3 19.7 40.1 19.7 40.1 C19.7 40.1 20.4 39.4 21 39.9 C21.9 40.6 21.4 42.1 19.5 43.2 Z"
                fill="#FFFFFF"
                opacity="0.95"
              />
              {/* Gleaming Strings */}
              <line x1="29.5" y1="9" x2="17" y2="39" stroke="#FDE047" strokeWidth="0.6" strokeOpacity="0.9" />
              <line x1="30.8" y1="9.5" x2="18.5" y2="39.5" stroke="#FFFFFF" strokeWidth="0.55" strokeOpacity="0.85" />
            </svg>

            {/* Glowing Pink Music Note + Heart on top-left rim */}
            {size >= 56 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="absolute -left-3.5 -top-2.5 w-6 h-6 z-20 pointer-events-none"
                style={{
                  animation: 'twinkle 1.5s ease-in-out infinite',
                  filter: 'drop-shadow(0 0 6px #F472B6)',
                }}
              >
                <path
                  d="M9 17.5a2.5 2.5 0 1 1-1.5-2.3V6l11-2.5v10.2a2.5 2.5 0 1 1-1.5-2.3V6.8L9 8.6v8.9z"
                  fill="#F472B6"
                  stroke="#FFFFFF"
                  strokeWidth="0.85"
                />
              </svg>
            )}
          </>
        )}

        {/* SAKURA PINK: Realistic 3D Cherry Blossom Cluster on Top Rim */}
        {visual.effectKey === 'sakura_pink' && size >= 44 && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 64 36"
              className={
                size >= 64
                  ? 'absolute -top-5 left-1/2 -translate-x-1/2 w-16 h-9 z-20 pointer-events-none'
                  : 'absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-6 z-20 pointer-events-none'
              }
              style={{
                animation: paused ? undefined : 'float 2.2s ease-in-out infinite',
                filter: 'drop-shadow(0 2px 6px rgba(244,114,182,0.78))',
              }}
            >
              <defs>
                <radialGradient id={`sakCluster-${uid}`} cx="35%" cy="30%" r="75%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#FBCFE8" />
                  <stop offset="100%" stopColor="#EC4899" />
                </radialGradient>
              </defs>
              {/* Fresh Mint-Green Sakura Leaves */}
              <path d="M18 21 C10 15 8 10 14 9 C18 9 22 14 23 20 Z" fill="#4ADE80" stroke="#16A34A" strokeWidth="0.8" />
              <path d="M46 21 C54 15 56 10 50 9 C46 9 42 14 41 20 Z" fill="#4ADE80" stroke="#16A34A" strokeWidth="0.8" />
              {/* Center Big 5-Notched Sakura Blossom */}
              <g transform="translate(32 17)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    transform={`rotate(${deg})`}
                    d="M0 0 C-3.2 -4.8 -4.4 -10.8 -1.8 -12.6 L0 -9.8 L1.8 -12.6 C4.4 -10.8 3.2 -4.8 0 0 Z"
                    fill={`url(#sakCluster-${uid})`}
                    stroke="#FFFFFF"
                    strokeWidth="0.7"
                  />
                ))}
                <circle cx="0" cy="0" r="2.6" fill="#FACC15" stroke="#BE185D" strokeWidth="0.6" />
                {[0, 60, 120, 180, 240, 300].map((d) => (
                  <circle key={d} cx={Math.cos((d * Math.PI) / 180) * 3.8} cy={Math.sin((d * Math.PI) / 180) * 3.8} r="0.65" fill="#BE185D" />
                ))}
              </g>
              {/* Left & Right Side Mini Sakura Blossoms */}
              <g transform="translate(17 22) scale(0.62)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    transform={`rotate(${deg})`}
                    d="M0 0 C-3 -4.5 -4 -10 -1.6 -11.8 L0 -9.2 L1.6 -11.8 C4 -10 3 -4.5 0 0 Z"
                    fill={`url(#sakCluster-${uid})`}
                    stroke="#FFFFFF"
                    strokeWidth="0.7"
                  />
                ))}
                <circle cx="0" cy="0" r="2.3" fill="#FDE047" />
              </g>
              <g transform="translate(47 22) scale(0.62)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <path
                    key={deg}
                    transform={`rotate(${deg})`}
                    d="M0 0 C-3 -4.5 -4 -10 -1.6 -11.8 L0 -9.2 L1.6 -11.8 C4 -10 3 -4.5 0 0 Z"
                    fill={`url(#sakCluster-${uid})`}
                    stroke="#FFFFFF"
                    strokeWidth="0.7"
                  />
                ))}
                <circle cx="0" cy="0" r="2.3" fill="#FDE047" />
              </g>
            </svg>
          </>
        )}

        {/* KUCING PITA PINK: Realistic Fluffy Pink Cat Ears + Layered Satin Ribbon Bow */}
        {visual.effectKey === 'kucing_pita_pink' && size >= 44 && (
          <>
            <div
              aria-hidden="true"
              className={
                size >= 64
                  ? 'absolute -top-4 left-1/2 -translate-x-1/2 w-[74px] flex justify-between pointer-events-none z-20'
                  : 'absolute -top-2.5 left-1/2 -translate-x-1/2 w-[46px] flex justify-between pointer-events-none z-20'
              }
            >
              <svg viewBox="0 0 26 26" className={`${size >= 64 ? 'w-7 h-7' : 'w-4.5 h-4.5'} -rotate-12 ${paused ? '' : 'nz-ear-wiggle'}`} style={{ filter: 'drop-shadow(0 2px 5px rgba(236,72,153,0.7))' }}>
                <path d="M4 23 C4 12 7 4 12 3 C17 4 21 12 23 21 Z" fill="#FBCFE8" stroke="#FFFFFF" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M8 20 C8 13 10 8 12.5 7.5 C15 8 17.5 13 18.5 18.5 Z" fill="#EC4899" opacity="0.78" />
              </svg>
              <svg viewBox="0 0 26 26" className={`${size >= 64 ? 'w-7 h-7' : 'w-4.5 h-4.5'} rotate-12 ${paused ? '' : 'nz-ear-wiggle'}`} style={{ filter: 'drop-shadow(0 2px 5px rgba(236,72,153,0.7))' }}>
                <path d="M22 23 C22 12 19 4 14 3 C9 4 5 12 3 21 Z" fill="#FBCFE8" stroke="#FFFFFF" strokeWidth="1.3" strokeLinejoin="round" />
                <path d="M18 20 C18 13 16 8 13.5 7.5 C11 8 8.5 13 7.5 18.5 Z" fill="#EC4899" opacity="0.78" />
              </svg>
            </div>
            {/* Layered Satin Pink Bow Centered at Bottom-Right / Top Rim */}
            <svg
              aria-hidden="true"
              viewBox="0 0 36 28"
              className={
                size >= 64
                  ? 'absolute -bottom-3 -right-2.5 w-9 h-7 z-20 pointer-events-none rotate-[14deg]'
                  : 'absolute -bottom-2 -right-1.5 w-6 h-5 z-20 pointer-events-none rotate-[14deg]'
              }
              style={{
                animation: paused ? undefined : 'float 1.9s ease-in-out infinite',
                filter: 'drop-shadow(0 2px 6px rgba(236,72,153,0.8))',
              }}
            >
              {/* Hanging Ribbon Tails */}
              <path d="M16 14 L9 25 L14 23 L17 15 Z" fill="#DB2777" stroke="#FFF1F2" strokeWidth="0.7" />
              <path d="M20 14 L27 25 L22 23 L19 15 Z" fill="#DB2777" stroke="#FFF1F2" strokeWidth="0.7" />
              {/* Bow Loops */}
              <path d="M17 12 C8 3 2 6 3 13 C4 18 10 17 17 13 Z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.9" />
              <path d="M19 12 C28 3 34 6 33 13 C32 18 26 17 19 13 Z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.9" />
              <ellipse cx="9" cy="10" rx="2.5" ry="1.2" transform="rotate(-18 9 10)" fill="#FFF1F2" opacity="0.65" />
              <ellipse cx="27" cy="10" rx="2.5" ry="1.2" transform="rotate(18 27 10)" fill="#FFF1F2" opacity="0.65" />
              {/* Center Pearl Knot */}
              <circle cx="18" cy="12.5" r="3" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.9" />
              <circle cx="17.2" cy="11.7" r="1" fill="#FDE047" />
            </svg>
          </>
        )}

        {/* PETIR STORM: 3D Crackling Electric Lightning Bolts Flanking & Top */}
        {visual.effectKey === 'petir_cool' && size >= 44 && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 28 42"
              className={
                size >= 64
                  ? `absolute -left-5 top-1/2 -translate-y-1/2 w-7 h-10 z-20 pointer-events-none ${paused ? '' : 'nz-lightning-flash'}`
                  : `absolute -left-3 top-1/2 -translate-y-1/2 w-4.5 h-7 z-20 pointer-events-none ${paused ? '' : 'nz-lightning-flash'}`
              }
              style={{ filter: 'drop-shadow(0 0 8px #00F0FF)' }}
            >
              <polygon points="18,2 5,21 14,21 9,40 24,18 15,18" fill="#E0F2FE" stroke="#00F0FF" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 28 42"
              className={
                size >= 64
                  ? `absolute -right-5 top-1/2 -translate-y-1/2 w-7 h-10 z-20 pointer-events-none ${paused ? '' : 'nz-lightning-flash'}`
                  : `absolute -right-3 top-1/2 -translate-y-1/2 w-4.5 h-7 z-20 pointer-events-none ${paused ? '' : 'nz-lightning-flash'}`
              }
              style={{ filter: 'drop-shadow(0 0 8px #00F0FF)', animationDelay: '0.35s' }}
            >
              <polygon points="10,2 23,21 14,21 19,40 4,18 13,18" fill="#E0F2FE" stroke="#00F0FF" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </>
        )}

        {/* SAMURAI SHOGUN: Authentic Kabuto Helmet Crest + Crossed Katana Blades */}
        {visual.effectKey === 'samurai_cool' && size >= 44 && (
          <>
            {/* Left & Right Crossed Katana Swords Flanking Rim */}
            <svg
              aria-hidden="true"
              viewBox="0 0 36 52"
              className={
                size >= 64
                  ? `absolute -left-6 -bottom-1 w-9 h-12 z-20 pointer-events-none -rotate-[18deg] ${paused ? '' : 'nz-katana-slash'}`
                  : 'absolute -left-3 -bottom-1 w-5.5 h-8 z-20 pointer-events-none -rotate-[18deg]'
              }
              style={{ filter: 'drop-shadow(0 0 6px rgba(220,38,38,0.85))' }}
            >
              {/* Curved Steel Katana Blade */}
              <path d="M18 3 C21 14 21 26 19 36 L16 36 C17.5 26 17.5 14 15.5 5 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.8" />
              {/* Gold Tsuba Handguard */}
              <ellipse cx="17.5" cy="37" rx="4.5" ry="1.6" fill="#FACC15" stroke="#78350F" strokeWidth="0.7" />
              {/* Crimson Wrapped Hilt */}
              <rect x="15.8" y="38.5" width="3.4" height="10" rx="1" fill="#991B1B" stroke="#FACC15" strokeWidth="0.6" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 36 52"
              className={
                size >= 64
                  ? `absolute -right-6 -bottom-1 w-9 h-12 z-20 pointer-events-none rotate-[18deg] ${paused ? '' : 'nz-katana-slash'}`
                  : 'absolute -right-3 -bottom-1 w-5.5 h-8 z-20 pointer-events-none rotate-[18deg]'
              }
              style={{ filter: 'drop-shadow(0 0 6px rgba(220,38,38,0.85))' }}
            >
              <path d="M18 3 C15 14 15 26 17 36 L20 36 C18.5 26 18.5 14 20.5 5 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.8" />
              <ellipse cx="18.5" cy="37" rx="4.5" ry="1.6" fill="#FACC15" stroke="#78350F" strokeWidth="0.7" />
              <rect x="16.8" y="38.5" width="3.4" height="10" rx="1" fill="#991B1B" stroke="#FACC15" strokeWidth="0.6" />
            </svg>

            {/* Authentic Samurai Kabuto Helmet & Golden Kuwagata Horns on Top */}
            {size >= 56 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 54 32"
                className="absolute -top-6 left-1/2 -translate-x-1/2 w-13 h-8 z-20 pointer-events-none"
                style={{ filter: 'drop-shadow(0 2px 7px rgba(220,38,38,0.75))' }}
              >
                {/* Sweeping Golden Kuwagata Horns */}
                <path d="M24 17 C16 14 10 7 9 1 C14 5 18 11 26 14 Z" fill="#FACC15" stroke="#78350F" strokeWidth="0.8" />
                <path d="M30 17 C38 14 44 7 45 1 C40 5 36 11 28 14 Z" fill="#FACC15" stroke="#78350F" strokeWidth="0.8" />
                {/* Dark Lacquered Steel Kabuto Dome + Crimson Shikoro Plates */}
                <path d="M13 24 C14 12 20 8 27 8 C34 8 40 12 41 24 Z" fill="#18181B" stroke="#FACC15" strokeWidth="1" />
                <path d="M10 27 L14 22 L40 22 L44 27 Z" fill="#DC2626" stroke="#FACC15" strokeWidth="0.8" />
                {/* Center Crimson Shogun Crest */}
                <circle cx="27" cy="14.5" r="2.6" fill="#DC2626" stroke="#FEF08A" strokeWidth="0.8" />
              </svg>
            )}
          </>
        )}

        {/* ELANG EMAS: Sculpted 3D Golden Eagle Crest + Flapping Golden Wings */}
        {visual.effectKey === 'elang_emas' && size >= 44 && (
          <>
            {/* Multi-Feathered Flapping Golden Wings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 34 40"
              className={
                size >= 64
                  ? 'absolute -left-7 top-1/2 -translate-y-1/2 w-8 h-10 z-20 pointer-events-none origin-right'
                  : 'absolute -left-4 top-1/2 -translate-y-1/2 w-5 h-6 z-20 pointer-events-none origin-right'
              }
              style={{
                animation: paused ? undefined : 'flap-left 1.3s ease-in-out infinite',
                filter: 'drop-shadow(0 0 7px #D4AF37)',
              }}
            >
              <path d="M33 21 C23 4 7 0 1 5 C6 9 6 13 1 16 C7 18 8 21 5 25 C11 24 12 27 9 31 C17 29 25 26 33 21 Z" fill={`url(#eagleWing-${uid})`} stroke="#78350F" strokeWidth="0.9" />
              <path d="M30 21 C21 11 13 9 7 10 C10 13 10 15 8 17 C14 18 22 19 30 21 Z" fill="#FEF08A" opacity="0.72" />
              <defs>
                <linearGradient id={`eagleWing-${uid}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FEF08A" />
                  <stop offset="55%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#92400E" />
                </linearGradient>
              </defs>
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 34 40"
              className={
                size >= 64
                  ? 'absolute -right-7 top-1/2 -translate-y-1/2 w-8 h-10 z-20 pointer-events-none origin-left'
                  : 'absolute -right-4 top-1/2 -translate-y-1/2 w-5 h-6 z-20 pointer-events-none origin-left'
              }
              style={{
                animation: paused ? undefined : 'flap-right 1.3s ease-in-out infinite',
                filter: 'drop-shadow(0 0 7px #D4AF37)',
              }}
            >
              <path d="M1 21 C11 4 27 0 33 5 C28 9 28 13 33 16 C27 18 26 21 29 25 C23 24 22 27 25 31 C17 29 9 26 1 21 Z" fill={`url(#eagleWingR-${uid})`} stroke="#78350F" strokeWidth="0.9" />
              <path d="M4 21 C13 11 21 9 27 10 C24 13 24 15 26 17 C20 18 12 19 4 21 Z" fill="#FEF08A" opacity="0.72" />
              <defs>
                <linearGradient id={`eagleWingR-${uid}`} x1="1" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FEF08A" />
                  <stop offset="55%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#92400E" />
                </linearGradient>
              </defs>
            </svg>

            {/* Sculpted 3D Golden Eagle Head Crest Perched on Top */}
            {size >= 56 && (
              <svg
                aria-hidden="true"
                viewBox="0 0 42 28"
                className="absolute -top-6 left-1/2 -translate-x-1/2 w-11 h-7 z-20 pointer-events-none"
                style={{
                  animation: paused ? undefined : 'float 2s ease-in-out infinite',
                  filter: 'drop-shadow(0 2px 7px rgba(212,175,55,0.9))',
                }}
              >
                {/* Plumage Crown */}
                <path d="M9 24 C10 11 16 5 23 4 L20 8 L26 6 L24 10 C29 10 34 14 35 19 C32 18 29 19 28 24 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="0.9" />
                {/* Sharp Hooked Golden Eagle Beak */}
                <path d="M28 14 C34 13 39 16 39 21 C36 18 33 19 29 20 Z" fill="#FEF08A" stroke="#78350F" strokeWidth="0.8" />
                {/* Fierce Brow & Glowing Amber Eye */}
                <line x1="21" y1="12.5" x2="27" y2="14" stroke="#78350F" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="24" cy="15" r="1.4" fill="#FEF9C3" stroke="#78350F" strokeWidth="0.5" />
              </svg>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] active:scale-[0.97] transition-transform duration-150"
        aria-label={`Buka profil ${player?.username || 'pengguna'}`}
      >
        {renderedAvatar}
      </button>
    );
  }

  return renderedAvatar;
};

export const Avatar = React.memo(AvatarComponent);

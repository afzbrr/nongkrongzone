import React, { useEffect, useId, useState } from 'react';
import { Check, Coins, Edit3, Flame, Heart, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import type { ChatStreakInfo } from '../types';

interface MochiPetProps {
  streak: ChatStreakInfo;
  size?: number;
  patBurst?: boolean;
}

export const MochiStreakPetSvg: React.FC<MochiPetProps> = ({
  streak,
  size = 44,
  patBurst = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const isBroken = streak.pet_stage === 'broken' || streak.pet_mood === 'broken' || Boolean(streak.can_restore);
  const isUnlitToday = !streak.today_completed || streak.pet_mood === 'waiting' || streak.pet_mood === 'sleeping';
  const isGray = isBroken || isUnlitToday;
  const isHappy = streak.pet_mood === 'happy' && !isGray;
  const stage = streak.pet_stage;

  const bodyStart = isGray ? '#E5E7EB' : stage === 'royal' ? '#FFF4D6' : '#FFF7ED';
  const bodyEnd = isGray ? '#CBD5E1' : stage === 'aura' ? '#FFD6C4' : '#FFE4CC';
  const earInner = isGray ? '#CBD5E1' : '#FDA4AF';
  const cheekColor = isGray ? '#94A3B8' : '#FB7185';
  const flameOuter = isGray ? '#94A3B8' : stage === 'royal' ? '#F59E0B' : '#FF5E3A';
  const flameInner = isGray ? '#CBD5E1' : stage === 'royal' ? '#FEF08A' : '#FFD60A';
  const outlineColor = isGray ? '#64748B' : '#9A3412';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        patBurst
          ? 'nz-mochi-pat'
          : isBroken
            ? 'nz-mochi-sad'
            : isHappy
              ? 'nz-mochi-bounce'
              : 'nz-mochi-sway'
      }`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 80 80"
        width={size}
        height={size}
        className="overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`mochi-body-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={bodyStart} />
            <stop offset="100%" stopColor={bodyEnd} />
          </linearGradient>
          <linearGradient id={`mochi-flame-${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={flameOuter} />
            <stop offset="100%" stopColor={flameInner} />
          </linearGradient>
          <radialGradient id={`mochi-aura-${uid}`} cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor={isGray ? '#94A3B8' : '#FF7A59'} stopOpacity={isGray ? '0.18' : '0.4'} />
            <stop offset="100%" stopColor={isGray ? '#94A3B8' : '#FF7A59'} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Aura glow for 50+ / 200+ */}
        {(stage === 'aura' || stage === 'royal') && !isBroken && (
          <circle cx="40" cy="46" r="34" fill={`url(#mochi-aura-${uid})`} />
        )}

        {/* Cute fluttering mini wings for 50+ / 200+ */}
        {(stage === 'aura' || stage === 'royal') && !isBroken && (
          <g className={!isGray ? 'nz-mochi-wings' : undefined} style={{ transformOrigin: '40px 48px' }}>
            <path
              d="M15 44 C5 35, 3 47, 12 52 C8 55, 11 60, 18 55 Z"
              fill={isGray ? '#CBD5E1' : '#FDBA74'}
              stroke={isGray ? '#64748B' : '#EA580C'}
              strokeWidth="1.4"
            />
            <path
              d="M65 44 C75 35, 77 47, 68 52 C72 55, 69 60, 62 55 Z"
              fill={isGray ? '#CBD5E1' : '#FDBA74'}
              stroke={isGray ? '#64748B' : '#EA580C'}
              strokeWidth="1.4"
            />
          </g>
        )}

        {/* Ground squish shadow */}
        <ellipse cx="40" cy="72" rx="22" ry="4.5" fill="rgba(0,0,0,0.22)" />

        {/* Cute rounded cat/mochi ears */}
        <g className="nz-mochi-ears" style={{ transformOrigin: '40px 34px' }}>
          <path
            d="M18 33 C15 20, 24 17, 31 27 Z"
            fill={`url(#mochi-body-${uid})`}
            stroke={outlineColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M20.5 30 C19 23.5, 24 22, 27.5 27 Z" fill={earInner} opacity="0.85" />

          <path
            d="M62 33 C65 20, 56 17, 49 27 Z"
            fill={`url(#mochi-body-${uid})`}
            stroke={outlineColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M59.5 30 C61 23.5, 56 22, 52.5 27 Z" fill={earInner} opacity="0.85" />
        </g>

        {/* Flame tuft sprout on top of head */}
        <g className={!isGray ? 'nz-flame-flicker' : undefined} style={{ transformOrigin: '40px 25px' }}>
          <path
            d="M40 5 C45 12, 49 17, 47 23 C45 26, 35 26, 33 23 C31 17, 35 12, 40 5 Z"
            fill={`url(#mochi-flame-${uid})`}
          />
          <path
            d="M40 12 C42.5 16, 44 19, 43 22 C41.8 24, 38.2 24, 37 22 C36 19, 37.5 16, 40 12 Z"
            fill={isGray ? '#E2E8F0' : '#FFFBEB'}
            opacity="0.9"
          />
        </g>

        {/* Royal tilted crown for 200+ streak */}
        {stage === 'royal' && !isBroken && (
          <g transform="translate(47, 11) rotate(14)">
            <path
              d="M0 11 L2 2 L7 7 L12 0 L17 7 L22 2 L24 11 Z"
              fill={isGray ? '#CBD5E1' : '#FACC15'}
              stroke={isGray ? '#64748B' : '#B45309'}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="8" r="2" fill={isGray ? '#94A3B8' : '#EF4444'} />
          </g>
        )}

        {/* Chubby squishy body */}
        <path
          d="M14 48 C14 31, 25 23, 40 23 C55 23, 66 31, 66 48 C66 63, 56 70, 40 70 C24 70, 14 63, 14 48 Z"
          fill={`url(#mochi-body-${uid})`}
          stroke={outlineColor}
          strokeWidth="2.3"
        />

        {/* Soft creamy belly highlight */}
        <ellipse
          cx="40"
          cy="56"
          rx="16"
          ry="9.5"
          fill={isGray ? '#F1F5F9' : '#FFFFFF'}
          opacity="0.72"
        />

        {/* Cozy knit scarf for 14+ days */}
        {(stage === 'scarf' || stage === 'aura' || stage === 'royal') && !isBroken && (
          <g>
            <path
              d="M19 53 C28 58, 52 58, 61 53 C62 56, 60 59, 57 60 C46 64, 34 64, 23 60 C20 59, 18 56, 19 53 Z"
              fill={isGray ? '#94A3B8' : '#FF6B6B'}
              stroke={outlineColor}
              strokeWidth="1.5"
            />
            <path
              d="M46 57 L53 67 L45 69 L41 59 Z"
              fill={isGray ? '#CBD5E1' : '#FF8787'}
              stroke={outlineColor}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <line x1="29" y1="57" x2="31" y2="62" stroke={isGray ? '#E2E8F0' : '#FFF'} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="39" y1="58" x2="39" y2="63" stroke={isGray ? '#E2E8F0' : '#FFF'} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}

        {/* Rosy cheeks */}
        <ellipse cx="24" cy="46" rx="5.2" ry="3.2" fill={cheekColor} opacity={isGray ? 0.35 : 0.62} />
        <ellipse cx="56" cy="46" rx="5.2" ry="3.2" fill={cheekColor} opacity={isGray ? 0.35 : 0.62} />

        {/* Expressive eyes */}
        {isBroken ? (
          <g>
            <path
              d="M25 40 Q29 43 33 40"
              fill="none"
              stroke="#334155"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M47 40 Q51 43 55 40"
              fill="none"
              stroke="#334155"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Cute band-aid on cheek */}
            <g transform="translate(51, 45) rotate(-18)">
              <rect
                x="0"
                y="0"
                width="12"
                height="6.5"
                rx="3"
                fill="#FDE68A"
                stroke="#B45309"
                strokeWidth="1"
              />
              <circle cx="4.5" cy="3.2" r="0.7" fill="#D97706" />
              <circle cx="7.5" cy="3.2" r="0.7" fill="#D97706" />
            </g>
          </g>
        ) : isHappy ? (
          <g className="nz-mochi-blink" style={{ transformOrigin: '40px 41px' }}>
            <path
              d="M25 42 Q29.5 36 34 42"
              fill="none"
              stroke="#2D1A12"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M46 42 Q50.5 36 55 42"
              fill="none"
              stroke="#2D1A12"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <g className="nz-mochi-blink" style={{ transformOrigin: '40px 40px' }}>
            <circle cx="29" cy="40.5" r="4.3" fill="#2D1A12" />
            <circle cx="27.6" cy="39" r="1.5" fill="#FFFFFF" />
            <circle cx="30.5" cy="42" r="0.8" fill="#FFFFFF" />

            <circle cx="51" cy="40.5" r="4.3" fill="#2D1A12" />
            <circle cx="49.6" cy="39" r="1.5" fill="#FFFFFF" />
            <circle cx="52.5" cy="42" r="0.8" fill="#FFFFFF" />
          </g>
        )}

        {/* Tiny cute kawaii mouth */}
        {isBroken ? (
          <path
            d="M36 48 Q40 45 44 48"
            fill="none"
            stroke="#334155"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M35.5 46 Q37.8 49 40 46.5 Q42.2 49 44.5 46"
            fill="none"
            stroke="#2D1A12"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Waving stubby paws */}
        <ellipse
          cx="15"
          cy="51"
          rx="5"
          ry="3.6"
          transform="rotate(-24 15 51)"
          fill={`url(#mochi-body-${uid})`}
          stroke={outlineColor}
          strokeWidth="2"
          className={isHappy ? 'nz-mochi-paw-left' : undefined}
        />
        <ellipse
          cx="65"
          cy="51"
          rx="5"
          ry="3.6"
          transform="rotate(24 65 51)"
          fill={`url(#mochi-body-${uid})`}
          stroke={outlineColor}
          strokeWidth="2"
          className={isHappy ? 'nz-mochi-paw-right' : undefined}
        />

        {/* Newly hatched ("Baru Netes") glowing cracked eggshell cup for Day 1-2 */}
        {stage === 'hatch' && !isBroken && (
          <g>
            {/* Warm golden hatch sparkles */}
            <path
              d="M11 26 L12.5 22 L14 26 L18 27.5 L14 29 L12.5 33 L11 29 L7 27.5 Z"
              fill={isGray ? '#CBD5E1' : '#FDE047'}
              opacity={isGray ? '0.45' : '0.92'}
            />
            <circle cx="67" cy="24" r="2.2" fill={isGray ? '#CBD5E1' : '#FDBA74'} opacity={isGray ? '0.45' : '0.95'} />
            <circle cx="69.5" cy="31" r="1.4" fill={isGray ? '#E2E8F0' : '#FEF08A'} opacity={isGray ? '0.45' : '0.9'} />
            {/* Cracked eggshell cup sitting around lower body */}
            <path
              d="M13 50 L20 55 L26 48 L33 55 L40 48 L47 55 L54 48 L60 55 L67 50 C67 64, 56 72, 40 72 C24 72, 13 64, 13 50 Z"
              fill={isGray ? '#F1F5F9' : '#FFFBEB'}
              stroke={outlineColor}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Eggshell inner crack shadow & cute shell speckles */}
            <path
              d="M21 61 Q40 67 59 61"
              fill="none"
              stroke={isGray ? '#CBD5E1' : '#FDE68A'}
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.7"
            />
            <circle cx="25" cy="60" r="1.8" fill={isGray ? '#94A3B8' : '#F59E0B'} opacity="0.45" />
            <circle cx="53" cy="62" r="2" fill={isGray ? '#94A3B8' : '#F59E0B'} opacity="0.45" />
            <circle cx="42" cy="66" r="1.4" fill={isGray ? '#94A3B8' : '#F59E0B'} opacity="0.4" />
          </g>
        )}

        {/* Mini floating heart when happy */}
        {isHappy && !isGray && (
          <path
            d="M66 20 C66 17.8, 69 17.5, 69.8 19.5 C70.6 17.5, 73.6 17.8, 73.6 20 C73.6 22.8, 69.8 25.2, 69.8 25.2 C69.8 25.2, 66 22.8, 66 20 Z"
            fill="#FB7185"
            className="nz-mochi-heart"
          />
        )}
      </svg>
    </div>
  );
};

export const GroupFlameIcon: React.FC<{
  active: boolean;
  broken?: boolean;
  royal?: boolean;
  size?: number;
}> = ({ active, broken = false, royal = false, size = 18 }) => {
  const uid = useId().replace(/:/g, '');
  const outerTop = broken ? '#E2E8F0' : royal ? '#FEF08A' : '#FFE066';
  const outerMid = broken ? '#94A3B8' : royal ? '#F59E0B' : '#FF7A00';
  const outerBot = broken ? '#64748B' : royal ? '#D97706' : '#FF3B30';

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`${active && !broken ? 'nz-flame-3d' : ''} overflow-visible shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`flame3d-aura-${uid}`} cx="50%" cy="56%" r="50%">
          <stop
            offset="0%"
            stopColor={broken ? '#94A3B8' : royal ? '#FACC15' : '#FF6B2C'}
            stopOpacity={active && !broken ? '0.52' : '0.18'}
          />
          <stop offset="100%" stopColor="#FF6B2C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`flame3d-body-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={outerTop} />
          <stop offset="52%" stopColor={outerMid} />
          <stop offset="100%" stopColor={outerBot} />
        </linearGradient>
        <linearGradient id={`flame3d-core-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor={broken ? '#F1F5F9' : '#FEF08A'} />
          <stop offset="100%" stopColor={broken ? '#CBD5E1' : '#FDBA74'} />
        </linearGradient>
      </defs>

      {/* Soft 3D Glow */}
      <circle cx="32" cy="36" r="27" fill={`url(#flame3d-aura-${uid})`} />

      {/* Ground Drop Shadow */}
      <ellipse cx="32" cy="57" rx="14" ry="3.2" fill="rgba(0,0,0,0.22)" />

      {/* 3D Sculpted Flame Outer Body */}
      <path
        d="M34 6C35 15 27 20 27 28C27 31 29.5 33.5 32 33.5C35.2 33.5 37.5 30.2 36.8 25.5C43.5 29.5 48 35.8 48 42.5C48 51.2 41 57 32 57C22.4 57 15.5 50.2 15.5 41.2C15.5 31 23 21.5 34 6Z"
        fill={`url(#flame3d-body-${uid})`}
        stroke={broken ? '#475569' : '#FFFFFF'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Glossy 3D Highlight Rim */}
      <path
        d="M23 41C23 34 26 27 31.5 18.5C29 25 27 30 27 36C27 42 29.5 47 32 49C26.5 48.5 23 45.2 23 41Z"
        fill="#FFFFFF"
        opacity={broken ? '0.25' : '0.32'}
      />

      {/* Bright Inner Core */}
      <path
        d="M32 34C35.8 37.2 38 40.8 38 44.5C38 48.8 35.3 52 31.8 52C28.2 52 25.6 48.8 25.6 44.5C25.6 40.5 28 37 32 34Z"
        fill={`url(#flame3d-core-${uid})`}
        opacity={broken ? '0.65' : '0.95'}
      />

      {/* Glossy 3D Bubble Shine */}
      <ellipse
        cx="25"
        cy="34"
        rx="2.3"
        ry="4.2"
        transform="rotate(20 25 34)"
        fill="#FFFFFF"
        opacity="0.78"
      />

      {/* Cute Floating Sparks when active */}
      {active && !broken && (
        <>
          <circle cx="17" cy="21" r="2.2" fill="#FDE047" className="nz-flame-spark" />
          <circle
            cx="47"
            cy="24"
            r="1.9"
            fill="#FDBA74"
            className="nz-flame-spark"
            style={{ animationDelay: '0.55s' }}
          />
          <path
            d="M46 11l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z"
            fill="#FEF08A"
            className="nz-flame-spark"
            style={{ animationDelay: '0.3s' }}
          />
        </>
      )}

      {/* Mini Royal Spark Crown when 200+ */}
      {royal && !broken && (
        <path
          d="M25 11L27 6L30.5 9L34 5L37.5 9L41 6L43 11Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

interface StreakNameSideBadgeProps {
  streak?: ChatStreakInfo | null;
  patBurst?: boolean;
  compact?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}

export const StreakNameSideBadge: React.FC<StreakNameSideBadgeProps> = ({
  streak,
  patBurst = false,
  compact = false,
  onClick,
}) => {
  if (!streak) return null;
  if (!streak.is_active && !streak.can_restore) return null;

  const isBroken = streak.can_restore;
  const isGray = isBroken || !streak.today_completed;
  const isRoyal = streak.streak_count >= 200;

  const content = (
    <span className="inline-flex flex-col items-center justify-center shrink-0 leading-none select-none">
      <MochiStreakPetSvg streak={streak} size={compact ? 21 : 24} patBurst={patBurst} />
      <span
        className="inline-flex items-center gap-0.5 font-extrabold tabular-nums tracking-tight -mt-0.5 text-[9.5px] leading-none"
        style={{
          color: isGray ? 'var(--nz-text-muted)' : isRoyal ? '#FBBF24' : '#FF7A2F',
        }}
      >
        <GroupFlameIcon active={!isGray} broken={isGray} royal={isRoyal} size={10} />
        <span>{isBroken ? `${streak.broken_streak}!` : streak.display_streak}</span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center justify-center shrink-0 hover:opacity-85 transition-opacity nz-press"
        aria-label={`Detail streak ${streak.display_streak} hari`}
        title={
          isBroken
            ? `${streak.pet_name || 'Mochi-Bi'} padam - ketuk untuk pulihkan`
            : `${streak.pet_name || 'Mochi-Bi'} · ${streak.display_streak} hari`
        }
      >
        {content}
      </button>
    );
  }

  return content;
};

export const GroupStreakAboveName = StreakNameSideBadge;

interface ChatStreakDetailSheetProps {
  streak: ChatStreakInfo;
  title: string;
  peerUsername?: string;
  patting: boolean;
  patBurst: boolean;
  restoring: boolean;
  restoreError: string | null;
  renaming?: boolean;
  onPat: () => void;
  onRestore: () => void;
  onRename?: (petName: string) => Promise<void> | void;
  onClose: () => void;
}

export const ChatStreakDetailSheet: React.FC<ChatStreakDetailSheetProps> = ({
  streak,
  title,
  peerUsername,
  patting,
  patBurst,
  restoring,
  restoreError,
  renaming = false,
  onPat,
  onRestore,
  onRename,
  onClose,
}) => {
  const isDm = streak.target_type === 'dm';
  const progress200 = Math.min(200, streak.is_active ? streak.streak_count : streak.broken_streak);
  const pct200 = Math.min(100, Math.round((progress200 / 200) * 100));
  const currentPetName = streak.pet_name || 'Mochi-Bi';

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(currentPetName);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(currentPetName);
    setEditingName(false);
    setNameError(null);
  }, [streak.room_key, currentPetName]);

  const handleSaveName = async () => {
    const clean = nameDraft.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!clean) {
      setNameError('Nama streak wajib diisi');
      return;
    }
    setNameError(null);
    if (onRename) {
      try {
        await onRename(clean);
        setEditingName(false);
      } catch (err: any) {
        setNameError(err?.message || 'Gagal mengganti nama streak');
      }
    }
  };

  const stageLabel =
    streak.pet_stage === 'royal'
      ? 'Raja Mochi Mahkota (200+ Hari)'
      : streak.pet_stage === 'aura'
        ? 'Mochi Sayap Aura (50+ Hari)'
        : streak.pet_stage === 'scarf'
          ? 'Mochi Syal Hangat (14+ Hari)'
          : streak.pet_stage === 'spark'
            ? 'Baby Mochi Spark (3+ Hari)'
            : streak.pet_stage === 'broken'
              ? 'Streak Sedang Padam'
              : 'Mochi Baru Netes (Hari 1-2)';

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-t-[28px] sm:rounded-[28px] nz-surface-card overflow-hidden nz-sheet-enter"
        style={{
          color: 'var(--nz-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 65%, transparent)' }}
        >
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value.slice(0, 24))}
                  placeholder="Nama streak..."
                  maxLength={24}
                  autoFocus
                  className="flex-1 min-w-0 h-9 px-3.5 rounded-full border text-[13px] font-semibold focus:outline-none"
                  style={{
                    background: 'color-mix(in srgb, var(--nz-bg-solid) 40%, var(--nz-elevated))',
                    borderColor: 'var(--nz-accent)',
                    color: 'var(--nz-text)',
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveName();
                    } else if (e.key === 'Escape') {
                      setEditingName(false);
                      setNameDraft(currentPetName);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={renaming}
                  onClick={() => void handleSaveName()}
                  className="h-9 px-3.5 rounded-full nz-btn-3d text-[11.5px] font-bold flex items-center gap-1 shrink-0 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  aria-label="Simpan nama streak"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameDraft(currentPetName);
                    setNameError(null);
                  }}
                  className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center shrink-0"
                  style={{ color: 'var(--nz-text-muted)' }}
                  aria-label="Batal ubah nama"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="text-[15.5px] font-bold tracking-tight truncate">
                  {`${currentPetName} · ${isDm ? 'Streak Berdua' : `Grup ${title}`}`}
                </div>
                {onRename && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(currentPetName);
                      setEditingName(true);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:opacity-80 shrink-0"
                    style={{ color: 'var(--nz-accent-text)' }}
                    aria-label="Namai streak"
                    title="Namai streak"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            {nameError ? (
              <div className="text-[11px] text-[#FF453A] mt-0.5">{nameError}</div>
            ) : (
              <div className="text-[12px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                {stageLabel} · Tersinkronisasi otomatis
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center shrink-0"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup detail streak"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* Hero Character + 3D Flame Showcase */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="relative flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onPat}
                disabled={patting || streak.can_restore}
                className="relative p-1.5 rounded-full transition-transform active:scale-95 disabled:opacity-90"
                aria-label={`Elus ${currentPetName}`}
              >
                <MochiStreakPetSvg streak={streak} size={104} patBurst={patBurst} />
              </button>
              <div className="-ml-2 -mt-6">
                <GroupFlameIcon
                  active={streak.is_active && streak.today_completed && !streak.can_restore}
                  broken={streak.can_restore || !streak.today_completed}
                  royal={streak.streak_count >= 200}
                  size={44}
                />
              </div>
              {patBurst && (
                <span className="absolute -top-1 left-2 text-[13px] font-bold text-[#FB7185] animate-bounce pointer-events-none flex items-center gap-0.5">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                  <span>+1</span>
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1.5">
              <span
                className="font-display text-[32px] font-extrabold tabular-nums leading-none"
                style={{
                  color:
                    streak.can_restore || !streak.today_completed
                      ? 'var(--nz-text-muted)'
                      : streak.streak_count >= 200
                        ? '#FBBF24'
                        : '#FF6B2C',
                }}
              >
                {streak.is_active ? streak.display_streak : streak.broken_streak || streak.streak_count}
              </span>
              <span className="text-[13px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                Hari Streak
              </span>
            </div>

            <div className="text-[12.5px] max-w-[320px]" style={{ color: 'var(--nz-text-muted)' }}>
              {streak.can_restore
                ? 'Api sempat padam karena terlewat 1 hari. Pulihkan gratis supaya streak dan pet tetap hidup.'
                : streak.today_completed
                  ? isDm
                    ? 'Kamu dan temanmu sudah ngobrol hari ini. Pet & api menyala cerah!'
                    : 'Minimal 3 anggota grup sudah ngobrol hari ini. Pet & api grup menyala cerah!'
                  : isDm
                    ? streak.i_sent_today
                      ? `Kamu sudah kirim pesan hari ini · Menunggu balasan @${peerUsername || 'teman'} agar streak lanjut`
                      : streak.peer_sent_today
                        ? `@${peerUsername || 'Temanmu'} sudah chat hari ini · Balas sekarang biar api & pet nyala!`
                        : 'Keduanya harus kirim chat hari ini supaya streak pet tetap lanjut.'
                    : `Sudah ${streak.today_senders.length}/3 anggota chat hari ini (minimal 3 anggota kirim chat per hari agar api & pet streak grup muncul & lanjut).`}
            </div>

            <div className="flex items-center justify-center gap-2 flex-wrap">
              {streak.is_active && (
                <button
                  type="button"
                  onClick={onPat}
                  disabled={patting}
                  className="h-10 px-4 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1.5 nz-press border"
                  style={{
                    background: 'color-mix(in srgb, #FB7185 16%, var(--nz-elevated))',
                    borderColor: 'color-mix(in srgb, #FB7185 35%, transparent)',
                    color: '#FB7185',
                  }}
                >
                  <Heart className="w-4 h-4 fill-current" />
                  <span>Elus {currentPetName}</span>
                  <span className="opacity-75 tabular-nums">· {streak.pet_pats || 0}</span>
                </button>
              )}
              {onRename && !editingName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(currentPetName);
                    setEditingName(true);
                  }}
                  className="h-10 px-4 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 nz-btn-3d-soft"
                  style={{ color: 'var(--nz-text)' }}
                >
                  <Edit3 className="w-3.5 h-3.5" style={{ color: 'var(--nz-accent-text)' }} />
                  <span>Namai Streak</span>
                </button>
              )}
              {streak.display_streak >= 10 && (
                <button
                  type="button"
                  onClick={() => {
                    const milestone = Math.floor(streak.display_streak / 10) * 10;
                    window.dispatchEvent(
                      new CustomEvent('nz-streak-milestone', {
                        detail: {
                          streak,
                          milestone,
                          roomLabel: isDm ? `@${peerUsername || title}` : title,
                          forceReplay: true,
                        },
                      })
                    );
                  }}
                  className="h-10 px-4 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 nz-press border"
                  style={{
                    background: 'color-mix(in srgb, #FACC15 14%, var(--nz-elevated))',
                    borderColor: 'color-mix(in srgb, #FACC15 38%, transparent)',
                    color: '#FBBF24',
                  }}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Pencapaian {Math.floor(streak.display_streak / 10) * 10} Streak</span>
                </button>
              )}
            </div>
          </div>

          {/* 200 Streak -> 200 Coin Reward Tracker */}
          <div
            className="p-3.5 rounded-[20px] nz-card-soft flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="font-semibold flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[#FBBF24]" />
                <span>Hadiah 200 Streak</span>
              </span>
              <span className="font-bold tabular-nums" style={{ color: '#FBBF24' }}>
                {streak.reward_200_claimed ? 'Sudah Cair +200 Coin' : `${progress200} / 200 hari`}
              </span>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ background: 'color-mix(in srgb, var(--nz-bg-solid) 40%, var(--nz-elevated))' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct200}%`,
                  background: 'linear-gradient(90deg, #FF6B2C 0%, #FBBF24 100%)',
                }}
              />
            </div>
            <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              {isDm
                ? 'Capai 200 streak untuk klaim otomatis +200 Coin untuk kalian berdua.'
                : 'Capai 200 streak untuk klaim otomatis +200 Coin bagi semua anggota grup.'}
            </div>
          </div>

          {/* Monthly Free Restore Quota (5x per month) */}
          <div className="pt-1 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span style={{ color: 'var(--nz-text-muted)' }}>Jatah Pemulihan Gratis Bulan Ini</span>
              <span className="font-bold tabular-nums" style={{ color: 'var(--nz-text)' }}>
                {streak.monthly_restore_remaining} / {streak.monthly_restore_limit} tersisa
              </span>
            </div>

            {restoreError && (
              <div className="text-[12px] text-[#FF453A] font-medium">{restoreError}</div>
            )}

            {streak.can_restore && (
              <button
                type="button"
                disabled={restoring || streak.monthly_restore_remaining <= 0}
                onClick={onRestore}
                className="w-full h-11 rounded-full font-bold text-[13px] flex items-center justify-center gap-2 nz-btn-3d disabled:opacity-45"
                style={{
                  background: 'linear-gradient(135deg, #FF6B2C 0%, #F59E0B 100%)',
                  color: '#FFFFFF',
                }}
              >
                <RotateCcw className={`w-4 h-4 ${restoring ? 'animate-spin' : ''}`} />
                <span>
                  {restoring
                    ? 'Memulihkan Api...'
                    : streak.monthly_restore_remaining > 0
                      ? `Pulihkan Api Gratis (Sisa ${streak.monthly_restore_remaining}x)`
                      : 'Jatah Pemulihan Bulan Ini Habis'}
                </span>
              </button>
            )}

            <div className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--nz-text-muted)' }}>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isDm
                  ? 'Pet & api streak berdua muncul saat keduanya sudah mengirim chat dan bertumbuh tiap hari.'
                  : 'Pet & api streak grup muncul saat minimal 3 anggota kirim chat di hari yang sama dan bertumbuh tiap hari.'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StreakChipTriggerProps {
  streak: ChatStreakInfo;
  patBurst?: boolean;
  onClick: () => void;
}

export const DmHeaderMochiButton: React.FC<StreakChipTriggerProps> = ({
  streak,
  patBurst = false,
  onClick,
}) => {
  if (!streak.is_active && !streak.can_restore) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[40px] px-2.5 rounded-full flex items-center gap-1.5 shrink-0 nz-press"
      style={{
        background: streak.can_restore
          ? 'color-mix(in srgb, var(--nz-elevated) 85%, transparent)'
          : 'color-mix(in srgb, #FF7A2F 12%, var(--nz-elevated))',
      }}
      aria-label={`Detail streak ${streak.display_streak} hari`}
      title={streak.can_restore ? 'Api padam - ketuk untuk pulihkan' : `${streak.pet_name} · ${streak.display_streak} hari`}
    >
      <MochiStreakPetSvg streak={streak} size={32} patBurst={patBurst} />
      <div className="flex flex-col items-start leading-tight">
        <span
          className="text-[11.5px] font-extrabold tabular-nums flex items-center gap-0.5"
          style={{
            color: streak.can_restore
              ? 'var(--nz-text-muted)'
              : streak.streak_count >= 200
                ? '#FBBF24'
                : '#FF7A2F',
          }}
        >
          {streak.can_restore ? (
            <>
              <RotateCcw className="w-2.5 h-2.5" />
              <span>{streak.broken_streak}</span>
            </>
          ) : (
            <>
              <Flame className="w-3 h-3 fill-current" />
              <span>{streak.display_streak}</span>
            </>
          )}
        </span>
        <span className="text-[9.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
          {streak.can_restore ? 'Pulihkan' : streak.pet_name}
        </span>
      </div>
    </button>
  );
};

export const DmRightEdgeStreakPet: React.FC<StreakChipTriggerProps> = ({
  streak,
  patBurst = false,
  onClick,
}) => {
  if (!streak.is_active && !streak.can_restore) return null;
  const isBroken = streak.can_restore;
  const isGray = isBroken || !streak.today_completed;
  const isRoyal = streak.streak_count >= 200;
  const displayName = streak.pet_name || 'Mochi-Bi';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Pet streak ${displayName} ${streak.display_streak} hari`}
      title={
        isBroken
          ? `${displayName} padam - ketuk untuk pulihkan`
          : !streak.today_completed
            ? `${displayName} menunggu interaksi hari ini · ${streak.display_streak} hari`
            : `${displayName} · ${streak.display_streak} hari`
      }
      className="group relative flex flex-col items-center justify-center bg-transparent border-0 p-1 shadow-none transition-transform active:scale-90 hover:scale-105 select-none"
    >
      {/* Animated 3D Flame + small count above pet (NO box) */}
      <span
        className="inline-flex items-center gap-0.5 text-[11.5px] font-extrabold tabular-nums leading-none -mb-0.5"
        style={{
          color: isGray ? '#CBD5E1' : isRoyal ? '#FBBF24' : '#FF7A2F',
          textShadow: '0 1px 3px rgba(0, 0, 0, 0.8)',
          filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.5))',
        }}
      >
        <GroupFlameIcon active={!isGray} broken={isGray} royal={isRoyal} size={18} />
        <span>{isBroken ? streak.broken_streak : streak.display_streak}</span>
      </span>

      {/* Cute Mochi Streak Pet (NO box) */}
      <div
        className="relative"
        style={{ filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.34))' }}
      >
        <MochiStreakPetSvg streak={streak} size={46} patBurst={patBurst} />
        {patBurst && (
          <span className="absolute -top-1 left-0 text-[10px] font-extrabold text-[#FB7185] animate-bounce pointer-events-none flex items-center gap-0.5">
            <Heart className="w-2.5 h-2.5 fill-current" />
          </span>
        )}
      </div>
    </button>
  );
};

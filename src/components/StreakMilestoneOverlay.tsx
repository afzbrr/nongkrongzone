import React, { useEffect } from 'react';
import { Crown, Sparkles, Trophy, X } from 'lucide-react';
import type { ChatStreakInfo } from '../types';
import { GroupFlameIcon, MochiStreakPetSvg } from './ChatStreakVisuals';

export interface ActiveStreakMilestone {
  id: string;
  milestone: number;
  streak: ChatStreakInfo;
  roomLabel?: string;
}

interface StreakMilestoneOverlayProps {
  celebration: ActiveStreakMilestone | null;
  onDone: () => void;
}

const MILESTONE_BURSTS = [
  { mx: '-132px', my: '-118px', color: '#FACC15', size: 10, delay: '0ms', shape: 'dot' },
  { mx: '136px', my: '-110px', color: '#FF7A2F', size: 11, delay: '60ms', shape: 'dot' },
  { mx: '-104px', my: '-168px', color: '#FB7185', size: 9, delay: '120ms', shape: 'star' },
  { mx: '108px', my: '-164px', color: '#38BDF8', size: 10, delay: '90ms', shape: 'star' },
  { mx: '-154px', my: '12px', color: '#FDE047', size: 9, delay: '150ms', shape: 'dot' },
  { mx: '154px', my: '18px', color: '#F472B6', size: 10, delay: '80ms', shape: 'dot' },
  { mx: '-112px', my: '126px', color: '#34D399', size: 9, delay: '130ms', shape: 'star' },
  { mx: '112px', my: '128px', color: '#FACC15', size: 10, delay: '40ms', shape: 'dot' },
  { mx: '0px', my: '-182px', color: '#FDBA74', size: 12, delay: '20ms', shape: 'star' },
  { mx: '-56px', my: '-152px', color: '#FBBF24', size: 8, delay: '180ms', shape: 'dot' },
  { mx: '58px', my: '-148px', color: '#FB7185', size: 8, delay: '140ms', shape: 'dot' },
  { mx: '0px', my: '150px', color: '#67E8F9', size: 9, delay: '110ms', shape: 'star' },
];

function getMilestoneTier(milestone: number): {
  badge: string;
  accent: string;
  glow: string;
  subtitle: string;
} {
  if (milestone >= 200) {
    return {
      badge: 'Raja Streak Legenda',
      accent: '#FACC15',
      glow: 'rgba(250, 204, 21, 0.45)',
      subtitle: 'Ikatan paling ikonik & abadi!',
    };
  }
  if (milestone >= 100) {
    return {
      badge: 'Streak Emas 100+',
      accent: '#FBBF24',
      glow: 'rgba(251, 191, 36, 0.42)',
      subtitle: 'Kompak luar biasa setiap hari!',
    };
  }
  if (milestone >= 50) {
    return {
      badge: 'Mochi Sayap Aura',
      accent: '#FB7185',
      glow: 'rgba(251, 113, 133, 0.42)',
      subtitle: 'Aura hangat kalian makin bersinar!',
    };
  }
  if (milestone >= 30) {
    return {
      badge: 'Bintang Ngobrol',
      accent: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.38)',
      subtitle: 'Satu bulan lebih tetap nyala bareng!',
    };
  }
  if (milestone >= 20) {
    return {
      badge: 'Api Hangat Kompak',
      accent: '#FF7A2F',
      glow: 'rgba(255, 122, 47, 0.42)',
      subtitle: 'Makin seru & nggak pernah absen!',
    };
  }
  return {
    badge: 'Sahabat Api Pertama',
    accent: '#FF8A3D',
    glow: 'rgba(255, 138, 61, 0.4)',
    subtitle: 'Langkah awal streak yang manis & solid!',
  };
}

export const StreakMilestoneOverlay: React.FC<StreakMilestoneOverlayProps> = ({
  celebration,
  onDone,
}) => {
  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(onDone, 4800);
    return () => clearTimeout(t);
  }, [celebration, onDone]);

  if (!celebration) return null;

  const { milestone, streak, roomLabel } = celebration;
  const tier = getMilestoneTier(milestone);
  const petName = streak.pet_name || 'Mochi-Bi';
  const celebratoryStreak: ChatStreakInfo = {
    ...streak,
    is_active: true,
    today_completed: true,
    can_restore: false,
    pet_mood: 'happy',
    display_streak: Math.max(streak.display_streak || 0, milestone),
    streak_count: Math.max(streak.streak_count || 0, milestone),
  };

  return (
    <div
      key={celebration.id}
      onClick={onDone}
      className="fixed inset-0 z-[96] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[360px] rounded-[30px] border p-6 text-center overflow-hidden nz-milestone-card-enter"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(255, 138, 61, 0.22) 0%, rgba(18, 18, 26, 0.96) 58%, rgba(12, 12, 18, 0.98) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.16)',
          boxShadow: `0 24px 64px rgba(0, 0, 0, 0.65), 0 0 48px ${tier.glow}`,
          color: '#FFFFFF',
        }}
      >
        {/* Ambient burst particles */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          {MILESTONE_BURSTS.map((p, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={
                {
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  boxShadow: `0 0 12px ${p.color}`,
                  borderRadius: p.shape === 'star' ? '3px' : '9999px',
                  '--mx': p.mx,
                  '--my': p.my,
                  animation: `milestone-confetti-fly 1.9s cubic-bezier(0.16, 1, 0.3, 1) ${p.delay} infinite`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onDone}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-white/75 hover:bg-white/20 transition-colors"
          aria-label="Tutup pencapaian streak"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Achievement Ribbon */}
        <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/10 text-[11px] font-bold tracking-wider uppercase mb-4">
          {milestone >= 100 ? (
            <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
          ) : (
            <Trophy className="w-3.5 h-3.5 text-[#FBBF24]" />
          )}
          <span style={{ color: '#FEF08A' }}>Pencapaian {milestone} Streak</span>
        </div>

        {/* Glowing Pet + 3D Flame Stage */}
        <div className="relative z-10 mx-auto w-36 h-36 flex items-center justify-center mb-3">
          <div
            aria-hidden="true"
            className="absolute inset-1 rounded-full border-2 border-dashed nz-milestone-halo-spin"
            style={{
              borderColor: `${tier.accent}66`,
              boxShadow: `inset 0 0 28px ${tier.glow}, 0 0 32px ${tier.glow}`,
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-full"
            style={{
              background: `radial-gradient(circle, ${tier.glow} 0%, transparent 72%)`,
            }}
          />
          <div className="relative flex items-center justify-center">
            <MochiStreakPetSvg streak={celebratoryStreak} size={102} />
            <div className="-ml-4 -mt-9">
              <GroupFlameIcon
                active
                royal={milestone >= 200}
                size={46}
              />
            </div>
          </div>
        </div>

        {/* Hero Counter */}
        <div className="relative z-10 flex items-baseline justify-center gap-2">
          <span
            className="font-display text-[48px] font-black tabular-nums leading-none tracking-tight"
            style={{
              background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 45%, #FF7A2F 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: `drop-shadow(0 4px 16px ${tier.glow})`,
            }}
          >
            {milestone}
          </span>
          <span className="text-[15px] font-extrabold tracking-wide uppercase text-white/90">
            Hari
          </span>
        </div>

        <div
          className="relative z-10 mt-1 text-[15px] font-bold flex items-center justify-center gap-1.5"
          style={{ color: tier.accent }}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{tier.badge}</span>
        </div>

        <p className="relative z-10 mt-2 text-[12.5px] leading-relaxed text-white/80 max-w-[270px] mx-auto">
          <span className="font-bold text-white">{petName}</span>
          {roomLabel ? ` · ${roomLabel}` : ''}
          <br />
          {tier.subtitle}
        </p>

        <button
          type="button"
          onClick={onDone}
          className="relative z-10 mt-5 w-full h-11 rounded-full font-bold text-[13.5px] nz-press"
          style={{
            background: 'linear-gradient(135deg, #FF7A2F 0%, #FACC15 100%)',
            color: '#1A1108',
            boxShadow: `0 8px 24px ${tier.glow}`,
          }}
        >
          Keren Banget!
        </button>
      </div>
    </div>
  );
};

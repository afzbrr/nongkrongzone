import React, { useEffect } from 'react';
import type { GiftItem, Player } from '../types';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';
import { GiftVisual } from './GiftVisual';

export interface ActiveGiftCelebration {
  id: string;
  gift: GiftItem;
  sender?: Player | null;
  recipientName?: string;
  note?: string | null;
  combo?: number;
}

interface GiftCelebrationOverlayProps {
  celebration: ActiveGiftCelebration | null;
  onDone: () => void;
}

const BURST_PARTICLES = [
  { gx: '-110px', gy: '-90px', color: '#FACC15', size: 10, delay: '0ms' },
  { gx: '115px', gy: '-85px', color: '#FF2D55', size: 11, delay: '40ms' },
  { gx: '-85px', gy: '-135px', color: '#38BDF8', size: 8, delay: '80ms' },
  { gx: '85px', gy: '-130px', color: '#EC4899', size: 9, delay: '60ms' },
  { gx: '-135px', gy: '10px', color: '#4ADE80', size: 9, delay: '100ms' },
  { gx: '135px', gy: '15px', color: '#FACC15', size: 10, delay: '50ms' },
  { gx: '-95px', gy: '95px', color: '#A855F7', size: 8, delay: '120ms' },
  { gx: '95px', gy: '95px', color: '#38BDF8', size: 9, delay: '90ms' },
  { gx: '0px', gy: '-145px', color: '#FEF08A', size: 11, delay: '30ms' },
  { gx: '-50px', gy: '120px', color: '#FB7185', size: 8, delay: '70ms' },
  { gx: '50px', gy: '120px', color: '#FACC15', size: 9, delay: '110ms' },
  { gx: '0px', gy: '130px', color: '#67E8F9', size: 8, delay: '130ms' },
];

export const GiftCelebrationOverlay: React.FC<GiftCelebrationOverlayProps> = ({
  celebration,
  onDone,
}) => {
  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(onDone, 2650);
    return () => clearTimeout(t);
  }, [celebration, onDone]);

  if (!celebration) return null;

  const { gift, sender, recipientName, note, combo = 1 } = celebration;

  return (
    <div
      key={celebration.id}
      onClick={onDone}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center pointer-events-auto cursor-pointer px-4"
      style={{
        background: 'radial-gradient(circle at center, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.72) 100%)',
      }}
    >
      {/* TikTok-style Left-entering Sender Banner */}
      <div
        className="nz-gift-banner mb-5 flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full border shadow-2xl max-w-[340px]"
        style={{
          background: 'linear-gradient(90deg, rgba(17,17,22,0.95) 0%, rgba(30,27,48,0.92) 100%)',
          borderColor: gift.accent_color,
          boxShadow: `0 8px 30px ${gift.glow_color}`,
        }}
      >
        {sender ? (
          <Avatar player={sender} size={36} />
        ) : (
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold"
            style={{ background: gift.accent_color, color: '#FFFFFF' }}
          >
            G
          </div>
        )}
        <div className="min-w-0 flex-1 text-left">
          <div className="text-[12.5px] font-bold text-white truncate">
            {sender ? `@${sender.username}` : 'Hadiah'}
          </div>
          <div className="text-[11px] text-[#E5E7EB] truncate">
            Mengirim <span className="font-bold" style={{ color: gift.secondary_color }}>{gift.name}</span>
            {recipientName ? ` ke @${recipientName}` : ''}
          </div>
        </div>
        <div
          className="text-[20px] font-black italic tracking-tight shrink-0 pl-1"
          style={{
            color: '#FACC15',
            textShadow: '0 2px 10px rgba(250,204,21,0.65)',
          }}
        >
          x{combo}
        </div>
      </div>

      {/* Central Animated Gift Stage + Bursting Confetti Particles */}
      <div className="nz-gift-stage relative flex flex-col items-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          {BURST_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={
                {
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  boxShadow: `0 0 10px ${p.color}`,
                  '--gx': p.gx,
                  '--gy': p.gy,
                  animation: `gift-confetti-burst 1.6s cubic-bezier(0.16, 1, 0.3, 1) ${p.delay} infinite`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div
          className="w-40 h-40 rounded-full flex items-center justify-center border"
          style={{
            background: `radial-gradient(circle, ${gift.glow_color} 0%, rgba(15,15,20,0.85) 70%)`,
            borderColor: `${gift.accent_color}88`,
            boxShadow: `0 0 44px ${gift.glow_color}`,
          }}
        >
          <GiftVisual giftId={gift.id} size={126} animate />
        </div>

        <span
          className="mt-3 font-display text-[17px] font-extrabold text-white tracking-tight"
          style={{ textShadow: `0 2px 16px ${gift.glow_color}` }}
        >
          {gift.name}
        </span>
        {note && (
          <div className="mt-2 px-3.5 py-1.5 rounded-xl bg-black/65 border border-white/15 max-w-[290px] text-center">
            <span className="text-[12px] text-[#F4F4F5] italic break-words">
              “<AppleEmojiText text={note} />”
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

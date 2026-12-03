import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AppleEmoji } from './AppleEmoji';

const RECENT_EMOJIS_KEY = 'nz_recent_apple_emojis_v1';

interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

const RAW_APPLE_EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'popular',
    label: 'Populer',
    icon: '🔥',
    emojis: [
      '❤️', '😂', '😭', '😍', '🥰', '🔥', '👍', '✨', '🙏', '🥳',
      '🤣', '😘', '🥺', '😎', '🤩', '🫶', '👏', '💯', '🎉', '💐',
      '🤗', '😅', '😁', '🤭', '😉', '😌', '🫠', '🫡', '🤍', '🪄',
    ],
  },
  {
    id: 'faces',
    label: 'Ekspresi',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🥲', '😊',
      '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙',
      '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩',
      '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '😣', '😖',
      '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯',
      '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔',
      '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😮',
      '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮',
    ],
  },
  {
    id: 'hearts',
    label: 'Hati & Cinta',
    icon: '❤️',
    emojis: [
      '❤️', '🩷', '🧡', '💛', '💚', '🩵', '💙', '💜', '🖤', '🩶',
      '🤍', '🤎', '💔', '❤️‍🔥', '💕', '💞', '💓', '💗', '💖', '💘',
      '💝', '💌', '💋', '💐', '🌹', '🌷', '🌸', '🌺', '🫶', '🫂',
    ],
  },
  {
    id: 'gestures',
    label: 'Gestur',
    icon: '👍',
    emojis: [
      '👍', '👎', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✌️', '🤞',
      '🤟', '🤘', '👌', '🤌', '🤏', '👈', '👉', '👆', '👇', '☝️',
      '✋', '🤚', '🖐️', '🖖', '👋', '🤙', '💪', '✍️', '🤳', '🫵',
    ],
  },
  {
    id: 'party',
    label: 'Pesta & Keren',
    icon: '🎉',
    emojis: [
      '🔥', '✨', '⚡', '💥', '💫', '⭐', '🌟', '🎉', '🎊', '🎈',
      '🎁', '🎀', '🏆', '🥇', '👑', '💎', '🚀', '🪄', '💯', '✅',
      '❌', '⚠️', '🎵', '🎶', '🎮', '🍿', '🎧', '📸', '🎬', '💸',
    ],
  },
  {
    id: 'fun',
    label: 'Lucu & Lain',
    icon: '🐻',
    emojis: [
      '🐶', '🐱', '🐻', '🐼', '🦊', '🦁', '🐸', '🐵', '🙈', '🙉',
      '🙊', '🦋', '🍕', '🍔', '🍟', '🍩', '🍰', '🍫', '☕', '🧋',
      '⚽', '🏀', '🚗', '✈️', '🏠', '🌙', '☀️', '🌈', '🇮🇩', '🕷️',
    ],
  },
];

const ALL_APPLE_EMOJIS: string[] = Array.from(
  new Set(RAW_APPLE_EMOJI_CATEGORIES.flatMap((c) => c.emojis))
);

export const APPLE_EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'all',
    label: 'Semua',
    icon: '😀',
    emojis: ALL_APPLE_EMOJIS,
  },
  ...RAW_APPLE_EMOJI_CATEGORIES,
];

function readRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((e) => typeof e === 'string').slice(0, 24) : [];
  } catch {
    return [];
  }
}

export function rememberAppleEmoji(emoji: string) {
  try {
    const current = readRecentEmojis().filter((e) => e !== emoji);
    localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify([emoji, ...current].slice(0, 24)));
  } catch {
    // ignore storage quota errors
  }
}

interface AppleEmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  title?: string;
  className?: string;
  compact?: boolean;
  defaultCategory?: string;
}

export const AppleEmojiPicker: React.FC<AppleEmojiPickerProps> = ({
  onSelect,
  onClose,
  title = 'Emoji iPhone',
  className = '',
  compact = false,
  defaultCategory = 'all',
}) => {
  const [activeCatId, setActiveCatId] = useState<string>(defaultCategory);
  const [recentVersion, setRecentVersion] = useState(0);

  const recentEmojis = useMemo(() => readRecentEmojis(), [recentVersion]);

  const activeCategory = useMemo(() => {
    const found = APPLE_EMOJI_CATEGORIES.find((c) => c.id === activeCatId) || APPLE_EMOJI_CATEGORIES[0];
    if ((found.id === 'popular' || found.id === 'all') && recentEmojis.length > 0) {
      const merged = Array.from(new Set([...recentEmojis, ...found.emojis]));
      return { ...found, emojis: merged };
    }
    return found;
  }, [activeCatId, recentEmojis]);

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`border rounded-[16px] overflow-hidden shadow-2xl flex flex-col ${className}`}
      style={{
        background: 'var(--nz-modal-bg)',
        borderColor: 'var(--nz-border)',
      }}
    >
      <div
        className="px-3 py-2 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--nz-border)' }}
      >
        <div className="flex items-center gap-1.5">
          <AppleEmoji emoji="😊" size={16} />
          <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text)' }}>
            {title}
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup pemilih emoji"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category tabs */}
      <div
        className="px-2 py-1.5 border-b flex items-center gap-1 overflow-x-auto no-scrollbar"
        style={{ borderColor: 'var(--nz-border)', background: 'var(--nz-card)' }}
      >
        {APPLE_EMOJI_CATEGORIES.map((cat) => {
          const active = cat.id === activeCatId;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCatId(cat.id)}
              title={cat.label}
              className="px-2 py-1 rounded-[9px] flex items-center gap-1 text-[11px] font-semibold shrink-0 transition-colors"
              style={
                active
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              <AppleEmoji emoji={cat.icon} size={15} />
              <span className="hidden sm:inline">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Emoji grid */}
      <div
        className={`p-2 overflow-y-auto grid grid-cols-7 sm:grid-cols-8 gap-1 ${
          compact ? 'max-h-[155px]' : 'max-h-[210px]'
        }`}
      >
        {activeCategory.emojis.map((emoji) => (
          <button
            key={`${activeCategory.id}-${emoji}`}
            type="button"
            onClick={() => {
              rememberAppleEmoji(emoji);
              setRecentVersion((v) => v + 1);
              onSelect(emoji);
            }}
            className="h-9 rounded-[10px] flex items-center justify-center hover:bg-white/10 active:scale-90 transition-transform"
          >
            <AppleEmoji emoji={emoji} size={24} />
          </button>
        ))}
      </div>
    </div>
  );
};

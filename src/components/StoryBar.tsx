import React from 'react';
import { Crown, Plus } from 'lucide-react';
import type { Player, StoryGroup } from '../types';
import { formatRemainingTime } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';

interface StoryBarProps {
  currentUser: Player;
  storyGroups: StoryGroup[];
  onOpenStoryGroup: (groupIndex: number) => void;
  onCreateStory: () => void;
}

export const StoryBar: React.FC<StoryBarProps> = ({
  currentUser,
  storyGroups,
  onOpenStoryGroup,
  onCreateStory,
}) => {
  const now = Date.now();
  const activeGroups = storyGroups
    .map((g) => ({
      ...g,
      stories: g.stories.filter((s) => new Date(s.expires_at).getTime() > now),
    }))
    .filter((g) => g.stories.length > 0);

  const myGroup = activeGroups.find((g) => g.player.id === currentUser.id) || null;
  const myOriginalIndex = storyGroups.findIndex((g) => g.player.id === currentUser.id);
  const otherGroups = activeGroups
    .filter((g) => g.player.id !== currentUser.id)
    .sort((a, b) => {
      if (a.has_unseen !== b.has_unseen) return a.has_unseen ? -1 : 1;
      return 0;
    });
  const myLatestStory = myGroup?.stories[myGroup.stories.length - 1];

  const renderRingWrapper = (isOwner: boolean, hasUnseen: boolean, child: React.ReactNode) => {
    if (hasUnseen) {
      return (
        <div
          className={
            isOwner
              ? 'rounded-full p-[2.5px] bg-gradient-to-tr from-[#B45309] via-[#FFD60A] to-[#FEF08A] shadow-[0_0_12px_rgba(255,214,10,0.45)]'
              : 'rounded-full p-[2.5px] bg-gradient-to-tr from-[#38BDF8] via-[#8B5CF6] to-[#EC4899]'
          }
        >
          <div
            className="rounded-full p-[2px]"
            style={{ background: 'var(--nz-bg-solid)' }}
          >
            {child}
          </div>
        </div>
      );
    }

    return (
      <div
        className="rounded-full p-[2px] border-2 opacity-65"
        style={{ borderColor: 'var(--nz-border)' }}
      >
        <div
          className="rounded-full p-[1.5px]"
          style={{ background: 'var(--nz-bg-solid)' }}
        >
          {child}
        </div>
      </div>
    );
  };

  return (
    <div
      className="px-3.5 pt-2.5 pb-3 border-b flex items-start gap-3.5 overflow-x-auto no-scrollbar"
      style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 55%, transparent)' }}
    >
      {/* Leftmost: Story Kamu + */}
      <div className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]">
        <div className="relative nz-press" style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.28))' }}>
          {myGroup ? (
            renderRingWrapper(
              Boolean(currentUser.is_owner),
              myGroup.has_unseen,
              <Avatar
                player={currentUser}
                size={56}
                storyRing="none"
                onClick={() => myOriginalIndex >= 0 && onOpenStoryGroup(myOriginalIndex)}
              />
            )
          ) : (
            <button
              type="button"
              onClick={onCreateStory}
              className="w-[60px] h-[60px] rounded-full border border-dashed flex items-center justify-center transition-opacity hover:opacity-85"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-elevated))',
                borderColor: 'color-mix(in srgb, var(--nz-accent) 45%, var(--nz-border))',
                color: 'var(--nz-accent-text)',
              }}
              aria-label="Buat Story Kamu"
            >
              <Plus className="w-5 h-5" strokeWidth={2.2} />
            </button>
          )}

          {myGroup && currentUser.is_owner && (
            <span
              aria-hidden="true"
              className={`absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#111111] border border-[#FFD60A] flex items-center justify-center shadow-md ${
                myGroup.has_unseen ? '' : 'opacity-70'
              }`}
            >
              <Crown className="w-3 h-3 text-[#FFD60A] fill-[#FFD60A]" strokeWidth={1.8} />
            </span>
          )}

          <button
            type="button"
            onClick={onCreateStory}
            aria-label="Tambah Story Baru"
            className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full nz-btn-3d border-2 flex items-center justify-center"
            style={{
              borderColor: 'var(--nz-card)',
            }}
          >
            <Plus className="w-3 h-3" strokeWidth={2.7} />
          </button>
        </div>

        <span
          className={`text-[11px] truncate w-full text-center ${
            myGroup?.has_unseen ? 'font-bold' : 'font-semibold'
          }`}
          style={{
            color:
              myGroup && !myGroup.has_unseen
                ? 'var(--nz-text-muted)'
                : 'var(--nz-text-body)',
          }}
        >
          Story Kamu
        </span>
        {myLatestStory && (
          <span
            className="text-[10px] leading-none truncate w-full text-center"
            style={{ color: 'var(--nz-text-muted)' }}
          >
            {formatRemainingTime(myLatestStory.expires_at)}
          </span>
        )}
      </div>

      {/* Friend Active Stories */}
      {otherGroups.map((group) => {
        const realIndex = storyGroups.findIndex((g) => g.player.id === group.player.id);
        const latestStory = group.stories[group.stories.length - 1];
        const isOwner = Boolean(group.player.is_owner);
        const hasUnseen = Boolean(group.has_unseen);

        return (
          <div
            key={group.player.id}
            className="flex flex-col items-center gap-1 shrink-0 w-[68px]"
          >
            <div className="relative nz-press" style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.34))' }}>
              {renderRingWrapper(
                isOwner,
                hasUnseen,
                <Avatar
                  player={group.player}
                  size={56}
                  storyRing="none"
                  onClick={() => realIndex >= 0 && onOpenStoryGroup(realIndex)}
                />
              )}

              {isOwner && (
                <span
                  aria-hidden="true"
                  className={`absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#111111] border border-[#FFD60A] flex items-center justify-center shadow-md ${
                    hasUnseen ? '' : 'opacity-70'
                  }`}
                >
                  <Crown className="w-3 h-3 text-[#FFD60A] fill-[#FFD60A]" strokeWidth={1.8} />
                </span>
              )}
            </div>

            <span
              className={`text-[11px] truncate w-full text-center ${
                hasUnseen ? 'font-semibold' : 'font-normal'
              }`}
              style={{ color: hasUnseen ? 'var(--nz-text)' : 'var(--nz-text-muted)' }}
            >
              <AppleEmojiText text={group.player.name || group.player.username} />
            </span>
            {latestStory && (
              <span
                className="text-[10px] leading-none truncate w-full text-center"
                style={{
                  color: isOwner && hasUnseen ? '#FACC15' : 'var(--nz-text-muted)',
                }}
              >
                {formatRemainingTime(latestStory.expires_at)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

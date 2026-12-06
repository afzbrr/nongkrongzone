import React, { useEffect, useMemo, useState } from 'react';
import { Award, Trophy, Users, X } from 'lucide-react';
import type { Player, Post } from '../types';
import { useKnownUsers } from '../context/KnownUsersContext';
import { api } from '../services/api';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';
import { CuteEmptySearch, Search3DIcon } from './CuteCharms';
import { CoinDisplay, OwnerBadge } from './PlayerBadges';
import { PostCard } from './PostCard';

interface ExploreViewProps {
  currentUser: Player;
  onOpenProfile: (username: string) => void;
  onOpenComments: (post: Post) => void;
  onRequireTelegram?: () => void;
  onReposted?: (repost: Post) => void;
  onTogglePin?: (
    post: Post,
    scope?: 'feed' | 'profile',
    unpin?: boolean
  ) => Promise<{ is_pinned: boolean; pinned_at: string | null; pinned_scope: 'feed' | 'profile' | null } | void>;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  currentUser,
  onOpenProfile,
  onOpenComments,
  onRequireTelegram,
  onReposted,
  onTogglePin,
}) => {
  const [query, setQuery] = useState('');
  const [peopleTab, setPeopleTab] = useState<'members' | 'leaderboard'>('members');
  const [players, setPlayers] = useState<Player[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [unfollowTarget, setUnfollowTarget] = useState<Player | null>(null);
  const { registerPlayers } = useKnownUsers();

  const displayedPlayers = useMemo(() => {
    if (peopleTab === 'members') return players;
    return [...players].sort((a, b) => Number(b.coins || 0) - Number(a.coins || 0));
  }, [players, peopleTab]);

  const loadExplore = async (q: string) => {
    setLoading(true);
    try {
      const [pRes, postRes] = await Promise.all([
        api.getPlayers(q),
        api.getPosts(q ? { q } : undefined),
      ]);
      setPlayers(pRes.players);
      registerPlayers(pRes.players);
      setPosts((postRes.posts || []).filter((p) => !p.original_post_id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadExplore(query.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [query, currentUser.id]);

  const handleFollow = async (target: Player) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    await api.follow(target.id);
    setPlayers((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, is_following: true } : p))
    );
  };

  const handleConfirmUnfollow = async () => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!unfollowTarget) return;
    await api.unfollow(unfollowTarget.id);
    setPlayers((prev) =>
      prev.map((p) => (p.id === unfollowTarget.id ? { ...p, is_following: false } : p))
    );
    setUnfollowTarget(null);
  };

  const handleToggleLike = async (post: Post) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const res = await api.togglePostLike(post.id);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, liked_by_me: res.liked, likes_count: res.likes_count } : p
      )
    );
  };

  const handleTogglePin = async (post: Post, scope?: 'feed' | 'profile', unpin?: boolean) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const res = onTogglePin ? await onTogglePin(post, scope, unpin) : await api.pinPost(post.id, scope, unpin);
    if (res && typeof res.is_pinned === 'boolean') {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                is_pinned: res.is_pinned,
                pinned_at: res.pinned_at,
                pinned_scope: res.pinned_scope,
              }
            : p
        )
      );
    }
  };

  return (
    <div className="w-full pb-24">
      {/* Sleek Glass Search Header */}
      <div
        className="px-3.5 py-2.5 border-b sticky top-[56px] z-20 nz-glass-bar"
        style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
      >
        <div className="relative flex items-center">
          <span className="absolute left-3.5 pointer-events-none flex items-center justify-center">
            <Search3DIcon size={18} active={Boolean(query)} />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari orang, @username, atau postingan..."
            className="w-full h-10.5 nz-card-soft rounded-full pl-10 pr-10 text-[13.5px] focus:outline-none transition-colors"
            style={{
              borderColor: query
                ? 'color-mix(in srgb, var(--nz-accent) 55%, var(--nz-border))'
                : undefined,
              color: 'var(--nz-text)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 w-7 h-7 rounded-full nz-btn-3d-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text-muted)' }}
              aria-label="Hapus pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* People / Leaderboard Floating Card */}
      <div className="px-3 pt-3">
        <div className="rounded-[24px] nz-surface-card overflow-hidden">
          <div
            className="px-4 py-3 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-9 h-9 rounded-full nz-card-soft flex items-center justify-center shrink-0"
                style={{
                  background: 'color-mix(in srgb, var(--nz-accent) 14%, var(--nz-elevated))',
                  color: 'var(--nz-accent-text)',
                }}
              >
                {peopleTab === 'members' ? (
                  <Users className="w-4 h-4" strokeWidth={2} />
                ) : (
                  <Trophy className="w-4 h-4 text-[#FACC15]" strokeWidth={2} />
                )}
              </span>
              <div className="min-w-0">
                <div
                  className="font-display text-[14.5px] font-bold tracking-tight truncate leading-tight"
                  style={{ color: 'var(--nz-text)' }}
                >
                  {peopleTab === 'members' ? 'Anggota' : 'Leaderboard Coin'}
                </div>
                <div className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                  {displayedPlayers.length} pengguna
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-full nz-segmented-track shrink-0">
              <button
                type="button"
                onClick={() => setPeopleTab('members')}
                className={`px-3.5 h-8 rounded-full text-[11.5px] font-bold transition-all ${
                  peopleTab === 'members' ? 'nz-btn-3d' : ''
                }`}
                style={
                  peopleTab === 'members'
                    ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                    : { color: 'var(--nz-text-muted)' }
                }
              >
                Anggota
              </button>
              <button
                type="button"
                onClick={() => setPeopleTab('leaderboard')}
                className={`px-3.5 h-8 rounded-full text-[11.5px] font-bold transition-all ${
                  peopleTab === 'leaderboard' ? 'nz-btn-3d' : ''
                }`}
                style={
                  peopleTab === 'leaderboard'
                    ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                    : { color: 'var(--nz-text-muted)' }
                }
              >
                Top Coin
              </button>
            </div>
          </div>

          {loading && displayedPlayers.length === 0 ? (
            <div className="py-10 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              Mencari anggota...
            </div>
          ) : displayedPlayers.length === 0 ? (
            <div className="py-8 px-4 flex flex-col items-center gap-2 text-center" style={{ color: 'var(--nz-text-muted)' }}>
              <CuteEmptySearch size={62} />
              <span className="text-[12.5px] font-medium">Belum ada pengguna yang cocok</span>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--nz-border)' }}>
              {displayedPlayers.map((p, idx) => {
                const isMe = p.id === currentUser.id;
                const rankBadgeColor =
                  idx === 0
                    ? { bg: 'rgba(250,204,21,0.18)', text: '#FACC15', border: 'rgba(250,204,21,0.45)' }
                    : idx === 1
                      ? { bg: 'rgba(203,213,225,0.16)', text: '#E2E8F0', border: 'rgba(203,213,225,0.4)' }
                      : idx === 2
                        ? { bg: 'rgba(251,146,60,0.16)', text: '#FB923C', border: 'rgba(251,146,60,0.4)' }
                        : null;

                return (
                  <div
                    key={p.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                    style={{ borderColor: 'var(--nz-border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(p.username)}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1 nz-press"
                    >
                      {peopleTab === 'leaderboard' && (
                        <span
                          className={`w-7.5 h-7.5 rounded-full border text-[11px] font-extrabold tabular-nums shrink-0 flex items-center justify-center ${
                            idx < 3 ? 'shadow-sm' : ''
                          }`}
                          style={
                            rankBadgeColor
                              ? {
                                  background: rankBadgeColor.bg,
                                  color: rankBadgeColor.text,
                                  borderColor: rankBadgeColor.border,
                                }
                              : {
                                  background: 'var(--nz-elevated)',
                                  color: 'var(--nz-text-muted)',
                                  borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)',
                                }
                          }
                        >
                          {idx < 3 ? <Award className="w-3.5 h-3.5" /> : `#${idx + 1}`}
                        </span>
                      )}

                      <div className="relative shrink-0">
                        <Avatar player={p} size={36} />
                        {p.is_online && (!p.online_status_hidden || currentUser.is_owner) && (
                          <span
                            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#30D158] ring-2"
                            style={{ ['--tw-ring-color' as string]: 'var(--nz-card)' }}
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="font-display text-[13.5px] font-bold truncate"
                            style={{ color: 'var(--nz-text)' }}
                          >
                            <AppleEmojiText text={p.name} />
                          </span>
                          {p.is_owner && <OwnerBadge compact />}
                        </div>
                        <div
                          className="flex items-center gap-2 text-[11.5px] truncate"
                          style={{ color: 'var(--nz-text-muted)' }}
                        >
                          <span className="truncate">@{p.username}</span>
                          {peopleTab === 'leaderboard' && (
                            <CoinDisplay coins={p.coins} isOwner={p.is_owner} iconSize="sm" />
                          )}
                        </div>
                      </div>
                    </button>

                    {!isMe && !p.is_blocked_by_me && !p.has_blocked_me && (
                      p.is_following ? (
                        <button
                          type="button"
                          onClick={() => setUnfollowTarget(p)}
                          className="h-8.5 px-3.5 rounded-full nz-btn-3d-soft text-[11.5px] font-semibold shrink-0"
                          style={{ color: 'var(--nz-text-muted)' }}
                        >
                          Mengikuti
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleFollow(p)}
                          className="h-8.5 px-4 rounded-full nz-btn-3d text-[11.5px] font-bold shrink-0"
                          style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                        >
                          {p.follows_me ? 'Ikuti Balik' : 'Ikuti'}
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Matching Posts */}
      <div className="mt-4">
        <div className="px-4 pb-1 flex items-center justify-between">
          <span
            className="font-display text-[13.5px] font-bold"
            style={{ color: 'var(--nz-text)' }}
          >
            Postingan
          </span>
          <span
            className="text-[11.5px] font-medium tabular-nums"
            style={{ color: 'var(--nz-text-muted)' }}
          >
            {posts.length} postingan
          </span>
        </div>

        {posts.length === 0 ? (
          <div className="px-3 pt-1">
            <div
              className="py-12 px-5 rounded-[24px] nz-surface-card text-center flex flex-col items-center gap-2"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <CuteEmptySearch size={66} />
              <span className="text-[13px] font-medium">
                {query.trim() ? 'Tidak ada postingan yang cocok dengan pencarian' : 'Belum ada postingan'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                onOpenProfile={onOpenProfile}
                onToggleLike={handleToggleLike}
                onOpenComments={onOpenComments}
                onTogglePin={handleTogglePin}
                onRepost={async (orig, cap) => {
                  if (currentUser.is_guest) {
                    onRequireTelegram?.();
                    return;
                  }
                  const res = await api.createPost({
                    original_post_id: orig.id,
                    repost_caption: cap || undefined,
                    media_type: 'text',
                  });
                  onReposted?.(res.post);
                }}
                onDeletePost={async (id) => {
                  if (currentUser.is_guest) {
                    onRequireTelegram?.();
                    return;
                  }
                  await api.deletePost(id);
                  setPosts((prev) => prev.filter((p) => p.id !== id));
                }}
                onBlockUser={async (target) => {
                  if (currentUser.is_guest) {
                    onRequireTelegram?.();
                    return;
                  }
                  await api.block(target.id);
                  loadExplore(query.trim());
                }}
              />
            ))}
          </div>
        )}
      </div>

      {unfollowTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div
            className="w-full max-w-[340px] nz-surface-card rounded-[28px] p-5 flex flex-col gap-3.5 nz-modal-enter"
            style={{ color: 'var(--nz-text)' }}
          >
            <h3 className="font-display text-[15.5px] font-bold tracking-tight" style={{ color: 'var(--nz-text)' }}>
              Berhenti Mengikuti @{unfollowTarget.username}?
            </h3>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUnfollowTarget(null)}
                className="h-9.5 px-4 rounded-full nz-btn-3d-soft text-[12.5px] font-semibold"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmUnfollow}
                className="h-9.5 px-4 rounded-full text-[12.5px] font-bold text-white bg-[#FF453A] nz-press"
              >
                Ya, Unfollow
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Disc3,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Pin,
  Play,
  Repeat2,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Player, Post, PostView } from '../types';
import { api } from '../services/api';
import { audioController, useGlobalAudioState } from '../utils/audioController';
import { formatNumber, formatRelativeTime } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';
import { PostMedia } from './PostMedia';
import { RichCaption } from './RichCaption';
import { OwnerBadge } from './PlayerBadges';

// Batched viewport post-view queue (prevents burst HTTP requests when scrolling feed)
const sentViewKeys = new Set<string>();
const pendingViewCallbacks = new Map<string, Array<(count: number) => void>>();
let pendingViewPostIds = new Set<string>();
let batchTimer: ReturnType<typeof setTimeout> | null = null;

function queuePostView(
  postId: string,
  viewerId: string,
  onCountUpdated: (count: number) => void
) {
  const dedupeKey = `${viewerId}:${postId}`;
  if (sentViewKeys.has(dedupeKey)) return;
  sentViewKeys.add(dedupeKey);

  const cbs = pendingViewCallbacks.get(postId) || [];
  cbs.push(onCountUpdated);
  pendingViewCallbacks.set(postId, cbs);
  pendingViewPostIds.add(postId);

  if (batchTimer) return;
  batchTimer = setTimeout(async () => {
    batchTimer = null;
    const ids = Array.from(pendingViewPostIds);
    pendingViewPostIds = new Set<string>();
    const callbacksSnapshot = new Map(pendingViewCallbacks);
    pendingViewCallbacks.clear();

    if (ids.length === 0) return;
    try {
      const res = await api.viewPostsBatch(ids);
      const viewsMap = res.views || {};
      for (const [pid, count] of Object.entries(viewsMap)) {
        const list = callbacksSnapshot.get(pid) || [];
        for (const cb of list) {
          cb(Number(count || 0));
        }
      }
    } catch {
      // Allow retry if transient error
      for (const pid of ids) {
        sentViewKeys.delete(`${viewerId}:${pid}`);
      }
    }
  }, 350);
}

interface PostCardProps {
  post: Post;
  currentUser: Player;
  onOpenProfile: (username: string) => void;
  onToggleLike: (post: Post) => void;
  onOpenComments: (post: Post) => void;
  onRepost: (post: Post, repostCaption: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onBlockUser: (player: Player) => Promise<void>;
  onTogglePin?: (post: Post, scope?: 'feed' | 'profile', unpin?: boolean) => Promise<void>;
  pinContext?: 'feed' | 'profile';
  variant?: 'card' | 'embedded';
}

const PostCardComponent: React.FC<PostCardProps> = ({
  post,
  currentUser,
  onOpenProfile,
  onToggleLike,
  onOpenComments,
  onRepost,
  onDeletePost,
  onBlockUser,
  onTogglePin,
  pinContext = 'feed',
  variant = 'card',
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [repostOpen, setRepostOpen] = useState(false);
  const [repostCaption, setRepostCaption] = useState('');
  const [submittingRepost, setSubmittingRepost] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pinning, setPinning] = useState(false);

  const [viewsCount, setViewsCount] = useState<number>(() => Number(post.views_count || 0));
  const [viewersOpen, setViewersOpen] = useState(false);
  const [viewersList, setViewersList] = useState<PostView[]>([]);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersNotice, setViewersNotice] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const audioState = useGlobalAudioState();

  useEffect(() => {
    setViewsCount((prev) => Math.max(prev, Number(post.views_count || 0)));
  }, [post.id, post.views_count]);

  const author = post.player;
  const isMine = post.player_id === currentUser.id;
  const canInspectViewers = isMine || Boolean(currentUser.is_owner);
  const canDelete = isMine || Boolean(currentUser.is_owner);
  const canPin = (isMine || Boolean(currentUser.is_owner)) && !currentUser.is_guest;
  const isRepost = Boolean(post.original_post_id);
  const orig = post.original_post;
  const isPureRepost = Boolean(isRepost && !post.repost_caption && orig);
  const displayAuthor = isPureRepost ? orig?.player || author : author;
  const isSelfRepost = Boolean(
    isRepost &&
      orig &&
      (orig.player_id === post.player_id ||
        (orig.player?.username && author?.username && orig.player.username === author.username))
  );

  useEffect(() => {
    if (currentUser.is_guest || !currentUser.id || post.viewed_by_me) return;
    const el = articleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      queuePostView(post.id, currentUser.id, (nextCount) => {
        setViewsCount((prev) => Math.max(prev, nextCount));
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            queuePostView(post.id, currentUser.id, (nextCount) => {
              setViewsCount((prev) => Math.max(prev, nextCount));
            });
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [post.id, post.viewed_by_me, currentUser.id, currentUser.is_guest]);

  const handleOpenViewers = async () => {
    setViewersOpen(true);
    if (!canInspectViewers) {
      setViewersNotice('Daftar nama penonton hanya bisa dilihat oleh pemilik postingan.');
      return;
    }
    setViewersNotice(null);
    setViewersLoading(true);
    try {
      const res = await api.getPostViews(post.id);
      setViewersList(res.viewers || []);
      if (typeof res.views_count === 'number') {
        setViewsCount((prev) => Math.max(prev, res.views_count));
      }
    } catch (err: any) {
      setViewersNotice(err?.message || 'Gagal memuat daftar penonton');
    } finally {
      setViewersLoading(false);
    }
  };

  const handleRepostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRepost) return;
    setSubmittingRepost(true);
    try {
      await onRepost(orig || post, repostCaption.trim());
      setRepostCaption('');
      setRepostOpen(false);
    } finally {
      setSubmittingRepost(false);
    }
  };

  if (
    !displayAuthor ||
    !displayAuthor.username ||
    ['user', '-', 'guest', 'anonymous', 'anonim'].includes(displayAuthor.username.toLowerCase()) ||
    ['pengguna', 'user', 'guest', 'anonymous', 'anonim'].includes(String(displayAuthor.name || '').toLowerCase())
  ) {
    return null;
  }

  const songTarget = isPureRepost && orig ? orig : post;
  const headerSongUrl = (songTarget.song_url || '').trim();
  const headerSongKey = `post:${post.id}:${songTarget.id}`;
  const isHeaderSongPlaying = audioState.activeKey === headerSongKey && audioState.isPlaying;
  const isHeaderSongLoading = audioState.activeKey === headerSongKey && audioState.isLoading;

  const renderMediaSpeakerOverlay = (target: Post) => {
    const cleanUrl = (target.song_url || '').trim();
    if (!cleanUrl) return null;
    const trackKey = `post:${post.id}:${target.id}`;
    const isActive = audioState.activeKey === trackKey;
    const isPlaying = isActive && audioState.isPlaying;
    const isLoadingAudio = isActive && audioState.isLoading;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void audioController.toggle(trackKey, cleanUrl);
        }}
        aria-label={isPlaying ? 'Bisukan musik postingan' : 'Putar musik postingan'}
        className="absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-black/70 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center hover:bg-black/85 transition-all nz-press shadow-md"
      >
        {isLoadingAudio ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isPlaying ? (
          <Volume2 className="w-4 h-4" strokeWidth={2} />
        ) : (
          <VolumeX className="w-4 h-4" strokeWidth={2} />
        )}
      </button>
    );
  };

  const renderSongBar = (target: Post, compact = false) => {
    const cleanUrl = (target.song_url || '').trim();
    if (!cleanUrl) return null;
    const trackKey = `post:${post.id}:${target.id}`;
    const isActive = audioState.activeKey === trackKey;
    const isPlaying = isActive && audioState.isPlaying;
    const isLoadingAudio = isActive && audioState.isLoading;
    const curSec = isActive ? Math.floor(audioState.currentTime || 0) : 0;
    const durSec = isActive && audioState.duration > 0 ? Math.floor(audioState.duration) : 0;
    const pct =
      isActive && audioState.duration > 0
        ? Math.min(100, Math.max(0, (audioState.currentTime / audioState.duration) * 100))
        : 0;

    return (
      <div className={compact ? 'px-3 pb-2.5 pt-1.5' : 'px-3.5 pt-2 pb-0.5'}>
        <button
          type="button"
          onClick={() => void audioController.toggle(trackKey, cleanUrl)}
          className="relative overflow-hidden w-full px-3 py-2 rounded-[14px] nz-btn-3d-soft flex items-center gap-2.5 text-left"
          style={{
            background: isActive
              ? 'color-mix(in srgb, var(--nz-accent) 14%, var(--nz-elevated))'
              : 'color-mix(in srgb, var(--nz-elevated) 84%, var(--nz-card))',
            borderColor: isActive
              ? 'color-mix(in srgb, var(--nz-accent) 45%, var(--nz-border))'
              : 'var(--nz-border)',
          }}
          aria-label={isPlaying ? 'Jeda lagu postingan' : 'Putar lagu postingan'}
        >
          <span
            className="relative w-9 h-9 rounded-[8px] overflow-hidden shrink-0 flex items-center justify-center border"
            style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
          >
            {target.song_cover_url ? (
              <img
                src={target.song_cover_url}
                alt={target.song_title || 'Cover lagu'}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Disc3
                className={`w-4 h-4 ${isPlaying ? 'animate-spin' : ''}`}
                style={{ color: 'var(--nz-accent-text)' }}
              />
            )}
            <span className="absolute inset-0 bg-black/30 flex items-center justify-center text-white">
              {isLoadingAudio ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Music2 className="w-3 h-3 shrink-0" style={{ color: 'var(--nz-text)' }} />
              <span className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                {target.song_title || 'Lagu Musik'}
              </span>
            </div>
            <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
              {target.song_artist || 'Audio Asli'}
              {durSec > 0
                ? ` · ${Math.floor(curSec / 60)}:${String(curSec % 60).padStart(2, '0')} / ${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`
                : isPlaying
                  ? ' · Sedang diputar'
                  : ''}
            </div>
          </div>
          {isPlaying && (
            <span className="flex items-end gap-[2px] h-3.5 px-1 shrink-0" aria-hidden="true">
              <span className="w-[2.5px] h-full rounded-full animate-pulse" style={{ background: 'var(--nz-accent-text)' }} />
              <span className="w-[2.5px] h-2/3 rounded-full animate-pulse" style={{ background: 'var(--nz-accent-text)' }} />
              <span className="w-[2.5px] h-4/5 rounded-full animate-pulse" style={{ background: 'var(--nz-accent-text)' }} />
            </span>
          )}
          {isActive && pct > 0 && (
            <span
              aria-hidden="true"
              className="absolute left-0 bottom-0 h-[2px] transition-all duration-200"
              style={{ width: `${pct}%`, background: 'var(--nz-accent)' }}
            />
          )}
        </button>
      </div>
    );
  };

  return (
    <article
      ref={articleRef}
      className={
        variant === 'embedded'
          ? 'w-full'
          : 'w-[calc(100%-24px)] mx-auto my-3 rounded-[24px] nz-surface-card overflow-hidden transition-shadow'
      }
      style={variant === 'embedded' ? { background: 'transparent' } : undefined}
    >
      {/* Pinned Indicator */}
      {post.is_pinned && (pinContext === 'profile' || post.pinned_scope === 'feed') && (
        <div
          className="px-4 pt-2.5 pb-0.5 flex items-center gap-1.5 text-[11px] font-semibold"
          style={{ color: 'var(--nz-accent-text)' }}
        >
          <Pin className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          <span>{post.pinned_scope === 'feed' ? 'Disematkan di Beranda' : 'Disematkan di Profil'}</span>
        </div>
      )}

      {/* Repost Indicator */}
      {isRepost && (
        <div
          className="px-4 pt-3 pb-1 flex items-center gap-1.5 text-[11px]"
          style={{ color: 'var(--nz-text-muted)' }}
        >
          <Repeat2 className="w-3.5 h-3.5" strokeWidth={1.5} />
          {isPureRepost ? (
            <span>
              Direpost oleh{' '}
              {author ? (
                <button
                  type="button"
                  onClick={() => onOpenProfile(author.username)}
                  className="font-medium hover:underline"
                  style={{ color: 'var(--nz-accent-text)' }}
                >
                  @{author.username}
                </button>
              ) : (
                'pengguna'
              )}
            </span>
          ) : (
            <span>
              {isSelfRepost ? (
                'Merepost postingan sendiri'
              ) : (
                <>
                  Merepost dari{' '}
                  {orig?.player ? (
                    <button
                      type="button"
                      onClick={() => onOpenProfile(orig.player!.username)}
                      className="font-medium hover:underline"
                      style={{ color: 'var(--nz-accent-text)' }}
                    >
                      @{orig.player.username}
                    </button>
                  ) : (
                    'pengguna'
                  )}
                </>
              )}
            </span>
          )}
        </div>
      )}

      {/* Post Header (Single clean profile header — never doubled) */}
      <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar
            player={displayAuthor}
            size={36}
            onClick={() => displayAuthor && onOpenProfile(displayAuthor.username)}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => displayAuthor && onOpenProfile(displayAuthor.username)}
                className="font-display text-[15px] font-bold tracking-[-0.5px] truncate hover:opacity-80"
                style={{ color: 'var(--nz-text)' }}
              >
                <AppleEmojiText text={displayAuthor.name || displayAuthor.username} />
              </button>
              {displayAuthor.is_owner && <OwnerBadge compact />}
            </div>
            <div
              className="flex items-center gap-1.5 text-[11px]"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <button
                type="button"
                onClick={() => displayAuthor && onOpenProfile(displayAuthor.username)}
                className="font-semibold text-[12px] hover:opacity-80 truncate"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                @{displayAuthor.username}
              </button>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-wide whitespace-nowrap">
                {formatRelativeTime(post.created_at)}
              </span>
            </div>
            {headerSongUrl && (
              <button
                type="button"
                onClick={() => void audioController.toggle(headerSongKey, headerSongUrl)}
                className="mt-0.5 flex items-center gap-1 text-[11.5px] max-w-full hover:opacity-85 transition-opacity text-left"
                style={{ color: isHeaderSongPlaying ? 'var(--nz-accent-text)' : 'var(--nz-text)' }}
              >
                {isHeaderSongLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                ) : (
                  <Music2 className="w-3 h-3 shrink-0" strokeWidth={2} />
                )}
                <span className="font-medium truncate">
                  {songTarget.song_title || 'Lagu Musik'}
                </span>
                {songTarget.song_artist && (
                  <span className="truncate opacity-75" style={{ color: 'var(--nz-text-muted)' }}>
                    · {songTarget.song_artist}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center transition-opacity hover:opacity-80"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Opsi postingan"
          >
            <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmDelete(false);
                }}
              />
              <div
                className="absolute right-0 top-10 z-30 w-48 border rounded-[12px] overflow-hidden py-1 shadow-lg"
                style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
              >
                {displayAuthor && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile(displayAuthor.username);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80"
                    style={{ color: 'var(--nz-text)' }}
                  >
                    <User className="w-4 h-4" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.5} />
                    <span>Lihat Profil</span>
                  </button>
                )}

                {canPin && (
                  currentUser.is_owner ? (
                    <>
                      {(!post.is_pinned || post.pinned_scope === 'feed') && (
                        <button
                          type="button"
                          disabled={pinning}
                          onClick={async () => {
                            if (pinning) return;
                            setPinning(true);
                            setMenuOpen(false);
                            try {
                              if (onTogglePin) {
                                await onTogglePin(post, 'profile', false);
                              } else {
                                await api.pinPost(post.id, 'profile', false);
                              }
                            } finally {
                              setPinning(false);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                          style={{ color: 'var(--nz-text)' }}
                        >
                          <Pin className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.6} />
                          <span>{post.is_pinned ? 'Sematkan di Profil Saja' : 'Sematkan di Profil'}</span>
                        </button>
                      )}
                      {(!post.is_pinned || post.pinned_scope !== 'feed') && (
                        <button
                          type="button"
                          disabled={pinning}
                          onClick={async () => {
                            if (pinning) return;
                            setPinning(true);
                            setMenuOpen(false);
                            try {
                              if (onTogglePin) {
                                await onTogglePin(post, 'feed', false);
                              } else {
                                await api.pinPost(post.id, 'feed', false);
                              }
                            } finally {
                              setPinning(false);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                          style={{ color: 'var(--nz-accent-text)' }}
                        >
                          <Pin className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={1.6} />
                          <span>{post.is_pinned ? 'Sematkan di Beranda Juga' : 'Sematkan di Beranda'}</span>
                        </button>
                      )}
                      {post.is_pinned && (
                        <button
                          type="button"
                          disabled={pinning}
                          onClick={async () => {
                            if (pinning) return;
                            setPinning(true);
                            setMenuOpen(false);
                            try {
                              if (onTogglePin) {
                                await onTogglePin(post, post.pinned_scope || 'profile', true);
                              } else {
                                await api.pinPost(post.id, post.pinned_scope || 'profile', true);
                              }
                            } finally {
                              setPinning(false);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                          style={{ color: 'var(--nz-accent-text)' }}
                        >
                          <Pin className="w-4 h-4 shrink-0 fill-current" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={1.6} />
                          <span>Lepas Sematan</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={pinning}
                      onClick={async () => {
                        if (pinning) return;
                        setPinning(true);
                        setMenuOpen(false);
                        try {
                          if (onTogglePin) {
                            await onTogglePin(post, 'profile', Boolean(post.is_pinned));
                          } else {
                            await api.pinPost(post.id, 'profile', Boolean(post.is_pinned));
                          }
                        } finally {
                          setPinning(false);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                      style={{ color: post.is_pinned ? 'var(--nz-accent-text)' : 'var(--nz-text)' }}
                    >
                      <Pin
                        className="w-4 h-4 shrink-0"
                        style={{ color: post.is_pinned ? 'var(--nz-accent-text)' : 'var(--nz-text-muted)' }}
                        strokeWidth={1.6}
                      />
                      <span>{post.is_pinned ? 'Lepas Sematan' : 'Sematkan di Profil'}</span>
                    </button>
                  )
                )}

                {canDelete && (
                  confirmDelete ? (
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        setConfirmDelete(false);
                        await onDeletePost(post.id);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] font-medium flex items-center gap-2.5"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      <span>Konfirmasi Hapus</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      <span>Hapus Postingan</span>
                    </button>
                  )
                )}

                {displayAuthor && displayAuthor.id !== currentUser.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await onBlockUser(displayAuthor);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5"
                  >
                    <Ban className="w-4 h-4" strokeWidth={1.5} />
                    <span>Blokir @{displayAuthor.username}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Repost Body */}
      {isPureRepost && orig ? (
        <>
          {orig.caption && (!orig.media_urls || orig.media_urls.length === 0) && (
            <div className="px-4 pb-3">
              <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {orig.caption && orig.media_urls && orig.media_urls.length > 0 && orig.text_position === 'top' && (
            <div className="px-4 pb-2.5">
              <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {orig.media_urls && orig.media_urls.length > 0 && (
            <div className="px-3.5 pb-1">
              <div
                className="relative rounded-[18px] overflow-hidden border border-b-[3px] shadow-md"
                style={{ borderColor: 'var(--nz-border)' }}
              >
                <PostMedia mediaUrls={orig.media_urls} mediaType={orig.media_type} />
                {renderMediaSpeakerOverlay(orig)}
              </div>
            </div>
          )}
          {orig.caption && orig.media_urls && orig.media_urls.length > 0 && orig.text_position !== 'top' && (
            <div className="px-4 pt-2.5 pb-1">
              <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {renderSongBar(orig)}
        </>
      ) : isRepost ? (
        <>
          {post.repost_caption && (
            <div className="px-4 pb-2.5">
              <RichCaption text={post.repost_caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          <div className="px-4 pb-3">
            {orig ? (
              <div
                className="border rounded-[12px] overflow-hidden"
                style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
              >
                {!isSelfRepost && orig.player && (
                  <div
                    className="px-3 py-2.5 flex items-center gap-2 border-b"
                    style={{ borderColor: 'var(--nz-border)' }}
                  >
                    <Avatar
                      player={orig.player}
                      size={28}
                      onClick={() => orig.player && onOpenProfile(orig.player.username)}
                    />
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span
                        className="font-display text-[13px] font-bold truncate"
                        style={{ color: 'var(--nz-text)' }}
                      >
                        <AppleEmojiText text={orig.player?.name || 'Pengguna'} />
                      </span>
                      {orig.player?.is_owner && <OwnerBadge compact />}
                      <span className="text-[12px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                        @{orig.player?.username}
                      </span>
                    </div>
                  </div>
                )}
                {orig.caption && orig.media_urls && orig.media_urls.length > 0 && orig.text_position === 'top' && (
                  <div className="px-3 py-2.5">
                    <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
                  </div>
                )}
                <div className="relative">
                  <PostMedia mediaUrls={orig.media_urls} mediaType={orig.media_type} />
                  {renderMediaSpeakerOverlay(orig)}
                </div>
                {orig.caption && (!orig.media_urls || orig.media_urls.length === 0 || orig.text_position !== 'top') && (
                  <div className="px-3 py-2.5">
                    <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
                  </div>
                )}
                {renderSongBar(orig, true)}
              </div>
            ) : (
              <div
                className="border rounded-[12px] px-3 py-4 text-[13px]"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text-muted)',
                }}
              >
                Postingan asli sudah dihapus atau tidak tersedia.
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {post.caption && (!post.media_urls || post.media_urls.length === 0) && (
            <div className="px-4 pb-3">
              <RichCaption text={post.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {post.caption && post.media_urls && post.media_urls.length > 0 && post.text_position === 'top' && (
            <div className="px-4 pb-2.5">
              <RichCaption text={post.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {post.media_urls && post.media_urls.length > 0 && (
            <div className="px-3.5 pb-1">
              <div
                className="relative rounded-[18px] overflow-hidden border border-b-[3px] shadow-md"
                style={{ borderColor: 'var(--nz-border)' }}
              >
                <PostMedia mediaUrls={post.media_urls} mediaType={post.media_type} />
                {renderMediaSpeakerOverlay(post)}
              </div>
            </div>
          )}
          {post.caption && post.media_urls && post.media_urls.length > 0 && post.text_position !== 'top' && (
            <div className="px-4 pt-2.5 pb-1">
              <RichCaption text={post.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
          {renderSongBar(post)}
        </>
      )}

      {/* Action Bar — 3D tactile mini keycaps */}
      <div
        className="mx-3.5 mt-2 mb-3 pt-2.5 border-t flex items-center justify-between gap-1.5"
        style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleLike(post)}
            className={`min-h-[36px] px-2.5 rounded-[13px] flex items-center gap-1.5 ${
              post.liked_by_me ? 'nz-btn-3d-soft' : 'nz-btn-3d-soft'
            }`}
            style={{
              background: post.liked_by_me
                ? 'linear-gradient(180deg, rgba(255,69,58,0.22), rgba(255,69,58,0.12))'
                : undefined,
              borderColor: post.liked_by_me ? 'rgba(255,69,58,0.48)' : undefined,
              color: post.liked_by_me ? '#FF453A' : 'var(--nz-text-muted)',
            }}
            aria-label="Suka"
          >
            <Heart
              className={`w-[17px] h-[17px] transition-transform ${
                post.liked_by_me ? 'fill-[#FF453A] text-[#FF453A] nz-heart-pop' : ''
              }`}
              strokeWidth={1.9}
            />
            <span className="text-[12px] font-bold tabular-nums">
              {formatNumber(post.likes_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(post)}
            className="min-h-[36px] px-2.5 rounded-[13px] nz-btn-3d-soft flex items-center gap-1.5"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Komentar"
          >
            <MessageCircle className="w-[17px] h-[17px]" strokeWidth={1.9} />
            <span className="text-[12px] font-bold tabular-nums">
              {formatNumber(post.comments_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setRepostOpen((v) => !v)}
            className={`min-h-[36px] px-2.5 rounded-[13px] flex items-center gap-1.5 ${
              repostOpen ? 'nz-btn-3d' : 'nz-btn-3d-soft'
            }`}
            style={
              !repostOpen
                ? { color: 'var(--nz-text-muted)' }
                : undefined
            }
            aria-label="Repost"
          >
            <Repeat2 className="w-[17px] h-[17px]" strokeWidth={1.9} />
            <span className="text-[12px] font-semibold">Repost</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenViewers}
            className="min-h-[36px] px-2.5 rounded-[13px] nz-btn-3d-soft flex items-center gap-1"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label={`Dilihat ${formatNumber(viewsCount)} kali`}
            title={canInspectViewers ? 'Lihat siapa saja yang melihat postingan' : 'Jumlah tayangan'}
          >
            <Eye className="w-[15px] h-[15px]" strokeWidth={1.85} />
            <span className="text-[12px] font-bold tabular-nums">
              {formatNumber(viewsCount)}
            </span>
          </button>

          {canDelete && (
            <button
              type="button"
              onClick={async () => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                setConfirmDelete(false);
                await onDeletePost(post.id);
              }}
              onBlur={() => setConfirmDelete(false)}
              className="min-h-[36px] px-2.5 rounded-[13px] nz-btn-3d-soft flex items-center gap-1 text-[12px] font-semibold text-[#FF453A]"
              aria-label="Hapus postingan"
            >
              <Trash2 className="w-[14px] h-[14px]" strokeWidth={1.9} />
              <span>{confirmDelete ? 'Yakin?' : 'Hapus'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Repost Drawer */}
      {repostOpen && (
        <form
          onSubmit={handleRepostSubmit}
          className="px-4 pb-3 pt-2 border-t flex flex-col gap-2"
          style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
        >
          <input
            type="text"
            value={repostCaption}
            onChange={(e) => setRepostCaption(e.target.value)}
            placeholder="Tambahkan catatan repost (opsional)..."
            className="w-full border rounded-[12px] px-3 py-2 text-[13px] focus:outline-none shadow-[inset_0_2px_5px_rgba(0,0,0,0.2)]"
            style={{
              background: 'var(--nz-card)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text)',
            }}
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRepostOpen(false)}
              className="px-3.5 py-1.5 rounded-[11px] nz-btn-3d-soft text-[12px] font-semibold"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingRepost}
              className="px-4 py-1.5 rounded-[11px] nz-btn-3d text-[12px] font-bold disabled:opacity-50"
            >
              {submittingRepost ? 'Mengirim...' : 'Posting Ulang'}
            </button>
          </div>
        </form>
      )}

      {/* Post Viewers Bottom Sheet (Channel-style Eye Viewers) */}
      {viewersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setViewersOpen(false)}
        >
          <div
            className="w-full max-w-[420px] max-h-[72dvh] border rounded-t-[28px] sm:rounded-[24px] flex flex-col overflow-hidden shadow-2xl nz-sheet-enter"
            style={{
              background: 'var(--nz-modal-bg)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2.5 pb-1 flex justify-center sm:hidden">
              <span className="w-10 h-1 rounded-full opacity-35" style={{ background: 'var(--nz-text-muted)' }} />
            </div>
            <div
              className="px-4 h-12 border-b flex items-center justify-between shrink-0"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={1.8} />
                <span className="font-display text-[14px] font-bold tabular-nums">
                  Dilihat oleh {formatNumber(viewsCount)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewersOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:opacity-80"
                style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                aria-label="Tutup daftar penonton"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto flex-1 flex flex-col gap-1.5">
              {viewersNotice ? (
                <div
                  className="py-8 px-4 text-center text-[13px]"
                  style={{ color: 'var(--nz-text-muted)' }}
                >
                  {viewersNotice}
                </div>
              ) : viewersLoading ? (
                <div className="py-8 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat penonton...
                </div>
              ) : viewersList.length === 0 ? (
                <div className="py-8 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Belum ada yang melihat postingan ini
                </div>
              ) : (
                viewersList.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      if (!v.player?.username) return;
                      setViewersOpen(false);
                      onOpenProfile(v.player.username);
                    }}
                    className="w-full p-2 rounded-xl flex items-center justify-between gap-2.5 text-left hover:opacity-90"
                    style={{ background: 'var(--nz-card)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar player={v.player} size={36} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-display text-[13px] font-bold truncate">
                            <AppleEmojiText text={v.player?.full_name || v.player?.name || 'Pengguna'} />
                          </span>
                          {v.player?.is_owner && <OwnerBadge compact />}
                        </div>
                        <span
                          className="text-[11.5px] block truncate"
                          style={{ color: 'var(--nz-text-muted)' }}
                        >
                          @{v.player?.username || 'user'}
                        </span>
                      </div>
                    </div>
                    <span
                      className="text-[10.5px] shrink-0 uppercase tracking-wide"
                      style={{ color: 'var(--nz-text-muted)' }}
                    >
                      {formatRelativeTime(v.created_at)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
};

export const PostCard = React.memo(PostCardComponent);

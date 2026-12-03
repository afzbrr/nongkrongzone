import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Repeat2,
  Trash2,
  User,
  Ban,
  X,
} from 'lucide-react';
import type { Player, Post, PostView } from '../types';
import { api } from '../services/api';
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

  return (
    <article
      ref={articleRef}
      className="w-full border-b"
      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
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
          <PostMedia mediaUrls={orig.media_urls} mediaType={orig.media_type} />
          {orig.caption && orig.media_urls && orig.media_urls.length > 0 && orig.text_position !== 'top' && (
            <div className="px-4 pt-2.5 pb-1">
              <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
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
                <PostMedia mediaUrls={orig.media_urls} mediaType={orig.media_type} />
                {orig.caption && (!orig.media_urls || orig.media_urls.length === 0 || orig.text_position !== 'top') && (
                  <div className="px-3 py-2.5">
                    <RichCaption text={orig.caption} onSelectUsername={onOpenProfile} />
                  </div>
                )}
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
          <PostMedia mediaUrls={post.media_urls} mediaType={post.media_type} />
          {post.caption && post.media_urls && post.media_urls.length > 0 && post.text_position !== 'top' && (
            <div className="px-4 pt-2.5 pb-1">
              <RichCaption text={post.caption} onSelectUsername={onOpenProfile} />
            </div>
          )}
        </>
      )}

      {/* Action Bar */}
      <div className="px-2 py-1 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleLike(post)}
            className="min-h-[44px] px-2.5 flex items-center gap-1.5 active:scale-[0.96] transition-all duration-150"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Suka"
          >
            <Heart
              className={`w-[19px] h-[19px] transition-colors ${
                post.liked_by_me ? 'fill-[#FF453A] text-[#FF453A]' : ''
              }`}
              strokeWidth={1.5}
            />
            <span
              className="text-[12px] font-medium tabular-nums"
              style={{ color: post.liked_by_me ? '#FF453A' : 'var(--nz-text-muted)' }}
            >
              {formatNumber(post.likes_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(post)}
            className="min-h-[44px] px-2.5 flex items-center gap-1.5 active:scale-[0.96] transition-all duration-150"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Komentar"
          >
            <MessageCircle className="w-[19px] h-[19px]" strokeWidth={1.5} />
            <span className="text-[12px] font-medium tabular-nums">
              {formatNumber(post.comments_count)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setRepostOpen((v) => !v)}
            className="min-h-[44px] px-2.5 flex items-center gap-1.5 active:scale-[0.96] transition-all duration-150"
            style={{ color: repostOpen ? 'var(--nz-accent-text)' : 'var(--nz-text-muted)' }}
            aria-label="Repost"
          >
            <Repeat2 className="w-[19px] h-[19px]" strokeWidth={1.5} />
            <span className="text-[12px] font-medium">Repost</span>
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenViewers}
            className="min-h-[44px] px-2.5 flex items-center gap-1 active:scale-[0.96] transition-all duration-150 hover:opacity-85"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label={`Dilihat ${formatNumber(viewsCount)} kali`}
            title={canInspectViewers ? 'Lihat siapa saja yang melihat postingan' : 'Jumlah tayangan'}
          >
            <Eye className="w-[17px] h-[17px]" strokeWidth={1.6} />
            <span className="text-[12px] font-medium tabular-nums">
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
              className="min-h-[44px] px-2.5 flex items-center gap-1 text-[12px] font-medium text-[#FF453A] active:scale-[0.96] transition-all"
              aria-label="Hapus postingan"
            >
              <Trash2 className="w-[16px] h-[16px]" strokeWidth={1.6} />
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
            className="w-full border rounded-[10px] px-3 py-2 text-[13px] focus:outline-none"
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
              className="px-3 py-1.5 text-[12px]"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingRepost}
              className="px-4 py-1.5 rounded-full text-[12px] font-semibold hover:opacity-90 disabled:opacity-50"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              {submittingRepost ? 'Mengirim...' : 'Posting Ulang'}
            </button>
          </div>
        </form>
      )}

      {/* Post Viewers Bottom Sheet (Channel-style Eye Viewers) */}
      {viewersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setViewersOpen(false)}
        >
          <div
            className="w-full max-w-[420px] max-h-[70dvh] border rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
            style={{
              background: 'var(--nz-modal-bg)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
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
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
                style={{ color: 'var(--nz-text-muted)' }}
                aria-label="Tutup daftar penonton"
              >
                <X className="w-5 h-5" />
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

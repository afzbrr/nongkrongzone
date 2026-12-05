import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, MessageSquare, Reply, Send, Smile, Sticker, Trash2, X } from 'lucide-react';
import type { Player, Post, PostComment, StickerItem } from '../types';
import { api } from '../services/api';
import { formatNumber, formatRelativeTime, sanitizeMediaUrl } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { RichCaption } from './RichCaption';
import { OwnerBadge } from './PlayerBadges';
import { StickerPicker, StickerPreviewSheet } from './StickerPicker';

interface CommentsSheetProps {
  post: Post | null;
  currentUser: Player;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  onCommentsCountChange: (postId: string, newCount: number) => void;
  onRequireTelegram?: () => void;
}

interface CommentNodeProps {
  node: PostComment;
  depth: number;
  currentUser: Player;
  onReply: (comment: PostComment) => void;
  onToggleLike: (commentId: string) => void;
  onDelete: (commentId: string) => void;
  onOpenProfile: (username: string) => void;
  onPreviewSticker: (comment: PostComment) => void;
}

const CommentNode: React.FC<CommentNodeProps> = ({
  node,
  depth,
  currentUser,
  onReply,
  onToggleLike,
  onDelete,
  onOpenProfile,
  onPreviewSticker,
}) => {
  const isMine = node.player_id === currentUser.id;
  const canDelete = isMine || Boolean(currentUser.is_owner);
  const author = node.player;

  return (
    <div
      className={
        depth > 0
          ? 'relative ml-3.5 pl-3.5 mt-2.5'
          : 'my-2.5 p-3.5 rounded-[18px] border'
      }
      style={
        depth > 0
          ? undefined
          : {
              background: 'color-mix(in srgb, var(--nz-elevated) 54%, var(--nz-card))',
              borderColor: 'var(--nz-border)',
            }
      }
    >
      {depth > 0 && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1 bottom-1 w-px rounded-full"
          style={{ background: 'color-mix(in srgb, var(--nz-border) 75%, var(--nz-accent) 25%)' }}
        />
      )}

      <div className="flex items-start gap-2.5">
        <Avatar
          player={author}
          size={depth > 0 ? 28 : 36}
          onClick={() => author && onOpenProfile(author.username)}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => author && onOpenProfile(author.username)}
              className="font-display font-bold text-[13px] hover:underline"
              style={{ color: 'var(--nz-text)' }}
            >
              <AppleEmojiText text={author?.name || 'Pengguna'} />
            </button>
            {author?.is_owner && <OwnerBadge compact />}
            <button
              type="button"
              onClick={() => author && onOpenProfile(author.username)}
              className="text-[11.5px] hover:underline"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              @{author?.username || 'user'}
            </button>
            <span className="text-[10.5px] uppercase opacity-80" style={{ color: 'var(--nz-text-muted)' }}>
              · {formatRelativeTime(node.created_at)}
            </span>
          </div>

          {node.is_deleted ? (
            <p className="text-[13px] italic mt-1" style={{ color: 'var(--nz-text-muted)' }}>
              Komentar ini dihapus
            </p>
          ) : (
            <>
              {node.sticker_url && sanitizeMediaUrl(node.sticker_url) && (
                <div className="mt-1.5">
                  <img
                    src={sanitizeMediaUrl(node.sticker_url)!}
                    alt={node.sticker_name || 'Stiker komentar'}
                    referrerPolicy="no-referrer"
                    onClick={() => onPreviewSticker(node)}
                    className="w-[104px] h-[104px] object-contain cursor-pointer transition-transform active:scale-95 drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]"
                  />
                </div>
              )}
              {node.text && (
                <RichCaption text={node.text} onSelectUsername={onOpenProfile} className="mt-1" />
              )}
            </>
          )}

          {!node.is_deleted && (
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => onToggleLike(node.id)}
                className="h-7 px-2 rounded-[9px] flex items-center gap-1 text-[11px] font-semibold nz-press"
                style={
                  node.liked_by_me
                    ? {
                        background: 'rgba(255, 69, 58, 0.14)',
                        color: '#FF453A',
                      }
                    : { color: 'var(--nz-text-muted)' }
                }
              >
                <Heart
                  className={`w-3.5 h-3.5 ${
                    node.liked_by_me ? 'fill-[#FF453A] text-[#FF453A]' : ''
                  }`}
                  strokeWidth={node.liked_by_me ? 2 : 1.65}
                />
                <span className="tabular-nums">{formatNumber(node.likes_count)}</span>
              </button>

              <button
                type="button"
                onClick={() => onReply(node)}
                className="h-7 px-2 rounded-[9px] flex items-center gap-1 text-[11px] font-semibold nz-press"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <Reply className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>Balas</span>
              </button>

              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(node.id)}
                  className="h-7 px-2 rounded-[9px] flex items-center gap-1 text-[11px] font-semibold text-[#FF453A] hover:bg-[#FF453A]/10 nz-press ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.65} />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {node.replies && node.replies.length > 0 && (
        <div className="mt-1.5">
          {node.replies.map((child) => (
            <CommentNode
              key={child.id}
              node={child}
              depth={depth + 1}
              currentUser={currentUser}
              onReply={onReply}
              onToggleLike={onToggleLike}
              onDelete={onDelete}
              onOpenProfile={onOpenProfile}
              onPreviewSticker={onPreviewSticker}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const commentsCache = new Map<string, PostComment[]>();

export const CommentsSheet: React.FC<CommentsSheetProps> = ({
  post,
  currentUser,
  onClose,
  onOpenProfile,
  onCommentsCountChange,
  onRequireTelegram,
}) => {
  const [comments, setComments] = useState<PostComment[]>(() =>
    post ? commentsCache.get(post.id) || [] : []
  );
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [previewSticker, setPreviewSticker] = useState<{
    id?: string | null;
    image_url: string;
    name?: string | null;
    scope?: string | null;
    creator?: string | null;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!post) return;
    const cached = commentsCache.get(post.id);
    if (cached) {
      setComments(cached);
      setLoading(false);
    } else {
      setComments([]);
      setLoading(true);
    }
    setReplyTarget(null);
    setCommentError(null);
    setEmojiOpen(false);
    setStickerOpen(false);
    api
      .getComments(post.id)
      .then((res) => {
        const list = res.comments || [];
        commentsCache.set(post.id, list);
        setComments((prev) => {
          const pendingTemps = prev.filter((c) => c.id.startsWith('temp-'));
          if (pendingTemps.length === 0) return list;
          return [...list, ...pendingTemps];
        });
      })
      .catch(() => {
        if (!cached) setComments([]);
      })
      .finally(() => setLoading(false));
  }, [post?.id]);

  const commentTree = useMemo(() => {
    const map = new Map<string, PostComment>();
    const roots: PostComment[] = [];
    for (const c of comments) {
      map.set(c.id, { ...c, replies: [] });
    }
    for (const c of comments) {
      const node = map.get(c.id)!;
      if (c.parent_comment_id && map.has(c.parent_comment_id)) {
        map.get(c.parent_comment_id)!.replies!.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }, [comments]);

  if (!post) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const draftText = text.trim();
    if (!draftText) return;

    const draftReply = replyTarget;
    const tempId = `temp-comment-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticComment: PostComment = {
      id: tempId,
      post_id: post.id,
      player_id: currentUser.id,
      parent_comment_id: draftReply?.id || null,
      text: draftText,
      is_deleted: false,
      likes_count: 0,
      created_at: new Date().toISOString(),
      player: currentUser,
      liked_by_me: false,
    };

    const nextOptimisticCount = Math.max(post.comments_count || 0, comments.length) + 1;
    setCommentError(null);
    setText('');
    setReplyTarget(null);
    setComments((prev) => {
      const next = [...prev, optimisticComment];
      commentsCache.set(post.id, next);
      return next;
    });
    onCommentsCountChange(post.id, nextOptimisticCount);

    try {
      const resolvedParentId =
        draftReply?.id && !draftReply.id.startsWith('temp-') ? draftReply.id : null;
      const res = await api.addComment(post.id, draftText, resolvedParentId);
      setComments((prev) => {
        const next = prev.map((c) => {
          if (c.id === tempId) return res.comment;
          if (c.parent_comment_id === tempId) {
            return { ...c, parent_comment_id: res.comment.id };
          }
          return c;
        });
        commentsCache.set(post.id, next);
        return next;
      });
      onCommentsCountChange(post.id, res.comments_count);
    } catch (err: any) {
      setComments((prev) => {
        const next = prev.filter((c) => c.id !== tempId);
        commentsCache.set(post.id, next);
        return next;
      });
      onCommentsCountChange(post.id, Math.max(0, nextOptimisticCount - 1));
      setText((prev) => prev || draftText);
      if (draftReply) setReplyTarget(draftReply);
      setCommentError(err?.message || 'Gagal mengirim komentar. Coba lagi.');
    }
  };

  const handleSendSticker = async (sticker: StickerItem) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const draftReply = replyTarget;
    const tempId = `temp-comment-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticComment: PostComment = {
      id: tempId,
      post_id: post.id,
      player_id: currentUser.id,
      parent_comment_id: draftReply?.id || null,
      text: '',
      sticker_url: sticker.image_url,
      sticker_id: sticker.id,
      sticker_name: sticker.name,
      sticker_creator: sticker.created_by_username || null,
      is_deleted: false,
      likes_count: 0,
      created_at: new Date().toISOString(),
      player: currentUser,
      liked_by_me: false,
    };

    const nextOptimisticCount = Math.max(post.comments_count || 0, comments.length) + 1;
    setCommentError(null);
    setStickerOpen(false);
    setEmojiOpen(false);
    setReplyTarget(null);
    setComments((prev) => {
      const next = [...prev, optimisticComment];
      commentsCache.set(post.id, next);
      return next;
    });
    onCommentsCountChange(post.id, nextOptimisticCount);

    try {
      const resolvedParentId =
        draftReply?.id && !draftReply.id.startsWith('temp-') ? draftReply.id : null;
      const res = await api.addComment(post.id, '', resolvedParentId, {
        sticker_url: sticker.image_url,
        sticker_id: sticker.id,
        sticker_name: sticker.name,
        sticker_creator: sticker.created_by_username || null,
      });
      setComments((prev) => {
        const next = prev.map((c) => {
          if (c.id === tempId) return res.comment;
          if (c.parent_comment_id === tempId) {
            return { ...c, parent_comment_id: res.comment.id };
          }
          return c;
        });
        commentsCache.set(post.id, next);
        return next;
      });
      onCommentsCountChange(post.id, res.comments_count);
    } catch (err: any) {
      setComments((prev) => {
        const next = prev.filter((c) => c.id !== tempId);
        commentsCache.set(post.id, next);
        return next;
      });
      onCommentsCountChange(post.id, Math.max(0, nextOptimisticCount - 1));
      if (draftReply) setReplyTarget(draftReply);
      setCommentError(err?.message || 'Gagal mengirim stiker komentar.');
    }
  };

  const handleToggleLike = async (commentId: string) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (commentId.startsWith('temp-')) return;
    const prevTarget = comments.find((c) => c.id === commentId);
    if (prevTarget) {
      const optimisticLiked = !prevTarget.liked_by_me;
      const optimisticCount = Math.max(0, prevTarget.likes_count + (optimisticLiked ? 1 : -1));
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, liked_by_me: optimisticLiked, likes_count: optimisticCount } : c
        )
      );
    }
    try {
      const res = await api.toggleCommentLike(commentId);
      setComments((prev) => {
        const next = prev.map((c) =>
          c.id === commentId ? { ...c, liked_by_me: res.liked, likes_count: res.likes_count } : c
        );
        commentsCache.set(post.id, next);
        return next;
      });
    } catch {
      if (prevTarget) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? { ...c, liked_by_me: prevTarget.liked_by_me, likes_count: prevTarget.likes_count }
              : c
          )
        );
      }
    }
  };

  const handleDelete = async (commentId: string) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (commentId.startsWith('temp-')) return;
    await api.deleteComment(commentId);
    setComments((prev) => {
      const next = prev.map((c) =>
        c.id === commentId ? { ...c, is_deleted: true, text: 'Komentar ini dihapus' } : c
      );
      commentsCache.set(post.id, next);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs">
      <div
        className="w-full max-w-[480px] h-[84dvh] border-t border-x rounded-t-[28px] flex flex-col overflow-hidden nz-sheet-enter shadow-2xl"
        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
      >
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <span
            className="w-10 h-1 rounded-full opacity-40"
            style={{ background: 'var(--nz-text-muted)' }}
          />
        </div>

        <div
          className="px-4 h-12 border-b flex items-center justify-between shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2">
            <h3 className="font-display text-[15.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
              Komentar
            </h3>
            {comments.length > 0 && (
              <span
                className="px-2 py-0.5 rounded-[8px] text-[11px] font-bold tabular-nums"
                style={{
                  background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-elevated))',
                  color: 'var(--nz-accent-text)',
                }}
              >
                {formatNumber(comments.length)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-[12px] border flex items-center justify-center nz-press"
            style={{
              background: 'var(--nz-elevated)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text-muted)',
            }}
            aria-label="Tutup komentar"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-2">
          {loading ? (
            <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
              Memuat komentar...
            </div>
          ) : commentTree.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-center">
              <span
                className="w-12 h-12 rounded-[16px] flex items-center justify-center border"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text-muted)',
                }}
              >
                <MessageSquare className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <span className="text-[13.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                Belum ada komentar
              </span>
              <span className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                Jadilah yang pertama meramaikan obrolan ini
              </span>
            </div>
          ) : (
            commentTree.map((node) => (
              <CommentNode
                key={node.id}
                node={node}
                depth={0}
                currentUser={currentUser}
                onReply={(c) => {
                  setReplyTarget(c);
                  setTimeout(() => inputRef.current?.focus(), 20);
                }}
                onToggleLike={handleToggleLike}
                onDelete={handleDelete}
                onOpenProfile={(username) => {
                  onClose();
                  onOpenProfile(username);
                }}
                onPreviewSticker={(comment) => {
                  if (!comment.sticker_url) return;
                  setPreviewSticker({
                    id: comment.sticker_id || null,
                    image_url: comment.sticker_url,
                    name: comment.sticker_name || 'Stiker',
                    scope: comment.sticker_id?.startsWith('gstick_') ? 'global' : 'personal',
                    creator: comment.sticker_creator || comment.player?.username || null,
                  });
                }}
              />
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t px-3.5 py-3 pb-safe nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          {commentError && (
            <p className="text-[11.5px] text-[#FF453A] pb-2 px-1">{commentError}</p>
          )}
          {replyTarget && (
            <div
              className="flex items-center justify-between text-[12px] px-3 py-1.5 mb-2 rounded-[12px] border"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))',
                borderColor: 'color-mix(in srgb, var(--nz-accent) 28%, var(--nz-border))',
                color: 'var(--nz-text-muted)',
              }}
            >
              <span>
                Membalas{' '}
                <span className="font-bold" style={{ color: 'var(--nz-accent-text)' }}>
                  @{replyTarget.player?.username}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="w-6 h-6 rounded-[8px] flex items-center justify-center nz-press"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {emojiOpen && (
            <div className="pb-2.5">
              <AppleEmojiPicker
                onSelect={(emoji) => setText((prev) => `${prev}${emoji}`)}
                onClose={() => setEmojiOpen(false)}
              />
            </div>
          )}
          {stickerOpen && (
            <div className="pb-2.5">
              <StickerPicker
                currentUser={currentUser}
                onSelectSticker={handleSendSticker}
                onClose={() => setStickerOpen(false)}
                onRequireTelegram={onRequireTelegram}
              />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Avatar player={currentUser} size={36} />
            <button
              type="button"
              onClick={() => {
                setStickerOpen(false);
                setEmojiOpen((v) => !v);
              }}
              className="w-9 h-9 rounded-[12px] border flex items-center justify-center shrink-0 nz-press"
              style={{
                background: emojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: emojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
              }}
              aria-label="Emoji iPhone"
            >
              <Smile className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setEmojiOpen(false);
                setStickerOpen((v) => !v);
              }}
              className="w-9 h-9 rounded-[12px] border flex items-center justify-center shrink-0 nz-press"
              style={{
                background: stickerOpen ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: stickerOpen ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
              }}
              aria-label="Kirim stiker"
              title="Kirim stiker"
            >
              <Sticker className="w-4 h-4" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={replyTarget ? 'Tulis balasan...' : 'Tulis komentar...'}
              className="flex-1 min-w-0 h-10 border rounded-[16px] px-3.5 text-[13px] focus:outline-none"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text)',
              }}
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="w-10 h-10 rounded-[13px] flex items-center justify-center disabled:opacity-40 nz-press shrink-0"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              aria-label="Kirim komentar"
            >
              <Send className="w-4 h-4" strokeWidth={1.85} />
            </button>
          </div>
        </form>
      </div>

      <StickerPreviewSheet
        sticker={previewSticker}
        currentUser={currentUser}
        onClose={() => setPreviewSticker(null)}
        onRequireTelegram={onRequireTelegram}
      />
    </div>
  );
};

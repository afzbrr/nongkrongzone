import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  Bell,
  Check,
  CheckCheck,
  Coins,
  Gift,
  Heart,
  MessageCircle,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { NotificationItem } from '../types';
import { formatRelativeTime } from '../utils/format';
import { maskDanaKagetUrlsInPreview } from '../utils/links';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead?: (notif: NotificationItem) => void;
  onSelectNotification: (notif: NotificationItem) => void;
}

function renderNotifTypeBadge(n: NotificationItem) {
  if (n.type === 'giveaway_claim' || String(n.title || '').startsWith('Klaim Bagi-Bagi')) {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#1C1606] border border-[#FACC15] flex items-center justify-center shadow-xs"
      >
        <Gift className="w-2.5 h-2.5 text-[#FACC15]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'transfer' || n.type === 'coin_drop' || n.title === 'Terima Coin') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#14120B] border border-[#FACC15] flex items-center justify-center shadow-xs"
      >
        <Coins className="w-2.5 h-2.5 text-[#FACC15]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'gift_received') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#24111B] border border-[#F472B6] flex items-center justify-center shadow-xs"
      >
        <Gift className="w-2.5 h-2.5 text-[#F472B6]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'like') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#260D12] border border-[#FB7185] flex items-center justify-center shadow-xs"
      >
        <Heart className="w-2.5 h-2.5 text-[#FB7185] fill-current" strokeWidth={2.2} />
      </span>
    );
  }
  if (n.type === 'comment' || n.type === 'story_reply') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#0D1F2D] border border-[#38BDF8] flex items-center justify-center shadow-xs"
      >
        <MessageCircle className="w-2.5 h-2.5 text-[#38BDF8]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'follow') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#1C122D] border border-[#A78BFA] flex items-center justify-center shadow-xs"
      >
        <UserPlus className="w-2.5 h-2.5 text-[#A78BFA]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'tag' || n.type === 'mention') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#0C1D2E] border border-[#60A5FA] flex items-center justify-center shadow-xs"
      >
        <AtSign className="w-2.5 h-2.5 text-[#60A5FA]" strokeWidth={2.3} />
      </span>
    );
  }
  if (n.type === 'story_react') {
    return (
      <span
        aria-hidden="true"
        className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#23190B] border border-[#FBBF24] flex items-center justify-center shadow-xs"
      >
        <Sparkles className="w-2.5 h-2.5 text-[#FBBF24]" strokeWidth={2.3} />
      </span>
    );
  }
  return null;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onClose,
  onMarkAllRead,
  onMarkOneRead,
  onSelectNotification,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const visibleNotifications = useMemo(() => {
    if (filterTab === 'unread') return notifications.filter((n) => !n.is_read);
    return notifications;
  }, [notifications, filterTab]);

  return (
    <div className="fixed inset-0 z-40 flex justify-center" style={{ background: 'var(--nz-bg)' }}>
      <div
        className="w-full max-w-[480px] h-full sm:border-x flex flex-col"
        style={{
          background: 'var(--nz-bg)',
          borderColor: 'var(--nz-border)',
          color: 'var(--nz-text)',
        }}
      >
        {/* Sticky Glass Header */}
        <div
          className="h-14 px-3 border-b flex items-center justify-between shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-[12px] border flex items-center justify-center nz-press"
              style={{
                background: 'color-mix(in srgb, var(--nz-card) 85%, transparent)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text)',
              }}
              aria-label="Kembali"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.85} />
            </button>
            <h2
              className="font-display text-[17px] font-bold tracking-[-0.025em]"
              style={{ color: 'var(--nz-text)' }}
            >
              Notifikasi
            </h2>
            {unreadCount > 0 && (
              <span
                className="min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="h-8 px-3 rounded-[11px] border text-[11.5px] font-semibold flex items-center gap-1.5 nz-press"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-card))',
                borderColor: 'color-mix(in srgb, var(--nz-accent) 30%, var(--nz-border))',
                color: 'var(--nz-accent-text)',
              }}
            >
              <CheckCheck className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Baca semua</span>
            </button>
          )}
        </div>

        {/* Segmented Filter */}
        <div className="px-3 pt-2.5 pb-1.5 shrink-0">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-[14px] border"
            style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
          >
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className="h-8 rounded-[10px] text-[12px] font-semibold transition-all nz-press"
              style={
                filterTab === 'all'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Semua ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('unread')}
              className="h-8 rounded-[10px] text-[12px] font-semibold transition-all nz-press"
              style={
                filterTab === 'unread'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Belum dibaca ({unreadCount})
            </button>
          </div>
        </div>

        {/* Floating Cards Feed */}
        <div className="flex-1 overflow-y-auto px-3 pt-1 pb-6 flex flex-col gap-2">
          {visibleNotifications.length === 0 ? (
            <div
              className="mt-4 py-14 px-6 rounded-[22px] nz-surface-card text-center flex flex-col items-center gap-2.5"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <div
                className="w-12 h-12 rounded-2xl border flex items-center justify-center"
                style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
              >
                <Bell className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                {filterTab === 'unread' ? 'Semua notifikasi sudah dibaca' : 'Belum ada notifikasi'}
              </div>
              <p className="text-[12px] max-w-[240px]">
                {filterTab === 'unread'
                  ? 'Aktivitas baru dari teman dan postingan akan muncul di sini.'
                  : 'Like, komentar, follow, tag, atau kiriman gift akan tampil rapi di sini.'}
              </p>
            </div>
          ) : (
            visibleNotifications.map((n) => {
              const isUnread = !n.is_read;
              return (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectNotification(n)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNotification(n);
                    }
                  }}
                  className="w-full px-3.5 py-3 rounded-[18px] border flex items-start gap-3 text-left transition-all nz-press cursor-pointer"
                  style={{
                    borderColor: isUnread
                      ? 'color-mix(in srgb, var(--nz-accent) 34%, var(--nz-border))'
                      : 'var(--nz-border)',
                    background: isUnread
                      ? 'color-mix(in srgb, var(--nz-accent) 8%, var(--nz-card))'
                      : 'var(--nz-card)',
                  }}
                >
                  <div className="relative shrink-0 mt-0.5">
                    <Avatar player={n.from_player} size={36} />
                    {renderNotifTypeBadge(n)}
                  </div>

                  <div className="flex-1 min-w-0">
                    {n.message ? (
                      <>
                        <p
                          className="text-[13px] font-bold leading-[1.35]"
                          style={{ color: 'var(--nz-text)' }}
                        >
                          <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.title)} />
                        </p>
                        <p
                          className="text-[12.5px] leading-[1.42] mt-0.5"
                          style={{ color: 'var(--nz-text-body)' }}
                        >
                          <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.message)} />
                        </p>
                      </>
                    ) : (
                      <p
                        className={`text-[13px] leading-[1.42] ${isUnread ? 'font-semibold' : ''}`}
                        style={{ color: isUnread ? 'var(--nz-text)' : 'var(--nz-text-body)' }}
                      >
                        <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.title)} />
                      </p>
                    )}
                    <span
                      className="text-[10.5px] font-medium mt-1 block"
                      style={{ color: 'var(--nz-text-muted)' }}
                    >
                      {formatRelativeTime(n.created_at)}
                    </span>
                  </div>

                  {isUnread && (
                    <div className="flex items-center gap-1.5 shrink-0 mt-1">
                      {onMarkOneRead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkOneRead(n);
                          }}
                          className="w-7 h-7 rounded-[10px] border flex items-center justify-center nz-press"
                          style={{
                            background: 'var(--nz-elevated)',
                            borderColor: 'var(--nz-border)',
                            color: 'var(--nz-accent-text)',
                          }}
                          aria-label="Tandai sudah dibaca"
                          title="Tandai sudah dibaca"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                        </button>
                      )}
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ background: 'var(--nz-accent)' }}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

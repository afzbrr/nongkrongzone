import React from 'react';
import { ArrowLeft, Bell, Check, CheckCheck, Coins } from 'lucide-react';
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

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onClose,
  onMarkAllRead,
  onMarkOneRead,
  onSelectNotification,
}) => {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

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
        <div
          className="h-12 px-3 border-b flex items-center justify-between shrink-0 backdrop-blur-md"
          style={{ background: 'var(--nz-header-bg)', borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center"
              style={{ color: 'var(--nz-text)' }}
              aria-label="Kembali"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
            </button>
            <h2
              className="font-display text-[16px] font-bold tracking-[-0.5px]"
              style={{ color: 'var(--nz-text)' }}
            >
              Notifikasi
            </h2>
            {unreadCount > 0 && (
              <span
                className="min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums"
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
              className="h-8 px-3 rounded-full text-[12px] font-medium flex items-center gap-1 hover:opacity-80"
              style={{ color: 'var(--nz-accent-text)' }}
            >
              <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Baca semua</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center gap-2">
              <Bell className="w-6 h-6" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.5} />
              <p className="text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                Belum ada notifikasi
              </p>
            </div>
          ) : (
            notifications.map((n) => (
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
                className="w-full px-4 py-3 flex items-start gap-3 text-left border-b transition-opacity hover:opacity-90 cursor-pointer"
                style={{
                  borderColor: 'var(--nz-border)',
                  background: !n.is_read ? 'var(--nz-card)' : 'transparent',
                }}
              >
                <div className="relative shrink-0">
                  <Avatar player={n.from_player} size={36} />
                  {(n.type === 'transfer' ||
                    n.type === 'coin_drop' ||
                    n.title === 'Terima Coin') && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#111111] border border-[#FACC15] flex items-center justify-center"
                    >
                      <Coins className="w-2.5 h-2.5 text-[#FACC15]" strokeWidth={2.2} />
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {n.message ? (
                    <>
                      <p
                        className="text-[13px] font-semibold leading-[1.35]"
                        style={{ color: 'var(--nz-text)' }}
                      >
                        <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.title)} />
                      </p>
                      <p
                        className="text-[12.5px] leading-[1.4] mt-0.5"
                        style={{ color: 'var(--nz-text-body)' }}
                      >
                        <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.message)} />
                      </p>
                    </>
                  ) : (
                    <p className="text-[13px] leading-[1.45]" style={{ color: 'var(--nz-text-body)' }}>
                      <AppleEmojiText text={maskDanaKagetUrlsInPreview(n.title)} />
                    </p>
                  )}
                  <span
                    className="text-[11px] uppercase mt-0.5 block"
                    style={{ color: 'var(--nz-text-muted)' }}
                  >
                    {formatRelativeTime(n.created_at)}
                  </span>
                </div>
                {!n.is_read && (
                  <div className="flex items-center gap-1.5 shrink-0 mt-1">
                    {onMarkOneRead && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMarkOneRead(n);
                        }}
                        className="w-7 h-7 rounded-full border flex items-center justify-center hover:opacity-80"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-accent-text)',
                        }}
                        aria-label="Tandai sudah dibaca"
                        title="Tandai sudah dibaca"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    )}
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: 'var(--nz-accent)' }}
                    />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

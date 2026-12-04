import React, { useEffect, useMemo, useState } from 'react';
import { Check, Coins, Gift, Search, Send, Smile, X } from 'lucide-react';
import type { GiftItem, Player } from '../types';
import { GIFT_CATALOG } from '../data/storeCatalog';
import { api } from '../services/api';
import { formatNumber } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { CoinDisplay } from './PlayerBadges';
import { GiftVisual } from './GiftVisual';

interface SendGiftModalProps {
  currentUser: Player;
  initialRecipient?: Player | null;
  allPlayers?: Player[];
  initialGiftId?: string | null;
  nobarRoomId?: string | null;
  onClose: () => void;
  onGiftSent: (res: {
    gift: GiftItem;
    senderCoins: number;
    recipient: Player;
    record?: import('../types').GiftRecord;
    note?: string | null;
  }) => void;
}

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  currentUser,
  initialRecipient = null,
  allPlayers = [],
  initialGiftId = null,
  nobarRoomId = null,
  onClose,
  onGiftSent,
}) => {
  const [hiddenGiftIds, setHiddenGiftIds] = useState<Set<string>>(new Set());
  const [selectedGiftId, setSelectedGiftId] = useState<string>(
    initialGiftId || GIFT_CATALOG[0].id
  );
  const [recipient, setRecipient] = useState<Player | null>(initialRecipient);
  const [searchQ, setSearchQ] = useState('');
  const [note, setNote] = useState('');
  const [noteEmojiOpen, setNoteEmojiOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const syncCatalog = () => {
      api
        .getGiftCatalog()
        .then((res) => {
          if (!cancelled && Array.isArray(res.hiddenGiftIds)) {
            setHiddenGiftIds(new Set(res.hiddenGiftIds));
          }
        })
        .catch(() => {});
    };
    syncCatalog();
    const onWsEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ event?: string }>)?.detail;
      if (detail?.event === 'catalog:updated') {
        syncCatalog();
      }
    };
    window.addEventListener('nz-ws-event', onWsEvent);
    return () => {
      cancelled = true;
      window.removeEventListener('nz-ws-event', onWsEvent);
    };
  }, []);

  const visibleGifts = useMemo(
    () => GIFT_CATALOG.filter((g) => !hiddenGiftIds.has(g.id)),
    [hiddenGiftIds]
  );

  const selectedGift = useMemo(
    () => visibleGifts.find((g) => g.id === selectedGiftId) || visibleGifts[0] || GIFT_CATALOG[0],
    [visibleGifts, selectedGiftId]
  );

  const candidatePlayers = useMemo(() => {
    const q = searchQ.trim().toLowerCase().replace(/^@/, '');
    return allPlayers
      .filter(
        (p) =>
          p.id !== currentUser.id &&
          !p.is_banned &&
          !p.is_guest &&
          (!q ||
            p.username.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [allPlayers, currentUser.id, searchQ]);

  const canAfford = Boolean(
    currentUser.is_owner || Number(currentUser.coins || 0) >= selectedGift.price_coins
  );

  const typedUsername = searchQ.trim().replace(/^@/, '');
  const canSendToTyped =
    !recipient &&
    typedUsername.length >= 2 &&
    typedUsername.toLowerCase() !== String(currentUser.username || '').toLowerCase();

  const handleSend = async () => {
    if (!recipient && !canSendToTyped) {
      setError('Pilih atau masukkan @username penerima gift terlebih dahulu');
      return;
    }
    if (currentUser.is_guest) {
      setError('Buka NONGKRONG ZONE lewat Bot Telegram untuk mengirim gift.');
      return;
    }
    if (!canAfford) {
      setError('Coin kamu tidak cukup untuk mengirim gift ini');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await api.sendGift({
        ...(recipient?.id ? { to_player_id: recipient.id } : { to_username: typedUsername }),
        gift_id: selectedGift.id,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(nobarRoomId ? { nobar_room_id: nobarRoomId } : {}),
      });
      const cleanNote = note.trim() || null;
      onGiftSent({
        gift: res.gift || selectedGift,
        senderCoins: res.senderCoins,
        record: res.record,
        note: cleanNote,
        recipient:
          res.recipient ||
          recipient || {
            id: '',
            name: `@${typedUsername}`,
            username: typedUsername,
            coins: 0,
            is_owner: false,
            border_id: null,
          },
      });
    } catch (err: any) {
      setError(err?.message || 'Gagal mengirim gift');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[88dvh] border rounded-t-[20px] sm:rounded-[18px] flex flex-col overflow-hidden shadow-2xl"
        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
      >
        {/* Header */}
        <div
          className="px-4 h-12 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4" style={{ color: 'var(--nz-accent)' }} strokeWidth={2} />
            <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
              Kirim Gift Live
            </span>
          </div>

          <div className="flex items-center gap-2">
            <CoinDisplay coins={currentUser.coins} isOwner={currentUser.is_owner} />
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
            </button>
          </div>
        </div>

        {/* Recipient Row / Picker */}
        <div className="px-4 py-2.5 border-b shrink-0" style={{ borderColor: 'var(--nz-border)' }}>
          {recipient ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar player={recipient} size={36} />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                    <AppleEmojiText text={recipient.name} />
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                    @{recipient.username}
                  </div>
                </div>
              </div>
              {!initialRecipient && (
                <button
                  type="button"
                  onClick={() => setRecipient(null)}
                  className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg border"
                  style={{ borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                >
                  Ganti
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 absolute left-3" style={{ color: 'var(--nz-text-muted)' }} />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Cari username penerima gift..."
                  className="w-full h-9 pl-9 pr-3 rounded-[10px] border text-[12.5px] focus:outline-none"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {candidatePlayers.length === 0 ? (
                  canSendToTyped ? (
                    <span className="text-[11.5px]" style={{ color: 'var(--nz-accent-text)' }}>
                      Siap kirim langsung ke @{typedUsername}
                    </span>
                  ) : (
                    <span className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Ketik @username teman atau pilih dari daftar
                    </span>
                  )
                ) : (
                  candidatePlayers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setRecipient(p)}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-full border shrink-0 hover:opacity-90"
                      style={{
                        background: 'var(--nz-card)',
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      <Avatar player={p} size={28} />
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                        @{p.username}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* TikTok-Style Gift Grid */}
        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 gap-2">
          {visibleGifts.map((gift) => {
            const active = selectedGiftId === gift.id;
            return (
              <button
                key={gift.id}
                type="button"
                onClick={() => {
                  setSelectedGiftId(gift.id);
                  setError(null);
                }}
                className={`relative rounded-[14px] p-2.5 border flex flex-col items-center text-center gap-1.5 transition-all active:scale-95 ${
                  active ? 'ring-2' : ''
                }`}
                style={{
                  background: active
                    ? `linear-gradient(180deg, ${gift.glow_color} 0%, var(--nz-card) 85%)`
                    : 'var(--nz-card)',
                  borderColor: active ? gift.accent_color : 'var(--nz-border)',
                  boxShadow: active ? `0 0 18px ${gift.glow_color}` : undefined,
                  ...(active ? ({ '--tw-ring-color': gift.accent_color } as React.CSSProperties) : {}),
                }}
              >
                {active && (
                  <span
                    className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full flex items-center justify-center"
                    style={{ background: gift.accent_color, color: '#FFFFFF' }}
                  >
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                )}
                <GiftVisual giftId={gift.id} size={56} animate={active} />
                <span
                  className="text-[11.5px] font-bold leading-tight truncate w-full"
                  style={{ color: 'var(--nz-text)' }}
                >
                  {gift.name}
                </span>
                {currentUser.is_owner ? (
                  <span className="text-[11px] font-bold text-[#30D158]">
                    Gratis
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#FACC15] tabular-nums">
                    <Coins className="w-3 h-3" strokeWidth={2} />
                    {formatNumber(gift.price_coins)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer Send Action */}
        <div
          className="px-4 py-3 border-t flex flex-col gap-2 shrink-0 pb-safe"
          style={{ borderColor: 'var(--nz-border)', background: 'var(--nz-header-bg)' }}
        >
          {noteEmojiOpen && (
            <AppleEmojiPicker
              onSelect={(emoji) => setNote((prev) => `${prev}${emoji}`.slice(0, 120))}
              onClose={() => setNoteEmojiOpen(false)}
            />
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNoteEmojiOpen((v) => !v)}
              className="w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 hover:opacity-80"
              style={{
                background: noteEmojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: noteEmojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
              }}
              aria-label="Emoji iPhone"
            >
              <Smile className="w-4 h-4" />
            </button>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tambahkan note / pesan untuk penerima (opsional)..."
              className="flex-1 h-9 px-3 rounded-[10px] border text-[12px] focus:outline-none"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text)',
              }}
            />
          </div>
          {error && <p className="text-[11.5px] text-[#FF453A] font-medium">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                {selectedGift.name}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                {currentUser.is_owner
                  ? 'Gratis · Khusus Owner'
                  : `${formatNumber(selectedGift.price_coins)} Coin`}
              </div>
            </div>

            <button
              type="button"
              disabled={sending || (!recipient && !canSendToTyped) || !canAfford}
              onClick={handleSend}
              className="h-10 px-5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 shrink-0 hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              <Send className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>{sending ? 'Mengirim...' : 'Kirim Gift'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

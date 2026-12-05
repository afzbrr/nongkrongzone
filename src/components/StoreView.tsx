import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Check,
  Coins,
  Copy,
  Eye,
  Gift,
  MessageCircle,
  Send,
  ShoppingBag,
  Smile,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { CoinPackage, GiftItem, OwnerCatalogGiftItem, Player } from '../types';
import { COIN_PACKAGES, GIFT_CATALOG } from '../data/storeCatalog';
import { api } from '../services/api';
import { formatNumber } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { BordersView } from './BordersView';
import { GiftVisual } from './GiftVisual';
import { CoinDisplay } from './PlayerBadges';
import { SendGiftModal } from './SendGiftModal';

interface StoreViewProps {
  currentUser: Player;
  allPlayers: Player[];
  ownerPlayer: Player | null;
  initialSubTab?: 'border' | 'gift' | 'coin';
  onPlayerUpdated: (updated: Player) => void;
  onRequireTelegram?: () => void;
  onOpenChatWithOwner?: (prefillText?: string) => void;
  onGiftCelebration?: (data: {
    gift: GiftItem;
    sender: Player;
    recipientName: string;
    note?: string | null;
  }) => void;
}

const GIFT_CATEGORIES = [
  'Semua',
  'Cewe',
  'Cowo',
  'Perayaan',
  'Superhero',
  'Musik',
  'Romantis',
  'Lucu',
  'Manis',
  'Sport',
  'Spesial',
  'Couple',
  'Sultan',
] as const;

export const StoreView: React.FC<StoreViewProps> = ({
  currentUser,
  allPlayers,
  ownerPlayer,
  initialSubTab = 'border',
  onPlayerUpdated,
  onRequireTelegram,
  onOpenChatWithOwner,
  onGiftCelebration,
}) => {
  const [subTab, setSubTab] = useState<'border' | 'gift' | 'coin'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [giftCategory, setGiftCategory] = useState<string>('Semua');
  const [bagCounts, setBagCounts] = useState<Record<string, number>>({});
  const [hiddenGiftIds, setHiddenGiftIds] = useState<Set<string>>(new Set());
  const [buyingGiftId, setBuyingGiftId] = useState<string | null>(null);
  const [buyTargetGift, setBuyTargetGift] = useState<GiftItem | null>(null);
  const [buyMode, setBuyMode] = useState<'self' | 'friend'>('self');
  const [friendUsername, setFriendUsername] = useState('');
  const [friendNote, setFriendNote] = useState('');
  const [friendNoteEmojiOpen, setFriendNoteEmojiOpen] = useState(false);
  const [buyModalError, setBuyModalError] = useState<string | null>(null);
  const [sendModalGiftId, setSendModalGiftId] = useState<string | null>(null);
  const [selectedCoinPkg, setSelectedCoinPkg] = useState<CoinPackage | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [inspectedOwnerGift, setInspectedOwnerGift] = useState<GiftItem | null>(null);
  const [giftArchiveOpen, setGiftArchiveOpen] = useState(false);
  const [archivedGifts, setArchivedGifts] = useState<OwnerCatalogGiftItem[]>([]);
  const [loadingGiftArchive, setLoadingGiftArchive] = useState(false);
  const [giftArchiveBusyId, setGiftArchiveBusyId] = useState<string | null>(null);
  const [confirmGiftWipeId, setConfirmGiftWipeId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  }, []);

  const loadArchivedGifts = useCallback(async () => {
    if (!currentUser.is_owner) return;
    setLoadingGiftArchive(true);
    try {
      const res = await api.getOwnerCatalog();
      setArchivedGifts(Array.isArray(res.archivedGifts) ? res.archivedGifts : []);
    } catch {
      // Ignore transient errors
    } finally {
      setLoadingGiftArchive(false);
    }
  }, [currentUser.is_owner]);

  const loadGiftCatalog = useCallback(async () => {
    try {
      const res = await api.getGiftCatalog();
      setBagCounts(res.bagCounts || {});
      setHiddenGiftIds(new Set(Array.isArray(res.hiddenGiftIds) ? res.hiddenGiftIds : []));
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    loadGiftCatalog();
    if (currentUser.is_owner) {
      void loadArchivedGifts();
    }
  }, [loadGiftCatalog, loadArchivedGifts, currentUser.is_guest, currentUser.is_owner]);

  useEffect(() => {
    const onWsEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ event?: string }>)?.detail;
      if (detail?.event === 'catalog:updated') {
        loadGiftCatalog();
        if (currentUser.is_owner) {
          void loadArchivedGifts();
        }
      }
    };
    window.addEventListener('nz-ws-event', onWsEvent);
    return () => window.removeEventListener('nz-ws-event', onWsEvent);
  }, [loadGiftCatalog, loadArchivedGifts, currentUser.is_owner]);

  const handleArchiveGift = useCallback(
    async (gift: GiftItem) => {
      if (!currentUser.is_owner || giftArchiveBusyId) return;
      setGiftArchiveBusyId(gift.id);
      try {
        await api.archiveCatalogItem('gift', gift.id);
        setInspectedOwnerGift(null);
        await Promise.all([loadGiftCatalog(), loadArchivedGifts()]);
        showToast(`${gift.name} dihapus & masuk ke arsip`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal mengarsipkan gift', 'err');
      } finally {
        setGiftArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, giftArchiveBusyId, loadGiftCatalog, loadArchivedGifts, showToast]
  );

  const handleRestoreGift = useCallback(
    async (gift: OwnerCatalogGiftItem) => {
      if (!currentUser.is_owner || giftArchiveBusyId) return;
      setGiftArchiveBusyId(gift.id);
      try {
        await api.restoreCatalogItem('gift', gift.id);
        await Promise.all([loadGiftCatalog(), loadArchivedGifts()]);
        showToast(`${gift.name} dimunculkan lagi`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal memunculkan gift', 'err');
      } finally {
        setGiftArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, giftArchiveBusyId, loadGiftCatalog, loadArchivedGifts, showToast]
  );

  const handleWipeGiftForever = useCallback(
    async (gift: OwnerCatalogGiftItem) => {
      if (!currentUser.is_owner || giftArchiveBusyId) return;
      setGiftArchiveBusyId(gift.id);
      try {
        await api.deleteCatalogItemPermanently('gift', gift.id);
        setConfirmGiftWipeId(null);
        await Promise.all([loadGiftCatalog(), loadArchivedGifts()]);
        showToast(`${gift.name} dihapus selamanya`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal menghapus gift', 'err');
      } finally {
        setGiftArchiveBusyId(null);
      }
    },
    [currentUser.is_owner, giftArchiveBusyId, loadGiftCatalog, loadArchivedGifts, showToast]
  );

  const filteredGifts = useMemo(() => {
    const visible = GIFT_CATALOG.filter((g) => !hiddenGiftIds.has(g.id));
    if (giftCategory === 'Semua') return visible;
    return visible.filter((g) => g.category === giftCategory);
  }, [giftCategory, hiddenGiftIds]);

  const friendSuggestions = useMemo(() => {
    const q = friendUsername.trim().toLowerCase().replace(/^@/, '');
    return allPlayers
      .filter(
        (p) =>
          p.id !== currentUser.id &&
          !p.is_banned &&
          !p.is_guest &&
          (!q || p.username.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
      )
      .slice(0, 10);
  }, [allPlayers, currentUser.id, friendUsername]);

  const openBuyGiftModal = (gift: GiftItem) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!currentUser.is_owner && Number(currentUser.coins || 0) < gift.price_coins) {
      showToast('Coin kamu belum cukup untuk membeli gift ini', 'err');
      return;
    }
    setBuyTargetGift(gift);
    setBuyMode('self');
    setFriendUsername('');
    setFriendNote('');
    setBuyModalError(null);
  };

  const handleConfirmBuyGift = async () => {
    if (!buyTargetGift) return;
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!currentUser.is_owner && Number(currentUser.coins || 0) < buyTargetGift.price_coins) {
      setBuyModalError('Coin kamu belum cukup untuk membeli gift ini');
      return;
    }

    if (buyMode === 'friend') {
      const cleanUname = friendUsername.trim().replace(/^@/, '');
      if (!cleanUname) {
        setBuyModalError('Masukkan @username akun temen tujuan terlebih dahulu');
        return;
      }
      if (cleanUname.toLowerCase() === String(currentUser.username || '').toLowerCase()) {
        setBuyModalError('Tidak bisa membeli untuk akun sendiri lewat mode temen');
        return;
      }

      setBuyingGiftId(buyTargetGift.id);
      setBuyModalError(null);
      try {
        const res = await api.sendGift({
          to_username: cleanUname,
          gift_id: buyTargetGift.id,
          buy_for_friend: true,
          ...(friendNote.trim() ? { note: friendNote.trim() } : {}),
        });
        if (!currentUser.is_owner) {
          onPlayerUpdated({ ...currentUser, coins: res.senderCoins, balance: res.senderCoins });
        }
        const boughtGift = res.gift || buyTargetGift;
        const recipientUname = res.recipient?.username || cleanUname;
        const sentNote = friendNote.trim() || null;
        setBuyTargetGift(null);
        showToast(`${boughtGift.name} berhasil dikirim ke @${recipientUname}!`, 'ok');
        onGiftCelebration?.({
          gift: boughtGift,
          sender: currentUser,
          recipientName: recipientUname,
          note: sentNote,
        });
      } catch (err: any) {
        setBuyModalError(err?.message || 'Gagal membeli & mengirim gift ke akun temen');
      } finally {
        setBuyingGiftId(null);
      }
      return;
    }

    setBuyingGiftId(buyTargetGift.id);
    setBuyModalError(null);
    try {
      const res = await api.buyGift(buyTargetGift.id, 1);
      setBagCounts(res.bagCounts || {});
      if (!currentUser.is_owner) {
        onPlayerUpdated({ ...currentUser, coins: res.coins, balance: res.coins });
      }
      const boughtName = buyTargetGift.name;
      setBuyTargetGift(null);
      showToast(`${boughtName} masuk ke Tas Gift kamu!`, 'ok');
    } catch (err: any) {
      setBuyModalError(err?.message || 'Gagal membeli gift');
    } finally {
      setBuyingGiftId(null);
    }
  };

  const buildOrderMessage = (pkg: CoinPackage) => {
    const uname =
      currentUser.is_guest || !currentUser.username || currentUser.username === '-'
        ? 'pengguna'
        : `@${currentUser.username}`;
    return `Halo Owner, saya (${uname}) mau beli ${formatNumber(pkg.coins)} Coin seharga Rp ${formatNumber(pkg.price_idr)}.`;
  };

  return (
    <div className="w-full pb-20">
      {/* Top Store Header */}
      <div
        className="px-4 py-3 border-b flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--nz-border)', background: 'var(--nz-header-bg)' }}
      >
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5" style={{ color: 'var(--nz-accent)' }} strokeWidth={1.85} />
          <h1
            className="font-display text-[17px] font-bold tracking-[-0.4px]"
            style={{ color: 'var(--nz-text)' }}
          >
            Store
          </h1>
        </div>

        <div
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-semibold tabular-nums"
          style={{
            background: 'var(--nz-card)',
            borderColor: 'var(--nz-border)',
            color: 'var(--nz-text)',
          }}
        >
          <span>Saldo:</span>
          <CoinDisplay coins={currentUser.balance ?? currentUser.coins} isOwner={currentUser.is_owner} />
        </div>
      </div>

      {/* 3 Store Tabs: Border | Gift | Coin */}
      <div
        className="px-4 pt-3 pb-2.5 border-b grid grid-cols-3 gap-2"
        style={{ borderColor: 'var(--nz-border)' }}
      >
        <button
          type="button"
          onClick={() => setSubTab('border')}
          className="h-9 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all border"
          style={
            subTab === 'border'
              ? {
                  background: 'var(--nz-btn-bg)',
                  color: 'var(--nz-btn-text)',
                  borderColor: 'transparent',
                }
              : {
                  background: 'var(--nz-card)',
                  color: 'var(--nz-text-muted)',
                  borderColor: 'var(--nz-border)',
                }
          }
        >
          <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          <span>Border</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('gift')}
          className="h-9 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all border"
          style={
            subTab === 'gift'
              ? {
                  background: 'var(--nz-btn-bg)',
                  color: 'var(--nz-btn-text)',
                  borderColor: 'transparent',
                }
              : {
                  background: 'var(--nz-card)',
                  color: 'var(--nz-text-muted)',
                  borderColor: 'var(--nz-border)',
                }
          }
        >
          <Gift className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          <span>Gift</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('coin')}
          className="h-9 rounded-[10px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all border"
          style={
            subTab === 'coin'
              ? {
                  background: 'var(--nz-btn-bg)',
                  color: 'var(--nz-btn-text)',
                  borderColor: 'transparent',
                }
              : {
                  background: 'var(--nz-card)',
                  color: 'var(--nz-text-muted)',
                  borderColor: 'var(--nz-border)',
                }
          }
        >
          <Coins className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
          <span>Coin</span>
        </button>
      </div>

      {/* TAB 1: BORDER */}
      {subTab === 'border' && (
        <BordersView
          currentUser={currentUser}
          onPlayerUpdated={onPlayerUpdated}
          embedded
        />
      )}

      {/* TAB 2: GIFT STORE (TikTok-Live Animated Gifts) */}
      {subTab === 'gift' && (
        <div>
          <div
            className="px-4 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            style={{ borderColor: 'var(--nz-border)' }}
          >
            {GIFT_CATEGORIES.map((cat) => {
              const active = giftCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGiftCategory(cat)}
                  className="h-7 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors border"
                  style={
                    active
                      ? {
                          background: 'var(--nz-btn-bg)',
                          color: 'var(--nz-btn-text)',
                          borderColor: 'transparent',
                        }
                      : {
                          background: 'var(--nz-card)',
                          color: 'var(--nz-text-muted)',
                          borderColor: 'var(--nz-border)',
                        }
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="p-4 grid grid-cols-2 gap-3">
            {filteredGifts.map((gift) => {
              const bagQty = Number(bagCounts[gift.id] || 0);
              const isBusy = buyingGiftId === gift.id;
              const enoughCoins =
                currentUser.is_owner || Number(currentUser.coins || 0) >= gift.price_coins;

              return (
                <div
                  key={gift.id}
                  onClick={() => {
                    if (currentUser.is_owner) {
                      setInspectedOwnerGift(gift);
                    }
                  }}
                  className={`relative rounded-2xl p-3.5 border flex flex-col items-center text-center gap-2 overflow-hidden ${
                    currentUser.is_owner ? 'cursor-pointer active:scale-[0.985] transition-transform' : ''
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 24%, ${gift.glow_color} 0%, var(--nz-card) 72%)`,
                    borderColor: 'var(--nz-border)',
                  }}
                >
                  {bagQty > 0 && (
                    <span className="absolute top-2 right-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#30D158]/20 text-[#30D158] tabular-nums">
                      Tas x{bagQty}
                    </span>
                  )}

                  <span
                    className="self-start text-[10px] font-semibold uppercase tracking-wide"
                    style={{ color: gift.secondary_color }}
                  >
                    {gift.tag || gift.category}
                  </span>

                  <div className="my-1">
                    <GiftVisual giftId={gift.id} size={76} animate />
                  </div>

                  <div className="w-full min-w-0">
                    <div
                      className="font-display text-[13.5px] font-bold truncate"
                      style={{ color: 'var(--nz-text)' }}
                    >
                      {gift.name}
                    </div>
                    <p
                      className="text-[11px] leading-snug line-clamp-2 mt-0.5 min-h-[30px]"
                      style={{ color: 'var(--nz-text-muted)' }}
                    >
                      {gift.description}
                    </p>
                  </div>

                  {currentUser.is_owner ? (
                    <div className="inline-flex items-center gap-1.5 text-[12px] font-bold tabular-nums">
                      <span className="text-[#30D158]">Gratis · Owner</span>
                      <span
                        className="line-through text-[10.5px] font-medium opacity-60"
                        style={{ color: 'var(--nz-text-muted)' }}
                      >
                        {formatNumber(gift.price_coins)}
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#FACC15] tabular-nums">
                      <Coins className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>{formatNumber(gift.price_coins)} Coin</span>
                    </div>
                  )}

                  <div className="w-full grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={isBusy || (!currentUser.is_guest && !enoughCoins)}
                      onClick={(e) => {
                        e.stopPropagation();
                        openBuyGiftModal(gift);
                      }}
                      className="h-8 rounded-xl text-[11.5px] font-bold border hover:opacity-90 active:scale-95 disabled:opacity-45 transition-all"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    >
                      {isBusy ? '...' : 'Beli'}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (currentUser.is_guest) {
                          onRequireTelegram?.();
                          return;
                        }
                        setSendModalGiftId(gift.id);
                      }}
                      className="h-8 rounded-xl text-[11.5px] font-bold inline-flex items-center justify-center gap-1 hover:opacity-90 active:scale-95 transition-all"
                      style={{
                        background: 'var(--nz-btn-bg)',
                        color: 'var(--nz-btn-text)',
                      }}
                    >
                      <Send className="w-3 h-3" strokeWidth={2.2} />
                      <span>Kirim</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Owner-Only Small 'arsip' Bar at the Very Bottom of All Gifts */}
          {currentUser.is_owner && (
            <div className="px-4 pb-6 pt-1 flex flex-col gap-2">
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setGiftArchiveOpen((v) => !v);
                    setConfirmGiftWipeId(null);
                    if (!giftArchiveOpen) {
                      void loadArchivedGifts();
                    }
                  }}
                  className="h-8 px-3 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5"
                  style={{
                    background: giftArchiveOpen ? 'var(--nz-elevated)' : 'var(--nz-card)',
                    borderColor: giftArchiveOpen ? 'var(--nz-accent)' : 'var(--nz-border)',
                    color: giftArchiveOpen ? 'var(--nz-text)' : 'var(--nz-text-muted)',
                  }}
                >
                  <Archive className="w-3 h-3" strokeWidth={1.8} />
                  <span>arsip ({archivedGifts.length})</span>
                </button>
              </div>

              {giftArchiveOpen && (
                <div
                  className="rounded-2xl border p-3 flex flex-col gap-2"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  {loadingGiftArchive && archivedGifts.length === 0 ? (
                    <div className="py-4 text-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Memuat arsip gift...
                    </div>
                  ) : archivedGifts.length === 0 ? (
                    <div className="py-4 text-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Belum ada gift di arsip
                    </div>
                  ) : (
                    archivedGifts.map((g) => {
                      const isBusyArch = giftArchiveBusyId === g.id;
                      const confirming = confirmGiftWipeId === g.id;
                      return (
                        <div
                          key={g.id}
                          className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                          style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <GiftVisual giftId={g.id} size={40} />
                            <div className="min-w-0 flex-1">
                              <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                                {g.name}
                              </div>
                              <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                                {g.category} · {formatNumber(g.price_coins)} Coin
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusyArch}
                              onClick={() => void handleRestoreGift(g)}
                              className="h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                            >
                              <Eye className="w-3 h-3" />
                              <span>Munculkan</span>
                            </button>
                            {confirming ? (
                              <button
                                type="button"
                                disabled={isBusyArch}
                                onClick={() => void handleWipeGiftForever(g)}
                                className="h-7 px-2 rounded-lg bg-[#FF453A] text-white text-[11px] font-bold disabled:opacity-50"
                              >
                                Yakin?
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusyArch}
                                onClick={() => setConfirmGiftWipeId(g.id)}
                                className="w-7 h-7 rounded-lg border border-[#FF453A]/35 bg-[#FF453A]/10 text-[#FF453A] flex items-center justify-center disabled:opacity-50"
                                aria-label={`Hapus selamanya ${g.name}`}
                                title="Hapus Selamanya"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Owner-Only Gift Detail Action Modal */}
      {currentUser.is_owner && inspectedOwnerGift && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectedOwnerGift(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-t-[24px] sm:rounded-[24px] border p-5 flex flex-col items-center text-center gap-3.5 nz-sheet-enter"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--nz-text-muted)' }}>
                Kelola Gift · Owner
              </span>
              <button
                type="button"
                onClick={() => setInspectedOwnerGift(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <GiftVisual giftId={inspectedOwnerGift.id} size={96} animate />

            <div>
              <div className="font-display text-[16px] font-bold" style={{ color: 'var(--nz-text)' }}>
                {inspectedOwnerGift.name}
              </div>
              <div className="text-[12px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                {inspectedOwnerGift.description}
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = inspectedOwnerGift;
                  setInspectedOwnerGift(null);
                  openBuyGiftModal(target);
                }}
                className="h-10 rounded-xl border text-[12.5px] font-bold"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                Beli
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectedOwnerGift;
                  setInspectedOwnerGift(null);
                  setSendModalGiftId(target.id);
                }}
                className="h-10 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim</span>
              </button>
            </div>

            <button
              type="button"
              disabled={giftArchiveBusyId === inspectedOwnerGift.id}
              onClick={() => void handleArchiveGift(inspectedOwnerGift)}
              className="w-full h-11 rounded-xl border border-[#FF453A]/45 bg-[#FF453A]/12 text-[#FF453A] text-[13px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>{giftArchiveBusyId === inspectedOwnerGift.id ? 'Menghapus...' : 'Hapus Permanen'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: COIN TOP-UP LIST */}
      {subTab === 'coin' && (
        <div className="p-4 flex flex-col gap-3.5">
          <div
            className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
            style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
          >
            <div className="min-w-0">
              <div className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Daftar Harga Coin Resmi
              </div>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                Setiap kelipatan 2.000 Coin hanya Rp 1.000 · Proses cepat langsung via Owner
              </p>
            </div>
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ background: 'rgba(250, 204, 21, 0.14)', color: '#FACC15' }}
            >
              <Coins className="w-5 h-5" strokeWidth={2} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {COIN_PACKAGES.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => {
                  setCopiedOrder(false);
                  setSelectedCoinPkg(pkg);
                }}
                className={`relative rounded-2xl p-4 border text-left flex flex-col gap-2.5 transition-all hover:opacity-95 active:scale-[0.98] ${
                  pkg.popular ? 'ring-1 ring-[#FACC15]/70' : ''
                }`}
                style={{
                  background: pkg.popular
                    ? 'radial-gradient(circle at 80% 15%, rgba(250, 204, 21, 0.16), var(--nz-card) 70%)'
                    : 'var(--nz-card)',
                  borderColor: pkg.popular ? '#FACC15' : 'var(--nz-border)',
                }}
              >
                {pkg.popular && (
                  <span className="self-start text-[10px] font-bold uppercase tracking-wider text-[#FACC15]">
                    Paling Laris
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(250, 204, 21, 0.15)', color: '#FACC15' }}
                  >
                    <Coins className="w-4.5 h-4.5" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="font-display text-[15px] font-extrabold tabular-nums truncate"
                      style={{ color: 'var(--nz-text)' }}
                    >
                      {formatNumber(pkg.coins)} Coin
                    </div>
                    <div
                      className="text-[12.5px] font-bold tabular-nums"
                      style={{ color: 'var(--nz-accent-text)' }}
                    >
                      Rp {formatNumber(pkg.price_idr)}
                    </div>
                  </div>
                </div>

                <div
                  className="w-full h-8 rounded-xl text-[12px] font-bold flex items-center justify-center mt-auto"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  Pilih Paket
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Buy Gift Modal: Akun Sendiri vs Akun Temen */}
      {buyTargetGift && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center"
          onClick={() => {
            if (!buyingGiftId) setBuyTargetGift(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] border rounded-t-[20px] sm:rounded-[18px] p-4 flex flex-col gap-3.5 shadow-2xl"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="flex items-center justify-between pb-2.5 border-b"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <div className="flex items-center gap-2">
                <Gift className="w-4.5 h-4.5" style={{ color: 'var(--nz-accent)' }} strokeWidth={2.2} />
                <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Beli Gift
                </span>
              </div>
              <button
                type="button"
                disabled={Boolean(buyingGiftId)}
                onClick={() => setBuyTargetGift(null)}
              >
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            <div
              className="p-3 rounded-xl border flex items-center gap-3"
              style={{
                background: `radial-gradient(circle at 20% 50%, ${buyTargetGift.glow_color}, var(--nz-card) 75%)`,
                borderColor: 'var(--nz-border)',
              }}
            >
              <GiftVisual giftId={buyTargetGift.id} size={56} animate />
              <div className="min-w-0 flex-1">
                <div className="font-display text-[14.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                  {buyTargetGift.name}
                </div>
                {currentUser.is_owner ? (
                  <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold tabular-nums mt-0.5">
                    <span className="text-[#30D158]">Gratis · Khusus Owner</span>
                    <span
                      className="line-through text-[11px] font-medium opacity-60"
                      style={{ color: 'var(--nz-text-muted)' }}
                    >
                      {formatNumber(buyTargetGift.price_coins)} Coin
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#FACC15] tabular-nums mt-0.5">
                    <Coins className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>{formatNumber(buyTargetGift.price_coins)} Coin</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold uppercase tracking-wide" style={{ color: 'var(--nz-text-muted)' }}>
                Pilih Tujuan Pembelian
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBuyMode('self');
                    setBuyModalError(null);
                  }}
                  className="p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all"
                  style={
                    buyMode === 'self'
                      ? {
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-accent)',
                          color: 'var(--nz-text)',
                        }
                      : {
                          background: 'var(--nz-card)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text-muted)',
                        }
                  }
                >
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span>Akun Sendiri</span>
                  </div>
                  <span className="text-[11px] leading-tight" style={{ color: 'var(--nz-text-muted)' }}>
                    Simpan ke Tas Gift kamu
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBuyMode('friend');
                    setBuyModalError(null);
                  }}
                  className="p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all"
                  style={
                    buyMode === 'friend'
                      ? {
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-accent)',
                          color: 'var(--nz-text)',
                        }
                      : {
                          background: 'var(--nz-card)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text-muted)',
                        }
                  }
                >
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Akun Temen</span>
                  </div>
                  <span className="text-[11px] leading-tight" style={{ color: 'var(--nz-text-muted)' }}>
                    Langsung kirim ke teman
                  </span>
                </button>
              </div>
            </div>

            {buyMode === 'friend' && (
              <div className="flex flex-col gap-2">
                <label className="text-[12px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                  Username Akun Temen
                </label>
                <input
                  type="text"
                  value={friendUsername}
                  onChange={(e) => {
                    setFriendUsername(e.target.value);
                    setBuyModalError(null);
                  }}
                  placeholder="Contoh: @username_temen"
                  className="w-full h-10 px-3 rounded-xl border text-[13px] focus:outline-none"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                />
                {friendSuggestions.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                    {friendSuggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setFriendUsername(`@${p.username}`);
                          setBuyModalError(null);
                        }}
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
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                      Note / Pesan (opsional)
                    </label>
                    <span className="text-[10.5px] tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                      {friendNote.length}/120
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFriendNoteEmojiOpen((v) => !v)}
                      className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 hover:opacity-80"
                      style={{
                        background: friendNoteEmojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: friendNoteEmojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
                      }}
                      aria-label="Emoji iPhone"
                    >
                      <Smile className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      maxLength={120}
                      value={friendNote}
                      onChange={(e) => setFriendNote(e.target.value)}
                      placeholder="Tulis pesan manis untuk temanmu..."
                      className="flex-1 h-10 px-3 rounded-xl border text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </div>
                  {friendNoteEmojiOpen && (
                    <AppleEmojiPicker
                      onSelect={(emoji) => setFriendNote((prev) => `${prev}${emoji}`.slice(0, 120))}
                      onClose={() => setFriendNoteEmojiOpen(false)}
                    />
                  )}
                </div>
              </div>
            )}

            {buyModalError && (
              <p className="text-[12px] text-[#FF453A] font-medium leading-snug">
                {buyModalError}
              </p>
            )}

            <button
              type="button"
              disabled={Boolean(buyingGiftId)}
              onClick={handleConfirmBuyGift}
              className="w-full h-10 rounded-full text-[13px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              {buyMode === 'friend' ? (
                <>
                  <Send className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span>
                    {buyingGiftId
                      ? 'Mengirim...'
                      : currentUser.is_owner
                        ? 'Kirim Gratis ke Temen'
                        : 'Beli & Kirim ke Temen'}
                  </span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.2} />
                  <span>
                    {buyingGiftId
                      ? 'Membeli...'
                      : currentUser.is_owner
                        ? 'Ambil Gratis ke Tas Gift'
                        : 'Beli ke Tas Gift'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Send Gift Modal from Store */}
      {sendModalGiftId && (
        <SendGiftModal
          currentUser={currentUser}
          allPlayers={allPlayers}
          initialGiftId={sendModalGiftId}
          onClose={() => setSendModalGiftId(null)}
          onGiftSent={(res) => {
            setSendModalGiftId(null);
            if (!currentUser.is_owner) {
              onPlayerUpdated({
                ...currentUser,
                coins: res.senderCoins,
                balance: res.senderCoins,
              });
            }
            onGiftCelebration?.({
              gift: res.gift,
              sender: currentUser,
              recipientName: res.recipient.username,
              note: res.note || null,
            });
          }}
        />
      )}

      {/* Coin Package Order Sheet */}
      {selectedCoinPkg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center"
          onClick={() => setSelectedCoinPkg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] border rounded-t-[20px] sm:rounded-[18px] p-4 flex flex-col gap-3.5 shadow-2xl"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="flex items-center justify-between pb-2.5 border-b"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <div className="flex items-center gap-2">
                <Coins className="w-4.5 h-4.5 text-[#FACC15]" strokeWidth={2.2} />
                <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Beli Coin Nongkrong Zone
                </span>
              </div>
              <button type="button" onClick={() => setSelectedCoinPkg(null)}>
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            <div
              className="p-3.5 rounded-xl border flex items-center justify-between"
              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
            >
              <div>
                <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Paket Dipilih
                </div>
                <div className="font-display text-[18px] font-extrabold text-[#FACC15] tabular-nums">
                  {formatNumber(selectedCoinPkg.coins)} Coin
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Total Harga
                </div>
                <div className="font-display text-[17px] font-bold tabular-nums" style={{ color: 'var(--nz-text)' }}>
                  Rp {formatNumber(selectedCoinPkg.price_idr)}
                </div>
              </div>
            </div>

            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
              Kirim pesanan ini ke Owner ({ownerPlayer ? `@${ownerPlayer.username}` : '@istamina'}) untuk pembayaran dan pengisian saldo Coin secara langsung.
            </p>

            <div className="flex flex-col gap-2">
              {!currentUser.is_owner && onOpenChatWithOwner && (
                <button
                  type="button"
                  onClick={() => {
                    if (currentUser.is_guest) {
                      onRequireTelegram?.();
                      return;
                    }
                    const msg = buildOrderMessage(selectedCoinPkg);
                    setSelectedCoinPkg(null);
                    onOpenChatWithOwner(msg);
                  }}
                  className="w-full h-10 rounded-full text-[13px] font-bold flex items-center justify-center gap-2 hover:opacity-90"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <MessageCircle className="w-4 h-4" strokeWidth={2} />
                  <span>Chat Owner Sekarang</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const text = buildOrderMessage(selectedCoinPkg);
                  navigator.clipboard?.writeText(text).catch(() => {});
                  setCopiedOrder(true);
                  setTimeout(() => setCopiedOrder(false), 2000);
                }}
                className="w-full h-10 rounded-full border text-[12.5px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                {copiedOrder ? <Check className="w-4 h-4 text-[#30D158]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedOrder ? 'Format Order Tersalin!' : 'Salin Format Order'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Store Toast */}
      {toast && (
        <div
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-[12.5px] font-medium shadow-lg"
          style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
        >
          <span style={{ color: toast.type === 'err' ? '#FF453A' : 'var(--nz-text)' }}>
            <AppleEmojiText text={toast.text} />
          </span>
        </div>
      )}
    </div>
  );
};

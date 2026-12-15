import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  AtSign,
  Award,
  Banknote,
  Check,
  Coins,
  Copy,
  Edit3,
  Eye,
  Gift,
  Loader2,
  MessageCircle,
  Search,
  Send,
  ShoppingBag,
  Smile,
  Sparkles,
  Tag,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  CoinPackage,
  GiftItem,
  OwnerCatalogGiftItem,
  Player,
  UsernameAssetListing,
} from '../types';
import { COIN_PACKAGES, GIFT_CATALOG } from '../data/storeCatalog';
import { syncUsernameMarketToFirestore } from '../lib/firebase';
import { api } from '../services/api';
import { formatNumber } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { BordersView } from './BordersView';
import { Coin3DIcon } from './CuteCharms';
import { GiftVisual } from './GiftVisual';
import { CoinDisplay, OwnerBadge } from './PlayerBadges';
import { SendGiftModal } from './SendGiftModal';
import {
  collectCollectibleHandles,
  markBackupUsernameAdded,
  removeBackupUsername,
  syncAndRecoverMyUsernames,
} from '../utils/usernameBackup';

interface StoreViewProps {
  currentUser: Player;
  allPlayers: Player[];
  ownerPlayer: Player | null;
  initialSubTab?: 'border' | 'gift' | 'coin' | 'username';
  onPlayerUpdated: (updated: Player) => void;
  onRequireTelegram?: () => void;
  onOpenChatWithOwner?: (prefillText?: string) => void;
  onOpenChatWithPeer?: (peer: Player, prefillText?: string) => void;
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
  onOpenChatWithPeer,
  onGiftCelebration,
}) => {
  const [subTab, setSubTab] = useState<'border' | 'gift' | 'coin' | 'username'>(initialSubTab);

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

  // Fragment-style Username Market state (Rupiah / Uang P2P)
  const [usernameSection, setUsernameSection] = useState<'market' | 'sell' | 'mine'>('market');
  const [usernameListings, setUsernameListings] = useState<UsernameAssetListing[]>([]);
  const [myUsernames, setMyUsernames] = useState<UsernameAssetListing[]>([]);
  const [usernameMinPrice, setUsernameMinPrice] = useState(1000);
  const [usernameMaxPrice, setUsernameMaxPrice] = useState(1_000_000_000);
  const [loadingMarket, setLoadingMarket] = useState(false);
  const [marketSearch, setMarketSearch] = useState('');
  const [buyTargetUsername, setBuyTargetUsername] = useState<UsernameAssetListing | null>(null);
  const [sellUsernameInput, setSellUsernameInput] = useState('');
  const [sellPriceInput, setSellPriceInput] = useState('50000');
  const [sellCheckState, setSellCheckState] = useState<{
    checking: boolean;
    valid: boolean;
    available: boolean;
    reason: string;
    normalized: string;
  } | null>(null);
  const [submittingSell, setSubmittingSell] = useState(false);
  const [editingAsset, setEditingAsset] = useState<UsernameAssetListing | null>(null);
  const [editAssetPrice, setEditAssetPrice] = useState('');
  const [savingAssetId, setSavingAssetId] = useState<string | null>(null);
  const [equippingAssetId, setEquippingAssetId] = useState<string | null>(null);
  const [transferTargetAsset, setTransferTargetAsset] = useState<UsernameAssetListing | null>(null);
  const [transferToUsername, setTransferToUsername] = useState('');
  const [transferringAssetId, setTransferringAssetId] = useState<string | null>(null);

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

  const loadUsernameMarket = useCallback(async () => {
    setLoadingMarket(true);
    try {
      const res = await api.getUsernameMarket();
      const rawMine = Array.isArray(res.myUsernames) ? res.myUsernames : [];
      const syncedMine = currentUser.is_guest
        ? rawMine
        : await syncAndRecoverMyUsernames(currentUser.id, rawMine, {
            isOwner: currentUser.is_owner,
            telegramId: currentUser.telegram_id,
            fallbackHandles: currentUser.collectible_usernames,
          });
      let finalMine = syncedMine;
      if (syncedMine.length !== rawMine.length) {
        const refreshed = await api.getUsernameMarket();
        setUsernameListings(Array.isArray(refreshed.listings) ? refreshed.listings : []);
        finalMine = Array.isArray(refreshed.myUsernames) ? refreshed.myUsernames : syncedMine;
      } else {
        setUsernameListings(Array.isArray(res.listings) ? res.listings : []);
      }
      setMyUsernames(finalMine);
      if (!currentUser.is_guest) {
        const nextHandles = collectCollectibleHandles(currentUser.username, finalMine);
        const prevHandles = (currentUser.collectible_usernames || []).map((h) => h.toLowerCase());
        const diff =
          nextHandles.length !== prevHandles.length ||
          nextHandles.some((h, idx) => h.toLowerCase() !== prevHandles[idx]);
        if (diff) {
          onPlayerUpdated({ ...currentUser, collectible_usernames: nextHandles });
        }
      }
      if (res.systemInfo?.minPriceIdr) setUsernameMinPrice(res.systemInfo.minPriceIdr);
      if (res.systemInfo?.maxPriceIdr) setUsernameMaxPrice(res.systemInfo.maxPriceIdr);
    } catch {
      // Ignore transient errors
    } finally {
      setLoadingMarket(false);
    }
  }, [
    currentUser.id,
    currentUser.is_guest,
    currentUser.is_owner,
    currentUser.telegram_id,
    currentUser.username,
    currentUser.collectible_usernames,
    onPlayerUpdated,
  ]);

  const handleUnlistUsername = useCallback(
    async (asset: UsernameAssetListing) => {
      if (savingAssetId) return;
      setSavingAssetId(asset.id);
      try {
        await api.updateUsernameListing(asset.id, { is_listed: false });
        markBackupUsernameAdded(
          currentUser.id,
          { username: asset.username, is_listed: false, price_idr: Number(asset.price_idr || 0) },
          { isOwner: currentUser.is_owner, telegramId: currentUser.telegram_id }
        );
        void syncUsernameMarketToFirestore({
          id: asset.id,
          username: asset.username,
          priceIdr: Number(asset.price_idr || usernameMinPrice),
          isListed: false,
        });
        setEditingAsset((prev) => (prev?.id === asset.id ? null : prev));
        await loadUsernameMarket();
        showToast(`@${asset.username} dihapus dari Store (batal jual)`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal menghapus username dari Store', 'err');
      } finally {
        setSavingAssetId(null);
      }
    },
    [
      savingAssetId,
      currentUser.id,
      currentUser.is_owner,
      currentUser.telegram_id,
      usernameMinPrice,
      loadUsernameMarket,
      showToast,
    ]
  );

  const handleDeleteUnusedUsername = useCallback(
    async (asset: UsernameAssetListing) => {
      if (savingAssetId) return;
      setSavingAssetId(asset.id);
      try {
        await api.deleteUsername(asset.id);
        removeBackupUsername(currentUser.id, asset.username, {
          isOwner: currentUser.is_owner,
          telegramId: currentUser.telegram_id,
        });
        void syncUsernameMarketToFirestore({
          id: asset.id,
          username: asset.username,
          priceIdr: Number(asset.price_idr || usernameMinPrice),
          isListed: false,
        });
        await loadUsernameMarket();
        showToast(`@${asset.username} dihapus dari koleksimu`, 'ok');
      } catch (err: any) {
        showToast(err?.message || 'Gagal menghapus username', 'err');
      } finally {
        setSavingAssetId(null);
      }
    },
    [
      savingAssetId,
      currentUser.id,
      currentUser.is_owner,
      currentUser.telegram_id,
      usernameMinPrice,
      loadUsernameMarket,
      showToast,
    ]
  );

  useEffect(() => {
    loadGiftCatalog();
    if (currentUser.is_owner) {
      void loadArchivedGifts();
    }
  }, [loadGiftCatalog, loadArchivedGifts, currentUser.is_guest, currentUser.is_owner]);

  useEffect(() => {
    if (subTab === 'username') {
      void loadUsernameMarket();
    }
  }, [subTab, loadUsernameMarket]);

  useEffect(() => {
    const clean = sellUsernameInput.trim().replace(/^@+/, '').toLowerCase();
    if (!clean || subTab !== 'username' || usernameSection !== 'sell') {
      setSellCheckState(null);
      return;
    }
    const ownedMatch = myUsernames.find((u) => u.username.toLowerCase() === clean);
    if (ownedMatch) {
      setSellCheckState({
        checking: false,
        valid: true,
        available: true,
        normalized: clean,
        reason: ownedMatch.is_listed
          ? `@${clean} milikmu (sedang dijual · Rp ${formatNumber(ownedMatch.price_idr || 0)})`
          : `@${clean} milikmu · siap dijual`,
      });
      return;
    }
    setSellCheckState({
      checking: true,
      valid: false,
      available: false,
      normalized: clean,
      reason: 'Mengecek ketersediaan username...',
    });
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.checkUsernameAvailability(clean);
        setSellCheckState({
          checking: false,
          valid: res.valid,
          available: res.available,
          normalized: res.username || clean,
          reason: res.reason,
        });
      } catch {
        setSellCheckState(null);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [sellUsernameInput, subTab, usernameSection, myUsernames]);

  useEffect(() => {
    const onWsEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ event?: string }>)?.detail;
      if (detail?.event === 'catalog:updated') {
        loadGiftCatalog();
        if (currentUser.is_owner) {
          void loadArchivedGifts();
        }
      }
      if (detail?.event === 'username_market:updated') {
        void loadUsernameMarket();
      }
    };
    window.addEventListener('nz-ws-event', onWsEvent);
    return () => window.removeEventListener('nz-ws-event', onWsEvent);
  }, [loadGiftCatalog, loadArchivedGifts, loadUsernameMarket, currentUser.is_owner]);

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
      {/* Sleek Luxury Store Header */}
      <div
        className="mx-3 mt-2.5 px-4 py-2.5 rounded-[20px] nz-wallet-strip flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h1
              className="font-display text-[15.5px] font-bold tracking-[-0.4px] leading-tight"
              style={{ color: 'var(--nz-text)' }}
            >
              Store Zone
            </h1>
            <p className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
              Border, gift, top up coin & bursa username
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full nz-card-soft text-[12px] font-bold tabular-nums shrink-0"
          style={{ color: 'var(--nz-text)' }}
        >
          <CoinDisplay coins={currentUser.balance ?? currentUser.coins} isOwner={currentUser.is_owner} />
        </div>
      </div>

      {/* Store Segmented Tabs: Border | Gift | Coin | Username */}
      <div className="px-3 pt-2.5 pb-1.5">
        <div className="p-1 rounded-full nz-segmented-track grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('border')}
            className={`h-9 rounded-full text-[12px] font-bold flex items-center justify-center gap-1 transition-all ${
              subTab === 'border' ? 'nz-btn-3d' : ''
            }`}
            style={
              subTab === 'border'
                ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                : { color: 'var(--nz-text-muted)' }
            }
          >
            <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>Border</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('gift')}
            className={`h-9 rounded-full text-[12px] font-bold flex items-center justify-center gap-1 transition-all ${
              subTab === 'gift' ? 'nz-btn-3d' : ''
            }`}
            style={
              subTab === 'gift'
                ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                : { color: 'var(--nz-text-muted)' }
            }
          >
            <Gift className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>Gift</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('coin')}
            className={`h-9 rounded-full text-[12px] font-bold flex items-center justify-center gap-1 transition-all ${
              subTab === 'coin' ? 'nz-btn-3d' : ''
            }`}
            style={
              subTab === 'coin'
                ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                : { color: 'var(--nz-text-muted)' }
            }
          >
            <Coin3DIcon size={15} className="shrink-0" />
            <span>Coin</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('username')}
            className={`h-9 rounded-full text-[12px] font-bold flex items-center justify-center gap-1 transition-all ${
              subTab === 'username' ? 'nz-btn-3d' : ''
            }`}
            style={
              subTab === 'username'
                ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                : { color: 'var(--nz-text-muted)' }
            }
          >
            <AtSign className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>Username</span>
          </button>
        </div>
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
            className="px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 55%, transparent)' }}
          >
            {GIFT_CATEGORIES.map((cat) => {
              const active = giftCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGiftCategory(cat)}
                  className={`h-7.5 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-all nz-press ${
                    active ? 'nz-btn-3d font-bold' : 'hover:bg-white/5'
                  }`}
                  style={
                    active
                      ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                      : { color: 'var(--nz-text-muted)' }
                  }
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="px-3 pt-2.5 pb-4 grid grid-cols-2 gap-3">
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
                  className={`relative rounded-[24px] p-3.5 nz-surface-card flex flex-col items-center text-center gap-2 overflow-hidden ${
                    currentUser.is_owner ? 'cursor-pointer nz-press' : ''
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 24%, ${gift.glow_color} 0%, var(--nz-card) 74%)`,
                    borderColor: 'color-mix(in srgb, var(--nz-border) 82%, var(--nz-accent) 18%)',
                  }}
                >
                  {bagQty > 0 && (
                    <span className="absolute top-2.5 right-2.5 text-[10px] font-bold px-2 py-0.5 rounded-[8px] border border-[#30D158]/40 bg-[#30D158]/20 text-[#30D158] tabular-nums shadow-xs">
                      Tas x{bagQty}
                    </span>
                  )}

                  <span
                    className="self-start text-[10px] font-bold uppercase tracking-wide"
                    style={{ color: gift.secondary_color }}
                  >
                    {gift.tag || gift.category}
                  </span>

                  <div className="my-1 relative flex flex-col items-center">
                    <GiftVisual giftId={gift.id} size={76} animate />
                    <span
                      aria-hidden="true"
                      className="w-12 h-2.5 rounded-full -mt-1 blur-[2px] opacity-45"
                      style={{ background: '#000' }}
                    />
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
                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#FACC15] tabular-nums">
                      <Coin3DIcon size={16} />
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
                      className="h-9 rounded-full nz-btn-3d-soft text-[11.5px] font-bold disabled:opacity-45"
                      style={{ color: 'var(--nz-text)' }}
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
                      className="h-9 rounded-full nz-btn-3d text-[11.5px] font-bold inline-flex items-center justify-center gap-1"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      <Send className="w-3 h-3" strokeWidth={2.3} />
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
                  className="h-8.5 px-4 rounded-full nz-btn-3d-soft text-[11px] font-semibold inline-flex items-center gap-1.5"
                  style={{
                    borderColor: giftArchiveOpen ? 'var(--nz-accent)' : undefined,
                    color: giftArchiveOpen ? 'var(--nz-text)' : 'var(--nz-text-muted)',
                  }}
                >
                  <Archive className="w-3 h-3" strokeWidth={1.8} />
                  <span>arsip ({archivedGifts.length})</span>
                </button>
              </div>

              {giftArchiveOpen && (
                <div
                  className="rounded-[24px] nz-surface-card p-3.5 flex flex-col gap-2"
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
                          className="p-2.5 rounded-[18px] nz-card-soft flex items-center justify-between gap-2"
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
                              className="h-8 px-3 rounded-full nz-btn-3d text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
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
                                className="h-8 px-3 rounded-full bg-[#FF453A] text-white text-[11px] font-bold disabled:opacity-50"
                              >
                                Yakin?
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusyArch}
                                onClick={() => setConfirmGiftWipeId(g.id)}
                                className="w-8 h-8 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/10 text-[#FF453A] flex items-center justify-center disabled:opacity-50"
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
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectedOwnerGift(null)}
        >
          <div
            className="w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] nz-surface-card p-5 flex flex-col items-center text-center gap-3.5 nz-sheet-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--nz-text-muted)' }}>
                Kelola Gift · Owner
              </span>
              <button
                type="button"
                onClick={() => setInspectedOwnerGift(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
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
                className="h-10.5 rounded-full nz-btn-3d-soft text-[12.5px] font-bold"
                style={{ color: 'var(--nz-text)' }}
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
                className="h-10.5 rounded-full nz-btn-3d text-[12.5px] font-bold flex items-center justify-center gap-1"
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
              className="w-full h-11 rounded-full border border-[#FF453A]/45 bg-[#FF453A]/12 text-[#FF453A] text-[13px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>{giftArchiveBusyId === inspectedOwnerGift.id ? 'Menghapus...' : 'Hapus Permanen'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: COIN TOP-UP LIST */}
      {subTab === 'coin' && (
        <div className="p-3.5 flex flex-col gap-3.5">
          <div
            className="p-4 rounded-[24px] nz-surface-card flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="font-display text-[14.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Daftar Harga Coin Resmi
              </div>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                Setiap kelipatan 2.000 Coin hanya Rp 1.000 · Proses cepat via Owner
              </p>
            </div>
            <div
              className="w-12 h-12 rounded-[16px] nz-card-soft flex items-center justify-center shrink-0"
              style={{ background: 'rgba(250, 204, 21, 0.16)' }}
            >
              <Coin3DIcon size={32} />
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
                className={`relative rounded-[24px] p-4 nz-surface-card text-left flex flex-col gap-2.5 transition-all nz-press ${
                  pkg.popular ? 'ring-1 ring-[#FACC15]/75' : ''
                }`}
                style={{
                  background: pkg.popular
                    ? 'radial-gradient(circle at 80% 15%, rgba(250, 204, 21, 0.2), var(--nz-card) 72%)'
                    : undefined,
                  borderColor: pkg.popular ? '#FACC15' : undefined,
                }}
              >
                {pkg.popular && (
                  <span className="self-start text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                    Paling Laris
                  </span>
                )}
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-11 h-11 rounded-[14px] nz-card-soft flex items-center justify-center shrink-0"
                    style={{ background: 'rgba(250, 204, 21, 0.16)' }}
                  >
                    <Coin3DIcon size={30} />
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
                  className="w-full h-9 rounded-full nz-btn-3d text-[12px] font-bold flex items-center justify-center mt-auto"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  Pilih Paket
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: USERNAME MARKETPLACE (Uang Rupiah P2P — tanpa banner atas yang menghalangi) */}
      {subTab === 'username' && (
        <div className="px-3 pt-1.5 pb-6 flex flex-col gap-3">
          {/* Compact 3-tab Sub-Navigation Only */}
          <div className="p-1 rounded-full nz-segmented-track grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setUsernameSection('market')}
              className={`h-8.5 rounded-full text-[12px] font-bold transition-all ${
                usernameSection === 'market' ? 'nz-btn-3d' : ''
              }`}
              style={
                usernameSection === 'market'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Pasar ({usernameListings.length})
            </button>
            <button
              type="button"
              onClick={() => setUsernameSection('sell')}
              className={`h-8.5 rounded-full text-[12px] font-bold transition-all ${
                usernameSection === 'sell' ? 'nz-btn-3d' : ''
              }`}
              style={
                usernameSection === 'sell'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Jual / Klaim
            </button>
            <button
              type="button"
              onClick={() => setUsernameSection('mine')}
              className={`h-8.5 rounded-full text-[12px] font-bold transition-all ${
                usernameSection === 'mine' ? 'nz-btn-3d' : ''
              }`}
              style={
                usernameSection === 'mine'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Koleksiku ({myUsernames.length})
            </button>
          </div>

          {/* SECTION 1: MARKETPLACE */}
          {usernameSection === 'market' && (
            <div className="flex flex-col gap-2.5">
              <div
                className="flex items-center gap-2 px-3.5 h-10 rounded-full nz-card-soft"
                style={{ color: 'var(--nz-text)' }}
              >
                <Search className="w-4 h-4 shrink-0 opacity-60" />
                <input
                  type="text"
                  value={marketSearch}
                  onChange={(e) => setMarketSearch(e.target.value)}
                  placeholder="Cari @username atau penjual..."
                  className="w-full bg-transparent text-[13px] focus:outline-none"
                  style={{ color: 'var(--nz-text)' }}
                />
                {marketSearch && (
                  <button
                    type="button"
                    onClick={() => setMarketSearch('')}
                    className="p-1 opacity-60 hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {loadingMarket && usernameListings.length === 0 ? (
                <div className="py-10 flex items-center justify-center gap-2 text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar username...</span>
                </div>
              ) : (
                (() => {
                  const q = marketSearch.trim().toLowerCase().replace(/^@+/, '');
                  const filtered = usernameListings.filter((item) => {
                    if (!q) return true;
                    return (
                      item.username.toLowerCase().includes(q) ||
                      String(item.seller?.username || '').toLowerCase().includes(q) ||
                      String(item.seller?.name || '').toLowerCase().includes(q)
                    );
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-6 rounded-[22px] nz-card text-center flex flex-col items-center gap-2">
                        <Tag className="w-7 h-7 opacity-50" style={{ color: 'var(--nz-text-muted)' }} />
                        <div className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                          {q ? 'Username tidak ditemukan' : 'Belum ada username dijual'}
                        </div>
                        <p className="text-[12px] max-w-[280px]" style={{ color: 'var(--nz-text-muted)' }}>
                          {q
                            ? 'Coba kata kunci lain atau pasang sendiri di tab Jual / Klaim.'
                            : 'Jadilah yang pertama memasang username unikmu untuk dijual dengan harga uang (Rp) sesukamu!'}
                        </p>
                        {!q && (
                          <button
                            type="button"
                            onClick={() => setUsernameSection('sell')}
                            className="mt-1 px-4 h-9 rounded-full nz-btn-3d text-[12px] font-bold"
                            style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                          >
                            Jual / Klaim Username
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-2 gap-3">
                      {filtered.map((item) => {
                        const isMine = item.owner_id === currentUser.id;
                        const seller = item.seller || null;
                        const priceIdr = Number(item.price_idr || 0);
                        const isBusyUnlist = savingAssetId === item.id;
                        const glowTint = isMine
                          ? 'rgba(48, 209, 88, 0.22)'
                          : seller?.is_owner
                            ? 'rgba(250, 204, 21, 0.24)'
                            : 'rgba(56, 189, 248, 0.20)';
                        const emblemGradient = isMine
                          ? 'linear-gradient(135deg, rgba(48, 209, 88, 0.28), rgba(16, 185, 129, 0.12))'
                          : seller?.is_owner
                            ? 'linear-gradient(135deg, rgba(250, 204, 21, 0.30), rgba(245, 158, 11, 0.12))'
                            : 'linear-gradient(135deg, rgba(56, 189, 248, 0.26), rgba(99, 102, 241, 0.14))';
                        const emblemAccent = isMine
                          ? '#30D158'
                          : seller?.is_owner
                            ? '#FACC15'
                            : 'var(--nz-accent-text)';

                        return (
                          <div
                            key={item.id}
                            className="relative rounded-[24px] p-3.5 nz-surface-card flex flex-col items-center text-center gap-2 overflow-hidden"
                            style={{
                              background: `radial-gradient(circle at 50% 24%, ${glowTint} 0%, var(--nz-card) 74%)`,
                              borderColor: 'color-mix(in srgb, var(--nz-border) 82%, var(--nz-accent) 18%)',
                            }}
                          >
                            {/* Top Bar: Quiet kicker + optional Owner moderation delete */}
                            <div className="w-full flex items-center justify-between gap-1">
                              <span
                                className="text-[10px] font-bold uppercase tracking-wide truncate"
                                style={{ color: emblemAccent }}
                              >
                                {isMine ? 'Milikmu' : seller?.is_owner ? 'Owner' : 'Username'}
                              </span>
                              {currentUser.is_owner && !isMine && (
                                <button
                                  type="button"
                                  disabled={isBusyUnlist}
                                  onClick={() => void handleUnlistUsername(item)}
                                  className="w-6 h-6 rounded-full bg-[#FF453A]/15 text-[#FF453A] flex items-center justify-center shrink-0 hover:bg-[#FF453A]/25 disabled:opacity-45"
                                  aria-label={`Hapus @${item.username} dari Store`}
                                  title="Hapus dari Store"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            {/* Center Medallion Showcase (same vertical presence as GiftVisual / Border Avatar) */}
                            <div className="my-1 relative flex flex-col items-center">
                              <div
                                className="w-[68px] h-[68px] rounded-[22px] border flex items-center justify-center relative shadow-sm"
                                style={{
                                  background: emblemGradient,
                                  borderColor: 'color-mix(in srgb, var(--nz-border) 65%, white 18%)',
                                }}
                              >
                                <AtSign
                                  className="w-8 h-8"
                                  style={{ color: emblemAccent }}
                                  strokeWidth={2.4}
                                />
                                {seller && (
                                  <div
                                    className="absolute -bottom-1.5 -right-1.5 rounded-full p-0.5 shadow-sm"
                                    style={{ background: 'var(--nz-card)' }}
                                  >
                                    <Avatar player={seller} size={28} />
                                  </div>
                                )}
                              </div>
                              <span
                                aria-hidden="true"
                                className="w-12 h-2.5 rounded-full -mt-1 blur-[2px] opacity-45"
                                style={{ background: '#000' }}
                              />
                            </div>

                            {/* Handle + Seller line */}
                            <div className="w-full min-w-0">
                              <div
                                className="font-display text-[13.5px] font-extrabold tracking-tight truncate"
                                style={{ color: 'var(--nz-text)' }}
                              >
                                @{item.username}
                              </div>
                              <p
                                className="text-[11px] leading-snug truncate mt-0.5 flex items-center justify-center gap-1"
                                style={{ color: 'var(--nz-text-muted)' }}
                              >
                                <span className="truncate">
                                  {isMine ? 'Punya kamu' : `@${seller?.username || 'member'}`}
                                </span>
                                {seller?.is_owner && <OwnerBadge compact />}
                              </p>
                            </div>

                            {/* Price in Rupiah */}
                            <div className="inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[#30D158] tabular-nums">
                              <Banknote className="w-3.5 h-3.5 shrink-0" />
                              <span>Rp {formatNumber(priceIdr)}</span>
                            </div>

                            {/* Bottom 2-button grid matching Gift cards */}
                            <div className="w-full grid grid-cols-2 gap-1.5 pt-1 mt-auto">
                              {isMine ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusyUnlist}
                                    onClick={() => {
                                      setEditingAsset(item);
                                      setEditAssetPrice(String(priceIdr || usernameMinPrice));
                                    }}
                                    className="h-9 rounded-full nz-btn-3d-soft text-[11.5px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-45"
                                    style={{ color: 'var(--nz-text)' }}
                                  >
                                    <Edit3 className="w-3 h-3 shrink-0" />
                                    <span>Harga</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusyUnlist}
                                    onClick={() => void handleUnlistUsername(item)}
                                    className="h-9 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/12 text-[#FF453A] text-[11.5px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap nz-press disabled:opacity-45"
                                    title="Gajadi jual — hapus dari Store"
                                  >
                                    {isBusyUnlist ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3 h-3 shrink-0" />
                                    )}
                                    <span>Hapus</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (currentUser.is_guest) {
                                        onRequireTelegram?.();
                                        return;
                                      }
                                      setBuyTargetUsername(item);
                                    }}
                                    className="h-9 rounded-full nz-btn-3d text-[11.5px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                                    style={{
                                      background: 'var(--nz-btn-bg)',
                                      color: 'var(--nz-btn-text)',
                                    }}
                                  >
                                    <Banknote className="w-3 h-3 shrink-0" />
                                    <span>Beli</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (currentUser.is_guest) {
                                        onRequireTelegram?.();
                                        return;
                                      }
                                      if (seller && onOpenChatWithPeer) {
                                        onOpenChatWithPeer(
                                          seller,
                                          `Halo @${seller.username}, saya mau beli username @${item.username} seharga Rp ${formatNumber(priceIdr)}.`
                                        );
                                      } else if (seller?.is_owner && onOpenChatWithOwner) {
                                        onOpenChatWithOwner(
                                          `Halo Owner, saya mau beli username @${item.username} seharga Rp ${formatNumber(priceIdr)}.`
                                        );
                                      }
                                    }}
                                    className="h-9 rounded-full nz-btn-3d-soft text-[11.5px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                                    style={{ color: 'var(--nz-text)' }}
                                    title="Chat Penjual"
                                  >
                                    <MessageCircle className="w-3 h-3 shrink-0" />
                                    <span>Chat</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>
          )}

          {/* SECTION 2: JUAL / KLAIM USERNAME */}
          {usernameSection === 'sell' && (
            <div className="p-4 rounded-[22px] nz-card flex flex-col gap-3.5">
              <div>
                <h2 className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Jual Username (Harga Uang Rp)
                </h2>
                <p className="text-[11.5px] mt-0.5 leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
                  Pilih username milikmu atau buat username baru untuk dijual dengan harga Rupiah bebas. Pembeli membayar langsung ke akunmu lewat chat.
                </p>
              </div>

              {/* Quick select from owned handles */}
              {myUsernames.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Pilih dari koleksimu:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {myUsernames.map((owned) => (
                      <button
                        key={owned.id}
                        type="button"
                        onClick={() => {
                          setSellUsernameInput(owned.username);
                          if (Number(owned.price_idr || 0) >= usernameMinPrice) {
                            setSellPriceInput(String(owned.price_idr));
                          }
                        }}
                        className="px-3 py-1.5 rounded-full text-[11.5px] font-bold nz-btn-3d-soft"
                        style={{
                          color:
                            sellUsernameInput.trim().replace(/^@+/, '').toLowerCase() ===
                            owned.username.toLowerCase()
                              ? 'var(--nz-accent-text)'
                              : 'var(--nz-text)',
                        }}
                      >
                        @{owned.username}
                        {owned.is_primary_active ? ' (Aktif)' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                  Username yang ingin dijual (tanpa spasi)
                </label>
                <div
                  className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
                  style={{
                    background: 'var(--nz-input-bg)',
                    border: '1px solid var(--nz-border)',
                  }}
                >
                  <AtSign className="w-4 h-4 opacity-60 shrink-0" />
                  <input
                    type="text"
                    value={sellUsernameInput}
                    onChange={(e) => setSellUsernameInput(e.target.value)}
                    placeholder="misal: sultan_jkt atau king_nongkrong"
                    className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none"
                    style={{ color: 'var(--nz-text)' }}
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </div>
                {sellCheckState && (
                  <div
                    className="text-[11.5px] font-medium px-1 flex items-center gap-1.5"
                    style={{
                      color: sellCheckState.checking
                        ? 'var(--nz-text-muted)'
                        : sellCheckState.available
                          ? '#30D158'
                          : '#FF453A',
                    }}
                  >
                    {sellCheckState.checking && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{sellCheckState.reason}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                  Harga Jual (Uang · min Rp {formatNumber(usernameMinPrice)})
                </label>
                <div
                  className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
                  style={{
                    background: 'var(--nz-input-bg)',
                    border: '1px solid var(--nz-border)',
                  }}
                >
                  <Banknote className="w-4 h-4 text-[#30D158] shrink-0" />
                  <span className="text-[13px] font-bold text-[#30D158] shrink-0">Rp</span>
                  <input
                    type="number"
                    min={usernameMinPrice}
                    max={usernameMaxPrice}
                    step={500}
                    value={sellPriceInput}
                    onChange={(e) => setSellPriceInput(e.target.value)}
                    className="w-full bg-transparent text-[14px] font-bold tabular-nums focus:outline-none"
                    style={{ color: 'var(--nz-text)' }}
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={submittingSell}
                onClick={async () => {
                  if (currentUser.is_guest) {
                    onRequireTelegram?.();
                    return;
                  }
                  const cleanU = sellUsernameInput.trim().replace(/^@+/, '').toLowerCase();
                  const price = Math.floor(Number(sellPriceInput));
                  if (!cleanU || !/^[a-z0-9_]{3,30}$/.test(cleanU)) {
                    showToast('Username minimal 3 karakter (huruf kecil, angka, _)', 'err');
                    return;
                  }
                  if (!Number.isFinite(price) || price < usernameMinPrice || price > usernameMaxPrice) {
                    showToast(
                      `Harga harus antara Rp ${formatNumber(usernameMinPrice)} - Rp ${formatNumber(usernameMaxPrice)}`,
                      'err'
                    );
                    return;
                  }
                  setSubmittingSell(true);
                  try {
                    const res = await api.listUsernameForSale({
                      username: cleanU,
                      price_idr: price,
                    });
                    markBackupUsernameAdded(
                      currentUser.id,
                      {
                        username: res.asset?.username || cleanU,
                        is_listed: true,
                        price_idr: price,
                      },
                      { isOwner: currentUser.is_owner, telegramId: currentUser.telegram_id }
                    );
                    if (res.asset?.id) {
                      void syncUsernameMarketToFirestore({
                        id: res.asset.id,
                        username: res.asset.username || cleanU,
                        priceIdr: price,
                        isListed: true,
                      });
                    }
                    setSellUsernameInput('');
                    await loadUsernameMarket();
                    setUsernameSection('mine');
                    showToast(
                      `@${res.asset?.username || cleanU} dipasang seharga Rp ${formatNumber(price)}!`,
                      'ok'
                    );
                  } catch (err: any) {
                    showToast(err?.message || 'Gagal memasang username', 'err');
                  } finally {
                    setSubmittingSell(false);
                  }
                }}
                className="w-full h-11 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                {submittingSell ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memasang ke Store...</span>
                  </>
                ) : (
                  <>
                    <Tag className="w-4 h-4" />
                    <span>Pasang di Store Sekarang</span>
                  </>
                )}
              </button>

              {(() => {
                const cleanSelected = sellUsernameInput.trim().replace(/^@+/, '').toLowerCase();
                const listedMatch = cleanSelected
                  ? myUsernames.find(
                      (u) => u.username.toLowerCase() === cleanSelected && u.is_listed
                    )
                  : undefined;
                if (!listedMatch) return null;
                return (
                  <button
                    type="button"
                    disabled={savingAssetId === listedMatch.id}
                    onClick={async () => {
                      await handleUnlistUsername(listedMatch);
                      setSellUsernameInput('');
                    }}
                    className="w-full h-10.5 rounded-full border border-[#FF453A]/45 bg-[#FF453A]/12 text-[#FF453A] text-[12.5px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
                  >
                    {savingAssetId === listedMatch.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    <span>Hapus @{listedMatch.username} dari Store (Batal Jual)</span>
                  </button>
                );
              })()}
            </div>
          )}

          {/* SECTION 3: KOLEKSI SAYA (Square Cards Matching Gift & Border) */}
          {usernameSection === 'mine' && (
            <div>
              {myUsernames.length === 0 ? (
                <div className="p-6 rounded-[24px] nz-surface-card text-center flex flex-col items-center gap-2">
                  <AtSign className="w-7 h-7 opacity-50" style={{ color: 'var(--nz-text-muted)' }} />
                  <div className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Belum ada koleksi username
                  </div>
                  <p className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Tambahkan banyak username lewat Edit Profil atau klaim di tab Jual / Klaim.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {myUsernames.map((asset) => {
                    const isBusy =
                      savingAssetId === asset.id ||
                      equippingAssetId === asset.id ||
                      transferringAssetId === asset.id;
                    const priceIdr = Number(asset.price_idr || 0);
                    const statusLabel = asset.is_listed
                      ? 'DIJUAL'
                      : asset.is_primary_active
                        ? 'AKTIF'
                        : 'KOLEKSI';
                    const statusColor = asset.is_listed
                      ? '#30D158'
                      : asset.is_primary_active
                        ? 'var(--nz-accent-text)'
                        : 'var(--nz-text-muted)';
                    const cardGlow = asset.is_listed
                      ? 'rgba(48, 209, 88, 0.22)'
                      : asset.is_primary_active
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'rgba(148, 163, 184, 0.14)';

                    return (
                      <div
                        key={asset.id}
                        className="relative rounded-[24px] p-3.5 nz-surface-card flex flex-col items-center text-center gap-2 overflow-hidden"
                        style={{
                          background: `radial-gradient(circle at 50% 24%, ${cardGlow} 0%, var(--nz-card) 74%)`,
                          borderColor: asset.is_primary_active
                            ? 'var(--nz-accent)'
                            : 'color-mix(in srgb, var(--nz-border) 82%, var(--nz-accent) 18%)',
                        }}
                      >
                        <div className="w-full flex items-center justify-between gap-1">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wide truncate"
                            style={{ color: statusColor }}
                          >
                            {statusLabel}
                          </span>
                          {asset.is_primary_active && asset.is_listed && (
                            <span
                              className="text-[9.5px] font-bold uppercase tracking-wide"
                              style={{ color: 'var(--nz-accent-text)' }}
                            >
                              Dipakai
                            </span>
                          )}
                        </div>

                        <div className="my-1 relative flex flex-col items-center">
                          <div
                            className="w-[64px] h-[64px] rounded-[20px] border flex items-center justify-center shadow-sm"
                            style={{
                              background: asset.is_listed
                                ? 'linear-gradient(135deg, rgba(48, 209, 88, 0.26), rgba(16, 185, 129, 0.10))'
                                : 'linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(99, 102, 241, 0.10))',
                              borderColor: 'color-mix(in srgb, var(--nz-border) 65%, white 18%)',
                            }}
                          >
                            <AtSign
                              className="w-7 h-7"
                              style={{ color: asset.is_listed ? '#30D158' : 'var(--nz-accent-text)' }}
                              strokeWidth={2.4}
                            />
                          </div>
                          <span
                            aria-hidden="true"
                            className="w-11 h-2 rounded-full -mt-1 blur-[2px] opacity-40"
                            style={{ background: '#000' }}
                          />
                        </div>

                        <div className="w-full min-w-0">
                          <div
                            className="font-display text-[13.5px] font-extrabold tracking-tight truncate"
                            style={{ color: 'var(--nz-text)' }}
                          >
                            @{asset.username}
                          </div>
                          {asset.is_listed ? (
                            <div className="inline-flex items-center justify-center gap-1 text-[12px] font-extrabold text-[#30D158] tabular-nums mt-0.5">
                              <Banknote className="w-3.5 h-3.5 shrink-0" />
                              <span>Rp {formatNumber(priceIdr)}</span>
                            </div>
                          ) : (
                            <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--nz-text-muted)' }}>
                              {asset.is_primary_active ? 'Sedang dipasang' : 'Belum dijual'}
                            </div>
                          )}
                        </div>

                        <div className="w-full flex flex-col gap-1.5 pt-1 mt-auto">
                          <div className="w-full grid grid-cols-2 gap-1.5">
                            {!asset.is_primary_active ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setEquippingAssetId(asset.id);
                                  try {
                                    const res = await api.equipUsername({ asset_id: asset.id });
                                    onPlayerUpdated({
                                      ...currentUser,
                                      ...res.player,
                                      username: res.username,
                                    });
                                    await loadUsernameMarket();
                                    showToast(`Username aktif diubah ke @${res.username}!`, 'ok');
                                  } catch (err: any) {
                                    showToast(err?.message || 'Gagal memakai username', 'err');
                                  } finally {
                                    setEquippingAssetId(null);
                                  }
                                }}
                                className="h-8.5 rounded-full nz-btn-3d text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                              >
                                <Check className="w-3 h-3 shrink-0" />
                                <span>Pakai</span>
                              </button>
                            ) : (
                              <div
                                className="h-8.5 rounded-full border border-[#30D158]/35 bg-[#30D158]/12 text-[#30D158] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                              >
                                <Check className="w-3 h-3 shrink-0" />
                                <span>Dipakai</span>
                              </div>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingAsset(asset);
                                setEditAssetPrice(
                                  String(priceIdr >= usernameMinPrice ? priceIdr : 50000)
                                );
                              }}
                              className="h-8.5 rounded-full nz-btn-3d-soft text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                              style={{ color: 'var(--nz-text)' }}
                            >
                              <Edit3 className="w-3 h-3 shrink-0" />
                              <span>{asset.is_listed ? 'Harga' : 'Jual'}</span>
                            </button>
                          </div>

                          <div className="w-full grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setTransferTargetAsset(asset);
                                setTransferToUsername('');
                              }}
                              className={`h-8.5 rounded-full nz-btn-3d-soft text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50 ${
                                !asset.is_listed && asset.is_primary_active ? 'col-span-2' : ''
                              }`}
                              style={{ color: 'var(--nz-accent-text)' }}
                            >
                              <ArrowRightLeft className="w-3 h-3 shrink-0" />
                              <span>Kirim</span>
                            </button>

                            {asset.is_listed ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUnlistUsername(asset)}
                                className="h-8.5 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/12 text-[#FF453A] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap nz-press disabled:opacity-50"
                                title="Gajadi jual — hapus dari Store"
                              >
                                {savingAssetId === asset.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3 h-3 shrink-0" />
                                )}
                                <span>Batal Jual</span>
                              </button>
                            ) : (
                              !asset.is_primary_active && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteUnusedUsername(asset)}
                                  className="h-8.5 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/12 text-[#FF453A] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap nz-press disabled:opacity-50"
                                  title="Hapus username dari koleksi"
                                >
                                  {savingAssetId === asset.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                  )}
                                  <span>Hapus</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Buy Username Confirm Modal (Direct Seller P2P Rupiah Payment via Chat) */}
      {buyTargetUsername && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBuyTargetUsername(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] nz-surface-card rounded-t-[28px] sm:rounded-[28px] p-5 flex flex-col gap-3.5 nz-sheet-enter"
          >
            <div
              className="flex items-center justify-between pb-3 border-b"
              style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
            >
              <div className="flex items-center gap-2">
                <Banknote className="w-4.5 h-4.5 text-[#30D158]" strokeWidth={2.2} />
                <span className="font-display text-[15.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Beli Username (Uang Rp)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBuyTargetUsername(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-[20px] nz-card-soft flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Username Koleksi
                </div>
                <div
                  className="font-display text-[20px] font-extrabold truncate"
                  style={{ color: 'var(--nz-accent-text)' }}
                >
                  @{buyTargetUsername.username}
                </div>
              </div>
              <div className="shrink-0 px-3 py-1.5 rounded-[12px] bg-[#30D158]/15 border border-[#30D158]/30 text-[#30D158] font-display text-[15px] font-extrabold tabular-nums">
                Rp {formatNumber(buyTargetUsername.price_idr || 0)}
              </div>
            </div>

            <div
              className="p-3 rounded-[16px] flex items-center justify-between gap-2.5"
              style={{ background: 'var(--nz-input-bg)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  player={
                    buyTargetUsername.seller || {
                      name: 'Penjual',
                      username: 'user',
                      avatar_url: null,
                      is_owner: false,
                      border_id: null,
                    }
                  }
                  size={36}
                />
                <div className="min-w-0">
                  <div className="text-[10.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Penjual &amp; Penerima Pembayaran Langsung:
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[13px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                      {buyTargetUsername.seller?.name || 'Member'} (@
                      {buyTargetUsername.seller?.username || '-'})
                    </span>
                    {buyTargetUsername.seller?.is_owner && <OwnerBadge compact />}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
              Pembayaran sebesar{' '}
              <strong className="text-[#30D158]">
                Rp {formatNumber(buyTargetUsername.price_idr || 0)}
              </strong>{' '}
              dilakukan langsung ke{' '}
              <strong style={{ color: 'var(--nz-text)' }}>
                @{buyTargetUsername.seller?.username || 'penjual'}
              </strong>{' '}
              lewat chat (bukan Coin dan tanpa lewat Owner Faiz, kecuali penjualnya Owner sendiri). Setelah bayar, penjual akan langsung mengirim username ke akunmu.
            </p>

            <button
              type="button"
              onClick={() => {
                const target = buyTargetUsername;
                const seller = target.seller;
                const msg = `Halo @${seller?.username || 'kak'}, saya mau beli username @${target.username} seharga Rp ${formatNumber(target.price_idr || 0)}. Bisa info pembayarannya?`;
                setBuyTargetUsername(null);
                if (seller && onOpenChatWithPeer) {
                  onOpenChatWithPeer(seller, msg);
                } else if (seller?.is_owner && onOpenChatWithOwner) {
                  onOpenChatWithOwner(msg);
                } else {
                  showToast('Silakan hubungi penjual lewat menu Chat', 'ok');
                }
              }}
              className="w-full h-11 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-2"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat @{buyTargetUsername.seller?.username || 'Penjual'} untuk Bayar</span>
            </button>
          </div>
        </div>
      )}

      {/* Edit Username Price Modal (Rupiah) */}
      {editingAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (!savingAssetId) setEditingAsset(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] nz-surface-card rounded-t-[28px] sm:rounded-[28px] p-5 flex flex-col gap-3.5 nz-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <div className="font-display text-[15.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Atur Harga @{editingAsset.username}
              </div>
              <button
                type="button"
                disabled={Boolean(savingAssetId)}
                onClick={() => setEditingAsset(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
              style={{
                background: 'var(--nz-input-bg)',
                border: '1px solid var(--nz-border)',
              }}
            >
              <Banknote className="w-4 h-4 text-[#30D158] shrink-0" />
              <span className="text-[13px] font-bold text-[#30D158] shrink-0">Rp</span>
              <input
                type="number"
                min={usernameMinPrice}
                max={usernameMaxPrice}
                step={500}
                value={editAssetPrice}
                onChange={(e) => setEditAssetPrice(e.target.value)}
                className="w-full bg-transparent text-[14px] font-bold tabular-nums focus:outline-none"
                style={{ color: 'var(--nz-text)' }}
              />
            </div>

            <button
              type="button"
              disabled={Boolean(savingAssetId)}
              onClick={async () => {
                const price = Math.floor(Number(editAssetPrice));
                if (!Number.isFinite(price) || price < usernameMinPrice || price > usernameMaxPrice) {
                  showToast(
                    `Harga harus antara Rp ${formatNumber(usernameMinPrice)} - Rp ${formatNumber(usernameMaxPrice)}`,
                    'err'
                  );
                  return;
                }
                setSavingAssetId(editingAsset.id);
                try {
                  await api.updateUsernameListing(editingAsset.id, {
                    price_idr: price,
                    is_listed: true,
                  });
                  markBackupUsernameAdded(
                    currentUser.id,
                    {
                      username: editingAsset.username,
                      is_listed: true,
                      price_idr: price,
                    },
                    { isOwner: currentUser.is_owner, telegramId: currentUser.telegram_id }
                  );
                  void syncUsernameMarketToFirestore({
                    id: editingAsset.id,
                    username: editingAsset.username,
                    priceIdr: price,
                    isListed: true,
                  });
                  setEditingAsset(null);
                  await loadUsernameMarket();
                  showToast(`Harga @${editingAsset.username} diatur menjadi Rp ${formatNumber(price)}`, 'ok');
                } catch (err: any) {
                  showToast(err?.message || 'Gagal memperbarui harga', 'err');
                } finally {
                  setSavingAssetId(null);
                }
              }}
              className="w-full h-11 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              {savingAssetId ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Simpan &amp; Tayangkan</span>
            </button>

            {editingAsset.is_listed && (
              <button
                type="button"
                disabled={Boolean(savingAssetId)}
                onClick={() => void handleUnlistUsername(editingAsset)}
                className="w-full h-10.5 rounded-full border border-[#FF453A]/45 bg-[#FF453A]/12 text-[#FF453A] text-[12.5px] font-bold flex items-center justify-center gap-1.5 nz-press disabled:opacity-50"
              >
                {savingAssetId === editingAsset.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Hapus dari Store (Batal Jual)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Seller-to-Buyer P2P Username Transfer Modal */}
      {transferTargetAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (!transferringAssetId) setTransferTargetAsset(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] nz-surface-card rounded-t-[28px] sm:rounded-[28px] p-5 flex flex-col gap-3.5 nz-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4" style={{ color: 'var(--nz-accent)' }} />
                <span className="font-display text-[15.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Kirim @{transferTargetAsset.username} ke Temen
                </span>
              </div>
              <button
                type="button"
                disabled={Boolean(transferringAssetId)}
                onClick={() => setTransferTargetAsset(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
              Masukkan username teman/pembeli penerima. Kepemilikan{' '}
              <strong style={{ color: 'var(--nz-text)' }}>@{transferTargetAsset.username}</strong>{' '}
              akan langsung pindah ke akun penerima dan otomatis terpasang di profilnya.
            </p>

            <div className="flex flex-col gap-1.5">
              <div
                className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
                style={{
                  background: 'var(--nz-input-bg)',
                  border: '1px solid var(--nz-border)',
                }}
              >
                <AtSign className="w-4 h-4 opacity-60 shrink-0" />
                <input
                  type="text"
                  value={transferToUsername}
                  onChange={(e) => setTransferToUsername(e.target.value)}
                  placeholder="username_pembeli"
                  className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none"
                  style={{ color: 'var(--nz-text)' }}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </div>

              {transferToUsername.trim().length >= 1 && (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-0.5">
                  {allPlayers
                    .filter(
                      (p) =>
                        p.id !== currentUser.id &&
                        !p.is_guest &&
                        !p.is_banned &&
                        (p.username.toLowerCase().includes(transferToUsername.trim().replace(/^@+/, '').toLowerCase()) ||
                          p.name.toLowerCase().includes(transferToUsername.trim().toLowerCase()))
                    )
                    .slice(0, 6)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setTransferToUsername(p.username)}
                        className="px-2.5 py-1 rounded-full nz-btn-3d-soft text-[11px] font-semibold flex items-center gap-1"
                        style={{ color: 'var(--nz-text)' }}
                      >
                        <span>@{p.username}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={Boolean(transferringAssetId)}
              onClick={async () => {
                const cleanRecipient = transferToUsername
                  .trim()
                  .replace(/^@+/, '')
                  .replace(/[^a-zA-Z0-9_]/g, '')
                  .toLowerCase();
                if (cleanRecipient.length < 3) {
                  showToast('Masukkan @username penerima yang valid', 'err');
                  return;
                }
                setTransferringAssetId(transferTargetAsset.id);
                try {
                  const res = await api.transferUsername({
                    asset_id: transferTargetAsset.id,
                    to_username: cleanRecipient,
                  });
                  removeBackupUsername(currentUser.id, res.username, {
                    isOwner: currentUser.is_owner,
                    telegramId: currentUser.telegram_id,
                  });
                  if (res.sellerPlayer) {
                    onPlayerUpdated({
                      ...currentUser,
                      ...res.sellerPlayer,
                    });
                  } else if (res.sellerReassignedTo) {
                    onPlayerUpdated({
                      ...currentUser,
                      username: res.sellerReassignedTo,
                    });
                  }
                  setTransferTargetAsset(null);
                  setTransferToUsername('');
                  await loadUsernameMarket();
                  showToast(
                    `@${res.username} berhasil dikirim & langsung terpasang di profil @${res.toPlayer?.username || cleanRecipient}!`,
                    'ok'
                  );
                } catch (err: any) {
                  showToast(err?.message || 'Gagal mengirim username', 'err');
                } finally {
                  setTransferringAssetId(null);
                }
              }}
              className="w-full h-11 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              {transferringAssetId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengirim Username...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim Username Sekarang</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Buy Gift Modal: Akun Sendiri vs Akun Temen */}
      {buyTargetGift && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (!buyingGiftId) setBuyTargetGift(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] nz-surface-card rounded-t-[28px] sm:rounded-[28px] p-5 flex flex-col gap-3.5 nz-sheet-enter"
          >
            <div
              className="flex items-center justify-between pb-3 border-b"
              style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
            >
              <div className="flex items-center gap-2">
                <Gift className="w-4.5 h-4.5" style={{ color: 'var(--nz-accent)' }} strokeWidth={2.2} />
                <span className="font-display text-[15.5px] font-bold tracking-tight" style={{ color: 'var(--nz-text)' }}>
                  Beli Gift
                </span>
              </div>
              <button
                type="button"
                disabled={Boolean(buyingGiftId)}
                onClick={() => setBuyTargetGift(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-3.5 rounded-[20px] nz-card-soft flex items-center gap-3"
              style={{
                background: `radial-gradient(circle at 20% 50%, ${buyTargetGift.glow_color}, var(--nz-card) 75%)`,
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
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--nz-text-muted)' }}>
                Pilih Tujuan Pembelian
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBuyMode('self');
                    setBuyModalError(null);
                  }}
                  className="p-3 rounded-[18px] border text-left flex flex-col gap-1 transition-all nz-press"
                  style={
                    buyMode === 'self'
                      ? {
                          background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))',
                          borderColor: 'var(--nz-accent)',
                          color: 'var(--nz-text)',
                        }
                      : {
                          background: 'var(--nz-card)',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)',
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
                  className="p-3 rounded-[18px] border text-left flex flex-col gap-1 transition-all nz-press"
                  style={
                    buyMode === 'friend'
                      ? {
                          background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))',
                          borderColor: 'var(--nz-accent)',
                          color: 'var(--nz-text)',
                        }
                      : {
                          background: 'var(--nz-card)',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)',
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
                  className="w-full h-10.5 px-4 rounded-full nz-card-soft text-[13px] focus:outline-none"
                  style={{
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
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full nz-card-soft shrink-0 hover:opacity-90 nz-press"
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
                      className="w-10 h-10 rounded-full nz-btn-3d-soft flex items-center justify-center shrink-0"
                      style={{
                        background: friendNoteEmojiOpen ? 'var(--nz-btn-bg)' : undefined,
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
                      className="flex-1 h-10.5 px-4 rounded-full nz-card-soft text-[12.5px] focus:outline-none"
                      style={{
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedCoinPkg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] nz-surface-card rounded-t-[28px] sm:rounded-[28px] p-5 flex flex-col gap-3.5 nz-sheet-enter"
          >
            <div
              className="flex items-center justify-between pb-3 border-b"
              style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
            >
              <div className="flex items-center gap-2">
                <Coins className="w-4.5 h-4.5 text-[#FACC15]" strokeWidth={2.2} />
                <span className="font-display text-[15.5px] font-bold tracking-tight" style={{ color: 'var(--nz-text)' }}>
                  Beli Coin Nongkrong Zone
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCoinPkg(null)}
                className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-4 rounded-[20px] nz-card-soft flex items-center justify-between"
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
                  className="w-full h-11 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-2"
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
                className="w-full h-11 rounded-full nz-btn-3d-soft text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
                style={{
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
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full nz-glass-bar border text-[12.5px] font-semibold shadow-lg"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <span style={{ color: toast.type === 'err' ? '#FF453A' : 'var(--nz-text)' }}>
            <AppleEmojiText text={toast.text} />
          </span>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  Award,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Edit3,
  Eye,
  Gift,
  Layers,
  Megaphone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  Sticker,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { BorderItem, Giveaway, OwnerBroadcast, OwnerPanelStats, Player, StickerItem } from '../types';
import { GIFT_BY_ID, GIFT_CATALOG } from '../data/storeCatalog';
import { api } from '../services/api';
import { resolveBorderVisual } from '../utils/borderStyles';
import { formatNumber, sanitizeMediaUrl } from '../utils/format';
import {
  formatCountdown,
  formatWibDateTimeLabel,
  getWibParts,
  parseWibDateTimeToIso,
} from '../utils/wib';
import { Avatar } from './Avatar';
import { GiftVisual } from './GiftVisual';
import { CoinDisplay, OwnerBadge } from './PlayerBadges';
import { RichCaption } from './RichCaption';
import { StickerCreatorModal, invalidateStickerCollectionsCache } from './StickerPicker';

interface OwnerPanelModalProps {
  broadcasts: OwnerBroadcast[];
  giveaways: Giveaway[];
  stats?: OwnerPanelStats | null;
  onClose: () => void;
  onStateChanged: () => Promise<void> | void;
  onViewProfile?: (username: string) => void;
  onTransferToUser?: (player: Player) => void;
}

export const OwnerPanelModal: React.FC<OwnerPanelModalProps> = ({
  broadcasts,
  giveaways,
  stats,
  onClose,
  onStateChanged,
  onViewProfile,
  onTransferToUser,
}) => {
  const [tab, setTab] = useState<'broadcast' | 'giveaway' | 'border_giveaway' | 'gift_giveaway' | 'catalog' | 'sticker' | 'users'>('broadcast');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Owner built-in sticker state
  const [ownerStickers, setOwnerStickers] = useState<StickerItem[]>([]);
  const [stickersLoading, setStickersLoading] = useState(false);
  const [stickerBusyId, setStickerBusyId] = useState<string | null>(null);
  const [stickerError, setStickerError] = useState<string | null>(null);
  const [stickerCreatorOpen, setStickerCreatorOpen] = useState(false);
  const [stickerCreatorInitCat, setStickerCreatorInitCat] = useState<string>('');
  const [selectedStickerCategory, setSelectedStickerCategory] = useState<string>('__all__');
  const [newStickerCategoryName, setNewStickerCategoryName] = useState('');
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameCategoryValue, setRenameCategoryValue] = useState('');

  // Owner users coin list state
  const [usersList, setUsersList] = useState<Player[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userSort, setUserSort] = useState<'highest' | 'lowest' | 'newest'>('highest');
  const [usersLoadedOnce, setUsersLoadedOnce] = useState(false);

  // Owner catalog archive & permanent delete state
  const [catalogBorders, setCatalogBorders] = useState<Array<BorderItem & { status: 'active' | 'archived' | 'deleted' }>>([]);
  const [catalogGifts, setCatalogGifts] = useState<Array<import('../types').GiftItem & { status: 'active' | 'archived' | 'deleted' }>>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogBusyKey, setCatalogBusyKey] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogScope, setCatalogScope] = useState<'active' | 'archive'>('active');
  const [catalogKindFilter, setCatalogKindFilter] = useState<'all' | 'border' | 'gift'>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [confirmPermDeleteKey, setConfirmPermDeleteKey] = useState<string | null>(null);

  // Broadcast form state
  const initialWib = useMemo(() => getWibParts(Date.now()), []);
  const [editingBroadcastId, setEditingBroadcastId] = useState<string | null>(null);
  const [bcTitle, setBcTitle] = useState('Pengumuman Owner');
  const [bcMessage, setBcMessage] = useState('');
  const [bcScheduleMode, setBcScheduleMode] = useState<'now' | 'wib'>('now');
  const [bcDate, setBcDate] = useState(initialWib.dateStr);
  const [bcTime, setBcTime] = useState(initialWib.timeStr);
  const [bcActive, setBcActive] = useState(true);
  const [bcSaving, setBcSaving] = useState(false);
  const [bcBusyId, setBcBusyId] = useState<string | null>(null);
  const [bcError, setBcError] = useState<string | null>(null);

  // Giveaway (Coin & Border) form state
  const [amountPerUser, setAmountPerUser] = useState('100');
  const [maxWinners, setMaxWinners] = useState('10');
  const [gwDate, setGwDate] = useState(initialWib.dateStr);
  const [gwTime, setGwTime] = useState(() => getWibParts(Date.now() + 5 * 60_000).timeStr);
  const [gwSaving, setGwSaving] = useState(false);
  const [gwBusyId, setGwBusyId] = useState<string | null>(null);
  const [gwError, setGwError] = useState<string | null>(null);
  const [expandedClaims, setExpandedClaims] = useState<Record<string, boolean>>({});

  // Border giveaway state
  const [availableBorders, setAvailableBorders] = useState<BorderItem[]>([]);
  const [bordersLoading, setBordersLoading] = useState(false);
  const [borderSearch, setBorderSearch] = useState('');
  const [selectedBorderId, setSelectedBorderId] = useState<string>('');
  const [bgwMaxWinners, setBgwMaxWinners] = useState('10');
  const [bgwDate, setBgwDate] = useState(initialWib.dateStr);
  const [bgwTime, setBgwTime] = useState(() => getWibParts(Date.now()).timeStr);
  const [bgwSaving, setBgwSaving] = useState(false);
  const [bgwError, setBgwError] = useState<string | null>(null);

  // Gift giveaway state
  const [giftSearch, setGiftSearch] = useState('');
  const [selectedGiftId, setSelectedGiftId] = useState<string>(GIFT_CATALOG[0]?.id || 'love');
  const [ggwMaxWinners, setGgwMaxWinners] = useState('10');
  const [ggwDate, setGgwDate] = useState(initialWib.dateStr);
  const [ggwTime, setGgwTime] = useState(() => getWibParts(Date.now()).timeStr);
  const [ggwSaving, setGgwSaving] = useState(false);
  const [ggwError, setGgwError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadUsersCoins = async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await api.getOwnerUsersCoins();
      setUsersList(res.users || []);
      setUsersLoadedOnce(true);
    } catch (err: any) {
      setUsersError(err?.message || 'Gagal memuat daftar coin pengguna');
    } finally {
      setUsersLoading(false);
    }
  };

  const loadCatalogData = async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await api.getOwnerCatalog();
      setCatalogBorders([
        ...(res.activeBorders || []).map((b) => ({ ...b, status: 'active' as const })),
        ...(res.archivedBorders || []).map((b) => ({ ...b, status: 'archived' as const })),
      ]);
      const nextGifts = [
        ...(res.activeGifts || []).map((g) => ({ ...g, status: 'active' as const })),
        ...(res.archivedGifts || []).map((g) => ({ ...g, status: 'archived' as const })),
      ];
      setCatalogGifts(nextGifts);
      const activeIds = (res.activeGifts || []).map((g) => g.id);
      if (activeIds.length > 0 && !activeIds.includes(selectedGiftId)) {
        setSelectedGiftId(activeIds[0]);
      }
    } catch (err: any) {
      setCatalogError(err?.message || 'Gagal memuat katalog border & gift');
    } finally {
      setCatalogLoading(false);
    }
  };

  const loadSelectableBorders = async (force = false) => {
    if (!force && (availableBorders.length > 0 || bordersLoading)) return;
    setBordersLoading(true);
    try {
      const res = await api.getBorders();
      const shareable = (res.borders || []).filter((b) => !b.is_owner_only);
      setAvailableBorders(shareable);
      if (shareable.length > 0 && !shareable.some((b) => b.id === selectedBorderId)) {
        setSelectedBorderId(shareable[0].id);
      }
    } catch {
      // ignore load error
    } finally {
      setBordersLoading(false);
    }
  };

  const loadOwnerStickers = async () => {
    setStickersLoading(true);
    setStickerError(null);
    try {
      const res = await api.getStickers();
      setOwnerStickers(res.globalStickers || []);
    } catch (err: any) {
      setStickerError(err?.message || 'Gagal memuat daftar stiker');
    } finally {
      setStickersLoading(false);
    }
  };

  const ownerStickerCategories = useMemo(() => {
    const cats: string[] = [];
    for (const s of ownerStickers) {
      const c = (s.category || 'Stiker Bawaan').trim() || 'Stiker Bawaan';
      if (!cats.includes(c)) cats.push(c);
    }
    return cats;
  }, [ownerStickers]);

  const handleRenameStickerCategory = async (oldCat: string) => {
    const trimmed = renameCategoryValue.trim().slice(0, 36);
    if (!trimmed || trimmed === oldCat) {
      setRenamingCategory(null);
      return;
    }
    setStickerBusyId(`rename:${oldCat}`);
    setStickerError(null);
    try {
      await api.ownerRenameStickerCategory(oldCat, trimmed);
      invalidateStickerCollectionsCache();
      setOwnerStickers((prev) =>
        prev.map((s) =>
          (s.category || 'Stiker Bawaan').toLowerCase() === oldCat.toLowerCase()
            ? { ...s, category: trimmed }
            : s
        )
      );
      if (selectedStickerCategory === oldCat) {
        setSelectedStickerCategory(trimmed);
      }
      setRenamingCategory(null);
    } catch (err: any) {
      setStickerError(err?.message || 'Gagal mengubah nama kategori');
    } finally {
      setStickerBusyId(null);
    }
  };

  const handleDeleteOwnerSticker = async (stickerId: string) => {
    setStickerBusyId(stickerId);
    setStickerError(null);
    try {
      await api.ownerDeleteSticker(stickerId);
      invalidateStickerCollectionsCache();
      setOwnerStickers((prev) => prev.filter((s) => s.id !== stickerId));
    } catch (err: any) {
      setStickerError(err?.message || 'Gagal menghapus stiker');
    } finally {
      setStickerBusyId(null);
    }
  };

  useEffect(() => {
    if (tab === 'users') {
      loadUsersCoins();
    } else if (tab === 'border_giveaway') {
      loadSelectableBorders(true);
    } else if (tab === 'gift_giveaway' || tab === 'catalog') {
      loadCatalogData();
    } else if (tab === 'sticker') {
      loadOwnerStickers();
    }
  }, [tab, stats?.totalCoinsCirculating, stats?.totalUsers]);

  const filteredAndSortedUsers = useMemo(() => {
    const q = userSearch.trim().replace(/^@/, '').toLowerCase();
    const list = usersList.filter((u) => {
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.username || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const aOwner = a.is_owner || a.role === 'owner' || a.telegram_id === 6189849073 ? 1 : 0;
      const bOwner = b.is_owner || b.role === 'owner' || b.telegram_id === 6189849073 ? 1 : 0;
      if (aOwner !== bOwner) return bOwner - aOwner;
      if (userSort === 'lowest') {
        return Number(a.coins || 0) - Number(b.coins || 0);
      }
      if (userSort === 'newest') {
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }
      return Number(b.coins || 0) - Number(a.coins || 0);
    });
  }, [usersList, userSearch, userSort]);

  const wibNow = useMemo(() => getWibParts(nowMs), [nowMs]);

  const scheduledGiveawayIso = useMemo(
    () => parseWibDateTimeToIso(gwDate, gwTime),
    [gwDate, gwTime]
  );

  const scheduledBorderGiveawayIso = useMemo(
    () => parseWibDateTimeToIso(bgwDate, bgwTime),
    [bgwDate, bgwTime]
  );

  const scheduledGiftGiveawayIso = useMemo(
    () => parseWibDateTimeToIso(ggwDate, ggwTime),
    [ggwDate, ggwTime]
  );

  const filteredBorders = useMemo(() => {
    const q = borderSearch.trim().toLowerCase();
    if (!q) return availableBorders;
    return availableBorders.filter(
      (b) =>
        String(b.name || '').toLowerCase().includes(q) ||
        String(b.category || '').toLowerCase().includes(q)
    );
  }, [availableBorders, borderSearch]);

  const activeGiftPool = useMemo(() => {
    if (catalogGifts.length === 0) return GIFT_CATALOG;
    const hiddenSet = new Set(
      catalogGifts.filter((g) => g.status !== 'active').map((g) => g.id)
    );
    return GIFT_CATALOG.filter((g) => !hiddenSet.has(g.id));
  }, [catalogGifts]);

  const filteredGifts = useMemo(() => {
    const q = giftSearch.trim().toLowerCase();
    if (!q) return activeGiftPool;
    return activeGiftPool.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        String(g.tag || '').toLowerCase().includes(q)
    );
  }, [activeGiftPool, giftSearch]);

  const handleArchiveCatalog = async (kind: 'border' | 'gift', id: string) => {
    const key = `${kind}:${id}`;
    setCatalogBusyKey(key);
    setCatalogError(null);
    setConfirmPermDeleteKey(null);
    try {
      await api.archiveCatalogItem(kind, id);
      await loadCatalogData();
      await loadSelectableBorders(true);
      await onStateChanged();
    } catch (err: any) {
      setCatalogError(err?.message || 'Gagal mengarsipkan item');
    } finally {
      setCatalogBusyKey(null);
    }
  };

  const handleRestoreCatalog = async (kind: 'border' | 'gift', id: string) => {
    const key = `${kind}:${id}`;
    setCatalogBusyKey(key);
    setCatalogError(null);
    setConfirmPermDeleteKey(null);
    try {
      await api.restoreCatalogItem(kind, id);
      await loadCatalogData();
      await loadSelectableBorders(true);
      await onStateChanged();
    } catch (err: any) {
      setCatalogError(err?.message || 'Gagal memunculkan item lagi');
    } finally {
      setCatalogBusyKey(null);
    }
  };

  const handlePermanentDeleteCatalog = async (kind: 'border' | 'gift', id: string) => {
    const key = `${kind}:${id}`;
    setCatalogBusyKey(key);
    setCatalogError(null);
    setConfirmPermDeleteKey(null);
    try {
      await api.permanentDeleteCatalogItem(kind, id);
      await loadCatalogData();
      await loadSelectableBorders(true);
      await onStateChanged();
    } catch (err: any) {
      setCatalogError(err?.message || 'Gagal menghapus permanen item');
    } finally {
      setCatalogBusyKey(null);
    }
  };

  const isActiveGiveaway = (g: Giveaway) =>
    g.status !== 'cancelled' &&
    g.status !== 'ended' &&
    Math.max(0, Number(g.max_winners || 0) - Number(g.claimed_count || 0)) > 0;

  const coinGiveaways = useMemo(
    () => giveaways.filter((g) => isActiveGiveaway(g) && g.reward_type !== 'border' && g.reward_type !== 'gift'),
    [giveaways]
  );

  const borderGiveaways = useMemo(
    () => giveaways.filter((g) => isActiveGiveaway(g) && g.reward_type === 'border'),
    [giveaways]
  );

  const giftGiveaways = useMemo(
    () => giveaways.filter((g) => isActiveGiveaway(g) && g.reward_type === 'gift'),
    [giveaways]
  );

  const resetBroadcastForm = () => {
    const p = getWibParts(Date.now());
    setEditingBroadcastId(null);
    setBcTitle('Pengumuman Owner');
    setBcMessage('');
    setBcScheduleMode('now');
    setBcDate(p.dateStr);
    setBcTime(p.timeStr);
    setBcActive(true);
    setBcError(null);
  };

  const startEditBroadcast = (b: OwnerBroadcast) => {
    const p = getWibParts(b.scheduled_at);
    setEditingBroadcastId(b.id);
    setBcTitle(b.title || 'Pengumuman Owner');
    setBcMessage(b.message || '');
    setBcScheduleMode('wib');
    setBcDate(p.dateStr);
    setBcTime(p.timeStr);
    setBcActive(Boolean(b.is_active));
    setBcError(null);
  };

  const handleSaveBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMsg = bcMessage.trim();
    const cleanedTitle = bcTitle.trim() || 'Pengumuman Owner';
    if (!cleanedMsg) {
      setBcError('Isi pesan broadcast terlebih dahulu');
      return;
    }

    let scheduledAtIso = new Date().toISOString();
    if (bcScheduleMode === 'wib') {
      const parsed = parseWibDateTimeToIso(bcDate, bcTime);
      if (!parsed) {
        setBcError('Format tanggal/jam WIB tidak valid');
        return;
      }
      scheduledAtIso = parsed;
    }

    setBcSaving(true);
    setBcError(null);
    try {
      if (editingBroadcastId) {
        await api.updateOwnerBroadcast(editingBroadcastId, {
          title: cleanedTitle,
          message: cleanedMsg,
          scheduled_at: scheduledAtIso,
          is_active: bcActive,
        });
      } else {
        await api.createOwnerBroadcast({
          title: cleanedTitle,
          message: cleanedMsg,
          scheduled_at: scheduledAtIso,
          is_active: bcActive,
        });
      }
      resetBroadcastForm();
      await onStateChanged();
    } catch (err: any) {
      setBcError(err?.message || 'Gagal menyimpan broadcast');
    } finally {
      setBcSaving(false);
    }
  };

  const handleToggleBroadcastActive = async (b: OwnerBroadcast) => {
    setBcBusyId(b.id);
    setBcError(null);
    try {
      await api.updateOwnerBroadcast(b.id, { is_active: !b.is_active });
      await onStateChanged();
    } catch (err: any) {
      setBcError(err?.message || 'Gagal mengubah status broadcast');
    } finally {
      setBcBusyId(null);
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    setBcBusyId(id);
    setBcError(null);
    try {
      await api.deleteOwnerBroadcast(id);
      if (editingBroadcastId === id) {
        resetBroadcastForm();
      }
      await onStateChanged();
    } catch (err: any) {
      setBcError(err?.message || 'Gagal menghapus broadcast');
    } finally {
      setBcBusyId(null);
    }
  };

  const handleCreateGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    const winnersNum = Math.trunc(Number(maxWinners.replace(/[^0-9]/g, '')));
    const coinNum = Math.trunc(Number(amountPerUser.replace(/[^0-9]/g, '')));
    if (!Number.isInteger(coinNum) || coinNum <= 0) {
      setGwError('Jumlah coin per orang harus lebih dari 0');
      return;
    }
    if (!Number.isInteger(winnersNum) || winnersNum <= 0) {
      setGwError('Jumlah penerima minimal 1 orang');
      return;
    }
    if (!scheduledGiveawayIso) {
      setGwError('Pilih tanggal & jam WIB yang valid');
      return;
    }

    setGwSaving(true);
    setGwError(null);
    try {
      await api.createGiveaway({
        amount_per_user: coinNum,
        max_winners: winnersNum,
        scheduled_at: scheduledGiveawayIso,
      });
      await onStateChanged();
    } catch (err: any) {
      setGwError(err?.message || 'Gagal membuat event bagi-bagi coin');
    } finally {
      setGwSaving(false);
    }
  };

  const handleCancelGiveaway = async (id: string) => {
    setGwBusyId(id);
    setGwError(null);
    try {
      await api.cancelGiveaway(id);
      await onStateChanged();
    } catch (err: any) {
      setGwError(err?.message || 'Gagal membatalkan event');
    } finally {
      setGwBusyId(null);
    }
  };

  const handleDeleteGiveaway = async (id: string) => {
    setGwBusyId(id);
    setGwError(null);
    try {
      await api.deleteGiveaway(id);
      await onStateChanged();
    } catch (err: any) {
      setGwError(err?.message || 'Gagal menghapus event');
    } finally {
      setGwBusyId(null);
    }
  };

  const setQuickWibTarget = (
    preset: 'now' | 'plus5' | '15:00' | '20:00',
    target: 'coin' | 'border' | 'gift' = 'coin'
  ) => {
    const applyDate = (d: string) =>
      target === 'border' ? setBgwDate(d) : target === 'gift' ? setGgwDate(d) : setGwDate(d);
    const applyTime = (t: string) =>
      target === 'border' ? setBgwTime(t) : target === 'gift' ? setGgwTime(t) : setGwTime(t);
    if (preset === 'now') {
      const p = getWibParts(Date.now());
      applyDate(p.dateStr);
      applyTime(p.timeStr);
    } else if (preset === 'plus5') {
      const p = getWibParts(Date.now() + 5 * 60_000);
      applyDate(p.dateStr);
      applyTime(p.timeStr);
    } else {
      const todayWib = getWibParts(Date.now());
      const candidateIso = parseWibDateTimeToIso(todayWib.dateStr, preset);
      if (candidateIso && new Date(candidateIso).getTime() <= Date.now()) {
        const tomorrow = getWibParts(Date.now() + 86_400_000);
        applyDate(tomorrow.dateStr);
      } else {
        applyDate(todayWib.dateStr);
      }
      applyTime(preset);
    }
    if (target === 'border') setBgwError(null);
    else if (target === 'gift') setGgwError(null);
    else setGwError(null);
  };

  const handleCreateBorderGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    const winnersNum = Math.trunc(Number(bgwMaxWinners.replace(/[^0-9]/g, '')));
    if (!selectedBorderId) {
      setBgwError('Pilih border terlebih dahulu');
      return;
    }
    if (!Number.isInteger(winnersNum) || winnersNum <= 0) {
      setBgwError('Jumlah penerima minimal 1 orang');
      return;
    }
    if (!scheduledBorderGiveawayIso) {
      setBgwError('Pilih tanggal & jam WIB yang valid');
      return;
    }

    setBgwSaving(true);
    setBgwError(null);
    try {
      await api.createBorderGiveaway({
        border_id: selectedBorderId,
        max_winners: winnersNum,
        scheduled_at: scheduledBorderGiveawayIso,
      });
      await onStateChanged();
    } catch (err: any) {
      setBgwError(err?.message || 'Gagal membuat event bagi-bagi border');
    } finally {
      setBgwSaving(false);
    }
  };

  const handleCreateGiftGiveaway = async (e: React.FormEvent) => {
    e.preventDefault();
    const winnersNum = Math.trunc(Number(ggwMaxWinners.replace(/[^0-9]/g, '')));
    if (!selectedGiftId) {
      setGgwError('Pilih gift terlebih dahulu');
      return;
    }
    if (!Number.isInteger(winnersNum) || winnersNum <= 0) {
      setGgwError('Jumlah penerima minimal 1 orang');
      return;
    }
    if (!scheduledGiftGiveawayIso) {
      setGgwError('Pilih tanggal & jam WIB yang valid');
      return;
    }

    setGgwSaving(true);
    setGgwError(null);
    try {
      await api.createGiftGiveaway({
        gift_id: selectedGiftId,
        max_winners: winnersNum,
        scheduled_at: scheduledGiftGiveawayIso,
      });
      await onStateChanged();
    } catch (err: any) {
      setGgwError(err?.message || 'Gagal membuat event bagi-bagi gift');
    } finally {
      setGgwSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] max-h-[92dvh] border rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        style={{
          background: 'var(--nz-modal-bg)',
          borderColor: 'var(--nz-border)',
          color: 'var(--nz-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-[#D4AF37]/60 bg-[#D4AF37]/15">
              <Crown className="w-4 h-4 text-[#FFD60A]" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-[15px] font-bold leading-tight">
                Panel Owner
              </h2>
              <div className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                <Clock className="w-3 h-3 text-[#FACC15]" strokeWidth={1.8} />
                <span className="tabular-nums font-medium">{wibNow.clockStr} WIB</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup Panel Owner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Small Stats Row */}
        <div
          className="px-3.5 py-2.5 border-b grid grid-cols-3 gap-2 shrink-0"
          style={{ borderColor: 'var(--nz-border)', background: 'var(--nz-card)' }}
        >
          <button
            type="button"
            onClick={() => setTab('users')}
            className="px-2.5 py-1.5 rounded-lg border text-left hover:opacity-90 transition-opacity"
            style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
          >
            <span className="text-[10px] block" style={{ color: 'var(--nz-text-muted)' }}>
              Total User
            </span>
            <span className="font-display text-[13.5px] font-bold tabular-nums">
              {formatNumber(stats?.totalUsers ?? 0)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className="px-2.5 py-1.5 rounded-lg border text-left hover:opacity-90 transition-opacity"
            style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
          >
            <span className="text-[10px] block" style={{ color: 'var(--nz-text-muted)' }}>
              Coin Beredar
            </span>
            <span className="font-display text-[13.5px] font-bold tabular-nums text-[#FACC15]">
              {formatNumber(stats?.totalCoinsCirculating ?? 0)}
            </span>
          </button>
          <div
            className="px-2.5 py-1.5 rounded-lg border"
            style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
          >
            <span className="text-[10px] block" style={{ color: 'var(--nz-text-muted)' }}>
              Transfer Hari Ini
            </span>
            <span className="font-display text-[13.5px] font-bold tabular-nums">
              {formatNumber(stats?.todayTransfersCount ?? 0)}{' '}
              <span className="text-[10px] font-medium" style={{ color: 'var(--nz-text-muted)' }}>
                ({formatNumber(stats?.todayTransfersVolume ?? 0)})
              </span>
            </span>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center overflow-x-auto no-scrollbar border-b shrink-0" style={{ borderColor: 'var(--nz-border)' }}>
          <button
            type="button"
            onClick={() => setTab('broadcast')}
            className="h-11 flex-1 min-w-[82px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'broadcast' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Broadcast</span>
            {tab === 'broadcast' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('giveaway')}
            className="h-11 flex-1 min-w-[82px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'giveaway' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Coins className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Bagi Coin</span>
            {tab === 'giveaway' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('border_giveaway')}
            className="h-11 flex-1 min-w-[90px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'border_giveaway' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Bagi Border</span>
            {tab === 'border_giveaway' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('gift_giveaway')}
            className="h-11 flex-1 min-w-[82px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'gift_giveaway' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Bagi Gift</span>
            {tab === 'gift_giveaway' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('catalog')}
            className="h-11 flex-1 min-w-[78px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'catalog' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Katalog</span>
            {tab === 'catalog' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('sticker')}
            className="h-11 flex-1 min-w-[88px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'sticker' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Sticker className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Add Stiker</span>
            {tab === 'sticker' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('users')}
            className="h-11 flex-1 min-w-[82px] shrink-0 flex items-center justify-center gap-1 text-[11.5px] font-semibold relative transition-colors px-2 whitespace-nowrap"
            style={{
              color: tab === 'users' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
            }}
          >
            <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>Coin User</span>
            {tab === 'users' && (
              <span
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
                style={{ background: 'var(--nz-btn-bg)' }}
              />
            )}
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-4">
          {tab === 'broadcast' ? (
            <>
              <form
                onSubmit={handleSaveBroadcast}
                className="p-3.5 rounded-xl border flex flex-col gap-3"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold">
                    {editingBroadcastId ? 'Edit Broadcast' : 'Buat Broadcast Home'}
                  </span>
                  {editingBroadcastId ? (
                    <button
                      type="button"
                      onClick={resetBroadcastForm}
                      className="text-[11px] font-semibold hover:opacity-80"
                      style={{ color: 'var(--nz-accent-text)' }}
                    >
                      Batal Edit
                    </button>
                  ) : (
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                      {bcMessage.length}/240
                    </span>
                  )}
                </div>

                <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span>Judul</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={bcTitle}
                    onChange={(e) => setBcTitle(e.target.value)}
                    placeholder="Pengumuman Owner"
                    className="h-9 rounded-lg border px-3 text-[13px] focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                </label>

                <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span>Isi Pesan</span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={bcMessage}
                    onChange={(e) => {
                      setBcMessage(e.target.value);
                      setBcError(null);
                    }}
                    placeholder="Tulis pengumuman singkat untuk tampil di Home..."
                    className="w-full rounded-xl border px-3 py-2 text-[13px] resize-none focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                </label>

                {/* Waktu Broadcast (WIB) */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Waktu Broadcast (WIB)
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBcScheduleMode('now')}
                      className="h-8 rounded-lg border text-[12px] font-semibold"
                      style={{
                        background: bcScheduleMode === 'now' ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                        color: bcScheduleMode === 'now' ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      Langsung Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => setBcScheduleMode('wib')}
                      className="h-8 rounded-lg border text-[12px] font-semibold"
                      style={{
                        background: bcScheduleMode === 'wib' ? 'var(--nz-btn-bg)' : 'var(--nz-elevated)',
                        color: bcScheduleMode === 'wib' ? 'var(--nz-btn-text)' : 'var(--nz-text-muted)',
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      Jadwalkan Jam WIB
                    </button>
                  </div>
                  {bcScheduleMode === 'wib' && (
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input
                        type="date"
                        value={bcDate}
                        onChange={(e) => setBcDate(e.target.value)}
                        className="h-9 rounded-lg border px-2.5 text-[12px] focus:outline-none"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text)',
                        }}
                      />
                      <input
                        type="time"
                        value={bcTime}
                        onChange={(e) => setBcTime(e.target.value)}
                        className="h-9 rounded-lg border px-2.5 text-[12px] focus:outline-none"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Status Aktif Toggle */}
                <button
                  type="button"
                  onClick={() => setBcActive((v) => !v)}
                  className="h-9 px-3 rounded-lg border flex items-center justify-between text-[12px] font-semibold"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: bcActive ? 'var(--nz-accent)' : 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                >
                  <span>Status Aktif</span>
                  <span className={bcActive ? 'text-[#30D158]' : 'text-[#9CA3AF]'}>
                    {bcActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </button>

                {bcError && <p className="text-[12px] text-[#FF453A] font-medium">{bcError}</p>}

                <button
                  type="submit"
                  disabled={bcSaving}
                  className="h-9 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Plus className="w-4 h-4" strokeWidth={2.2} />
                  <span>
                    {bcSaving
                      ? 'Menyimpan...'
                      : editingBroadcastId
                        ? 'Simpan Perubahan'
                        : bcScheduleMode === 'wib'
                          ? 'Jadwalkan Broadcast'
                          : 'Simpan Broadcast'}
                  </span>
                </button>
              </form>

              {/* Broadcast List */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                  Daftar Broadcast ({broadcasts.length})
                </span>
                {broadcasts.length === 0 ? (
                  <div
                    className="py-6 text-center rounded-xl border text-[12.5px]"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text-muted)',
                    }}
                  >
                    Belum ada broadcast
                  </div>
                ) : (
                  broadcasts.map((b) => {
                    const schedMs = new Date(b.scheduled_at).getTime();
                    const isScheduled = b.is_active && Number.isFinite(schedMs) && nowMs < schedMs;
                    const isBusy = bcBusyId === b.id;
                    return (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl border flex flex-col gap-2"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap mb-1">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                  !b.is_active
                                    ? 'bg-[#27272A] text-[#9CA3AF]'
                                    : isScheduled
                                      ? 'bg-[#0A84FF]/20 text-[#60A5FA]'
                                      : 'bg-[#30D158]/20 text-[#30D158]'
                                }`}
                              >
                                {!b.is_active ? 'Nonaktif' : isScheduled ? 'Terjadwal' : 'Aktif'}
                              </span>
                              <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                                {formatWibDateTimeLabel(b.scheduled_at)}
                              </span>
                            </div>
                            <p className="font-display text-[12.5px] font-bold truncate">{b.title}</p>
                            <RichCaption
                              text={b.message}
                              parseMentions={false}
                              className="text-[12.5px] leading-snug mt-0.5"
                              textStyle={{ color: 'var(--nz-text)' }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--nz-border)' }}>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEditBroadcast(b)}
                            className="h-7 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 hover:opacity-85 disabled:opacity-50"
                            style={{
                              background: 'var(--nz-elevated)',
                              borderColor: 'var(--nz-border)',
                              color: 'var(--nz-text)',
                            }}
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleBroadcastActive(b)}
                            className="h-7 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 hover:opacity-85 disabled:opacity-50"
                            style={{
                              background: 'var(--nz-elevated)',
                              borderColor: 'var(--nz-border)',
                              color: b.is_active ? '#FACC15' : '#30D158',
                            }}
                          >
                            <Power className="w-3 h-3" />
                            <span>{b.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteBroadcast(b.id)}
                            className="h-7 px-2.5 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : tab === 'giveaway' ? (
            <>
              <form
                onSubmit={handleCreateGiveaway}
                className="p-3.5 rounded-xl border flex flex-col gap-3"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <span className="text-[12.5px] font-bold">Buat Event Bagi-Bagi Coin (WIB)</span>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                    <span className="flex items-center gap-1">
                      <Coins className="w-3 h-3 text-[#FACC15]" /> Coin per Orang
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={amountPerUser}
                      onChange={(e) => {
                        setAmountPerUser(e.target.value.replace(/[^0-9]/g, ''));
                        setGwError(null);
                      }}
                      placeholder="100"
                      className="h-9 rounded-lg border px-3 text-[13px] font-semibold tabular-nums focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" /> Berapa Orang
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={maxWinners}
                      onChange={(e) => {
                        setMaxWinners(e.target.value.replace(/[^0-9]/g, ''));
                        setGwError(null);
                      }}
                      placeholder="10"
                      className="h-9 rounded-lg border px-3 text-[13px] font-semibold tabular-nums focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </label>
                </div>

                {/* Waktu Jam WIB */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Waktu Bagi-Bagi (WIB / Asia Jakarta)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={gwDate}
                      onChange={(e) => {
                        setGwDate(e.target.value);
                        setGwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    <input
                      type="time"
                      value={gwTime}
                      onChange={(e) => {
                        setGwTime(e.target.value);
                        setGwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 mt-0.5">
                    {(
                      [
                        { key: 'now', label: 'Sekarang' },
                        { key: 'plus5', label: '+5 Menit' },
                        { key: '15:00', label: '15:00 WIB' },
                        { key: '20:00', label: '20:00 WIB' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setQuickWibTarget(p.key)}
                        className="h-7 rounded-lg border text-[11px] font-semibold hover:opacity-90"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {scheduledGiveawayIso && (
                    <div
                      className="px-2.5 py-1.5 rounded-lg text-[11.5px] flex items-center justify-between"
                      style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                    >
                      <span>Jadwal: {formatWibDateTimeLabel(scheduledGiveawayIso)}</span>
                      <span className="font-bold tabular-nums text-[#FACC15]">
                        {new Date(scheduledGiveawayIso).getTime() > nowMs
                          ? `Timer: ${formatCountdown(scheduledGiveawayIso, nowMs)}`
                          : 'Langsung Live'}
                      </span>
                    </div>
                  )}
                </div>

                {gwError && <p className="text-[12px] text-[#FF453A] font-medium">{gwError}</p>}

                <button
                  type="submit"
                  disabled={gwSaving}
                  className="h-9 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Gift className="w-4 h-4" strokeWidth={2} />
                  <span>{gwSaving ? 'Menyimpan...' : 'Buat Event Bagi-Bagi'}</span>
                </button>
              </form>

              {/* List of Coin Giveaways */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                  Daftar Event Bagi-Bagi Coin ({coinGiveaways.length})
                </span>
                {coinGiveaways.length === 0 ? (
                  <div
                    className="py-6 text-center rounded-xl border text-[12.5px]"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text-muted)',
                    }}
                  >
                    Belum ada event bagi-bagi coin
                  </div>
                ) : (
                  coinGiveaways.map((g) => {
                    const startMs = new Date(g.scheduled_at).getTime();
                    const isCancelled = g.status === 'cancelled';
                    const isFull = g.status === 'ended' || g.claimed_count >= g.max_winners;
                    const isWaiting = !isCancelled && !isFull && Number.isFinite(startMs) && nowMs < startMs;
                    const isBusy = gwBusyId === g.id;
                    const claims = g.claims || [];
                    const claimsOpen = Boolean(expandedClaims[g.id]);

                    return (
                      <div
                        key={g.id}
                        className="p-3 rounded-xl border flex flex-col gap-2"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-[13.5px] font-bold text-[#FACC15]">
                                +{formatNumber(g.amount_per_user)} Coin
                              </span>
                              <span className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                                × {formatNumber(g.max_winners)} orang
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                  isCancelled
                                    ? 'bg-[#FF453A]/15 text-[#FF453A]'
                                    : isFull
                                      ? 'bg-[#27272A] text-[#9CA3AF]'
                                      : isWaiting
                                        ? 'bg-[#0A84FF]/20 text-[#60A5FA]'
                                        : 'bg-[#30D158]/20 text-[#30D158]'
                                }`}
                              >
                                {isCancelled
                                  ? 'Dibatalkan'
                                  : isFull
                                    ? 'Slot Habis'
                                    : isWaiting
                                      ? 'Terjadwal'
                                      : 'Live'}
                              </span>
                            </div>
                            <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                              {formatWibDateTimeLabel(g.scheduled_at)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isCancelled && !isFull && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCancelGiveaway(g.id)}
                                className="h-7 px-2 rounded-lg border border-[#FF9F0A]/40 text-[#FF9F0A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF9F0A]/10 disabled:opacity-50"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Batalkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteGiveaway(g.id)}
                              className="h-7 px-2 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                              aria-label="Hapus event"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between text-[11.5px] px-2.5 py-1.5 rounded-lg"
                          style={{ background: 'var(--nz-elevated)' }}
                        >
                          <span style={{ color: 'var(--nz-text-muted)' }}>
                            Diklaim:{' '}
                            <strong style={{ color: 'var(--nz-text)' }}>
                              {g.claimed_count}/{g.max_winners}
                            </strong>
                          </span>
                          {isCancelled ? (
                            <span className="font-semibold text-[#FF453A]">Event dibatalkan</span>
                          ) : isWaiting ? (
                            <span className="font-bold tabular-nums text-[#FACC15]">
                              Timer: {formatCountdown(g.scheduled_at, nowMs)}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#30D158]">
                              {isFull
                                ? 'Semua kuota terambil'
                                : `Sisa ${Math.max(0, g.max_winners - g.claimed_count)}/${g.max_winners}`}
                            </span>
                          )}
                        </div>

                        {/* Claimers List */}
                        {claims.length > 0 && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedClaims((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
                              }
                              className="w-full flex items-center justify-between text-[11.5px] font-semibold px-1 py-1 hover:opacity-80"
                              style={{ color: 'var(--nz-accent-text)' }}
                            >
                              <span>Lihat Daftar Pengklaim ({claims.length})</span>
                              {claimsOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {claimsOpen && (
                              <div
                                className="mt-1 rounded-lg border divide-y max-h-[160px] overflow-y-auto"
                                style={{
                                  background: 'var(--nz-elevated)',
                                  borderColor: 'var(--nz-border)',
                                }}
                              >
                                {claims.map((c) => (
                                  <div
                                    key={c.id}
                                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
                                    style={{ borderColor: 'var(--nz-border)' }}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Avatar player={c.player} size={28} />
                                      <span className="font-semibold truncate">
                                        @{c.player?.username || 'user'}
                                      </span>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="text-[#FACC15] font-bold">
                                        +{formatNumber(c.amount)}
                                      </span>
                                      <span
                                        className="block text-[10px]"
                                        style={{ color: 'var(--nz-text-muted)' }}
                                      >
                                        {formatWibDateTimeLabel(c.claimed_at)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : tab === 'border_giveaway' ? (
            <>
              <form
                onSubmit={handleCreateBorderGiveaway}
                className="p-3.5 rounded-xl border flex flex-col gap-3"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <span className="text-[12.5px] font-bold">Buat Event Bagi-Bagi Border (WIB)</span>

                {/* Border Search & Picker */}
                <div className="flex flex-col gap-1.5">
                  <div
                    className="flex items-center gap-2 px-2.5 h-8 rounded-lg border"
                    style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                    <input
                      type="text"
                      value={borderSearch}
                      onChange={(e) => setBorderSearch(e.target.value)}
                      placeholder="Cari border yang mau dibagikan..."
                      className="flex-1 bg-transparent text-[12px] focus:outline-none min-w-0"
                      style={{ color: 'var(--nz-text)' }}
                    />
                  </div>

                  {bordersLoading ? (
                    <div className="py-4 text-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Memuat daftar border...
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-2 gap-1.5 max-h-[168px] overflow-y-auto pr-0.5"
                    >
                      {filteredBorders.map((b) => {
                        const visual = resolveBorderVisual(b);
                        const isSelected = selectedBorderId === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setSelectedBorderId(b.id);
                              setBgwError(null);
                            }}
                            className="p-2 rounded-xl border flex items-center gap-2 text-left transition-colors"
                            style={{
                              background: 'var(--nz-elevated)',
                              borderColor: isSelected ? 'var(--nz-accent)' : 'var(--nz-border)',
                            }}
                          >
                            <div
                              className="w-7 h-7 rounded-full p-[2px] shrink-0"
                              style={{
                                background: visual.conicGradient,
                                boxShadow: visual.ringShadow,
                              }}
                            >
                              <div
                                className="w-full h-full rounded-full flex items-center justify-center"
                                style={{ background: 'var(--nz-card)' }}
                              >
                                <Award className="w-3 h-3" style={{ color: visual.primaryColor }} />
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[11.5px] font-bold block truncate">{b.name}</span>
                              <span className="text-[10px] block truncate" style={{ color: 'var(--nz-text-muted)' }}>
                                {b.category} · {formatNumber(b.price_coins)} coin
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" /> Berapa Orang Penerima
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bgwMaxWinners}
                    onChange={(e) => {
                      setBgwMaxWinners(e.target.value.replace(/[^0-9]/g, ''));
                      setBgwError(null);
                    }}
                    placeholder="10"
                    className="h-9 rounded-lg border px-3 text-[13px] font-semibold tabular-nums focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                </label>

                {/* Waktu Jam WIB */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Waktu Bagi-Bagi Border (WIB / Asia Jakarta)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={bgwDate}
                      onChange={(e) => {
                        setBgwDate(e.target.value);
                        setBgwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    <input
                      type="time"
                      value={bgwTime}
                      onChange={(e) => {
                        setBgwTime(e.target.value);
                        setBgwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 mt-0.5">
                    {(
                      [
                        { key: 'now', label: 'Sekarang' },
                        { key: 'plus5', label: '+5 Menit' },
                        { key: '15:00', label: '15:00 WIB' },
                        { key: '20:00', label: '20:00 WIB' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setQuickWibTarget(p.key, 'border')}
                        className="h-7 rounded-lg border text-[11px] font-semibold hover:opacity-90"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {scheduledBorderGiveawayIso && (
                    <div
                      className="px-2.5 py-1.5 rounded-lg text-[11.5px] flex items-center justify-between"
                      style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                    >
                      <span>Jadwal: {formatWibDateTimeLabel(scheduledBorderGiveawayIso)}</span>
                      <span className="font-bold tabular-nums text-[#30D158]">
                        {new Date(scheduledBorderGiveawayIso).getTime() > nowMs
                          ? `Timer: ${formatCountdown(scheduledBorderGiveawayIso, nowMs)}`
                          : 'Langsung Live'}
                      </span>
                    </div>
                  )}
                </div>

                {bgwError && <p className="text-[12px] text-[#FF453A] font-medium">{bgwError}</p>}

                <button
                  type="submit"
                  disabled={bgwSaving || !selectedBorderId}
                  className="h-9 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Award className="w-4 h-4" strokeWidth={2} />
                  <span>{bgwSaving ? 'Menyimpan...' : 'Buat Event Bagi-Bagi Border'}</span>
                </button>
              </form>

              {/* List of Border Giveaways */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                  Daftar Event Bagi-Bagi Border ({borderGiveaways.length})
                </span>
                {borderGiveaways.length === 0 ? (
                  <div
                    className="py-6 text-center rounded-xl border text-[12.5px]"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text-muted)',
                    }}
                  >
                    Belum ada event bagi-bagi border
                  </div>
                ) : (
                  borderGiveaways.map((g) => {
                    const startMs = new Date(g.scheduled_at).getTime();
                    const isCancelled = g.status === 'cancelled';
                    const isFull = g.status === 'ended' || g.claimed_count >= g.max_winners;
                    const isWaiting = !isCancelled && !isFull && Number.isFinite(startMs) && nowMs < startMs;
                    const isBusy = gwBusyId === g.id;
                    const claims = g.claims || [];
                    const claimsOpen = Boolean(expandedClaims[g.id]);
                    const bVisual = g.border ? resolveBorderVisual(g.border) : null;

                    return (
                      <div
                        key={g.id}
                        className="p-3 rounded-xl border flex flex-col gap-2"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {bVisual && (
                              <div
                                className="w-7 h-7 rounded-full p-[2px] shrink-0"
                                style={{
                                  background: bVisual.conicGradient,
                                  boxShadow: bVisual.ringShadow,
                                }}
                              >
                                <div
                                  className="w-full h-full rounded-full flex items-center justify-center"
                                  style={{ background: 'var(--nz-elevated)' }}
                                >
                                  <Award className="w-3 h-3" style={{ color: bVisual.primaryColor }} />
                                </div>
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-display text-[13px] font-bold truncate">
                                  {g.border?.name || 'Border Gratis'}
                                </span>
                                <span className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                                  × {formatNumber(g.max_winners)} orang
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                    isCancelled
                                      ? 'bg-[#FF453A]/15 text-[#FF453A]'
                                      : isFull
                                        ? 'bg-[#27272A] text-[#9CA3AF]'
                                        : isWaiting
                                          ? 'bg-[#0A84FF]/20 text-[#60A5FA]'
                                          : 'bg-[#30D158]/20 text-[#30D158]'
                                  }`}
                                >
                                  {isCancelled
                                    ? 'Dibatalkan'
                                    : isFull
                                      ? 'Slot Habis'
                                      : isWaiting
                                        ? 'Terjadwal'
                                        : 'Live'}
                                </span>
                              </div>
                              <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                                {formatWibDateTimeLabel(g.scheduled_at)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isCancelled && !isFull && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCancelGiveaway(g.id)}
                                className="h-7 px-2 rounded-lg border border-[#FF9F0A]/40 text-[#FF9F0A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF9F0A]/10 disabled:opacity-50"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Batalkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteGiveaway(g.id)}
                              className="h-7 px-2 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                              aria-label="Hapus event border"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between text-[11.5px] px-2.5 py-1.5 rounded-lg"
                          style={{ background: 'var(--nz-elevated)' }}
                        >
                          <span style={{ color: 'var(--nz-text-muted)' }}>
                            Diklaim:{' '}
                            <strong style={{ color: 'var(--nz-text)' }}>
                              {g.claimed_count}/{g.max_winners}
                            </strong>
                          </span>
                          {isCancelled ? (
                            <span className="font-semibold text-[#FF453A]">Event dibatalkan</span>
                          ) : isWaiting ? (
                            <span className="font-bold tabular-nums text-[#FACC15]">
                              Timer: {formatCountdown(g.scheduled_at, nowMs)}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#30D158]">
                              {isFull
                                ? 'Semua kuota terambil'
                                : `Sisa ${Math.max(0, g.max_winners - g.claimed_count)}/${g.max_winners}`}
                            </span>
                          )}
                        </div>

                        {claims.length > 0 && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedClaims((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
                              }
                              className="w-full flex items-center justify-between text-[11.5px] font-semibold px-1 py-1 hover:opacity-80"
                              style={{ color: 'var(--nz-accent-text)' }}
                            >
                              <span>Lihat Daftar Pengklaim ({claims.length})</span>
                              {claimsOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {claimsOpen && (
                              <div
                                className="mt-1 rounded-lg border divide-y max-h-[160px] overflow-y-auto"
                                style={{
                                  background: 'var(--nz-elevated)',
                                  borderColor: 'var(--nz-border)',
                                }}
                              >
                                {claims.map((c) => (
                                  <div
                                    key={c.id}
                                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
                                    style={{ borderColor: 'var(--nz-border)' }}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Avatar player={c.player} size={28} />
                                      <span className="font-semibold truncate">
                                        @{c.player?.username || 'member'}
                                      </span>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="text-[#30D158] font-bold">Gratis</span>
                                      <span
                                        className="block text-[10px]"
                                        style={{ color: 'var(--nz-text-muted)' }}
                                      >
                                        {formatWibDateTimeLabel(c.claimed_at)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : tab === 'gift_giveaway' ? (
            <>
              <form
                onSubmit={handleCreateGiftGiveaway}
                className="p-3.5 rounded-xl border flex flex-col gap-3"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <span className="text-[12.5px] font-bold">Buat Event Bagi-Bagi Gift (WIB)</span>

                {/* Gift Search & Picker */}
                <div className="flex flex-col gap-1.5">
                  <div
                    className="flex items-center gap-2 px-2.5 h-8 rounded-lg border"
                    style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                  >
                    <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                    <input
                      type="text"
                      value={giftSearch}
                      onChange={(e) => setGiftSearch(e.target.value)}
                      placeholder="Cari gift yang mau dibagikan..."
                      className="flex-1 bg-transparent text-[12px] focus:outline-none min-w-0"
                      style={{ color: 'var(--nz-text)' }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 max-h-[190px] overflow-y-auto pr-0.5">
                    {filteredGifts.map((giftItem) => {
                      const isSelected = selectedGiftId === giftItem.id;
                      return (
                        <button
                          key={giftItem.id}
                          type="button"
                          onClick={() => {
                            setSelectedGiftId(giftItem.id);
                            setGgwError(null);
                          }}
                          className="p-2 rounded-xl border flex items-center gap-2 text-left transition-colors"
                          style={{
                            background: isSelected
                              ? `radial-gradient(circle at 20% 50%, ${giftItem.glow_color}, var(--nz-elevated) 80%)`
                              : 'var(--nz-elevated)',
                            borderColor: isSelected ? giftItem.accent_color : 'var(--nz-border)',
                          }}
                        >
                          <div className="w-8 h-8 shrink-0 flex items-center justify-center">
                            <GiftVisual giftId={giftItem.id} size={30} animate={isSelected} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[11.5px] font-bold block truncate">{giftItem.name}</span>
                            <span className="text-[10px] block truncate" style={{ color: 'var(--nz-text-muted)' }}>
                              {giftItem.tag || giftItem.category} · {formatNumber(giftItem.price_coins)} coin
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-1 text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" /> Berapa Orang Penerima
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ggwMaxWinners}
                    onChange={(e) => {
                      setGgwMaxWinners(e.target.value.replace(/[^0-9]/g, ''));
                      setGgwError(null);
                    }}
                    placeholder="10"
                    className="h-9 rounded-lg border px-3 text-[13px] font-semibold tabular-nums focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                </label>

                {/* Waktu Jam WIB */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Waktu Bagi-Bagi Gift (WIB / Asia Jakarta)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={ggwDate}
                      onChange={(e) => {
                        setGgwDate(e.target.value);
                        setGgwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    <input
                      type="time"
                      value={ggwTime}
                      onChange={(e) => {
                        setGgwTime(e.target.value);
                        setGgwError(null);
                      }}
                      className="h-9 rounded-lg border px-2.5 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 mt-0.5">
                    {(
                      [
                        { key: 'now', label: 'Sekarang' },
                        { key: 'plus5', label: '+5 Menit' },
                        { key: '15:00', label: '15:00 WIB' },
                        { key: '20:00', label: '20:00 WIB' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setQuickWibTarget(p.key, 'gift')}
                        className="h-7 rounded-lg border text-[11px] font-semibold hover:opacity-90"
                        style={{
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {scheduledGiftGiveawayIso && (
                    <div
                      className="px-2.5 py-1.5 rounded-lg text-[11.5px] flex items-center justify-between"
                      style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
                    >
                      <span>Jadwal: {formatWibDateTimeLabel(scheduledGiftGiveawayIso)}</span>
                      <span className="font-bold tabular-nums text-[#30D158]">
                        {new Date(scheduledGiftGiveawayIso).getTime() > nowMs
                          ? `Timer: ${formatCountdown(scheduledGiftGiveawayIso, nowMs)}`
                          : 'Langsung Live'}
                      </span>
                    </div>
                  )}
                </div>

                {ggwError && <p className="text-[12px] text-[#FF453A] font-medium">{ggwError}</p>}

                <button
                  type="submit"
                  disabled={ggwSaving || !selectedGiftId}
                  className="h-9 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Gift className="w-4 h-4" strokeWidth={2} />
                  <span>{ggwSaving ? 'Menyimpan...' : 'Buat Event Bagi-Bagi Gift'}</span>
                </button>
              </form>

              {/* List of Gift Giveaways */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                  Daftar Event Bagi-Bagi Gift ({giftGiveaways.length})
                </span>
                {giftGiveaways.length === 0 ? (
                  <div
                    className="py-6 text-center rounded-xl border text-[12.5px]"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text-muted)',
                    }}
                  >
                    Belum ada event bagi-bagi gift
                  </div>
                ) : (
                  giftGiveaways.map((g) => {
                    const startMs = new Date(g.scheduled_at).getTime();
                    const isCancelled = g.status === 'cancelled';
                    const isFull = g.status === 'ended' || g.claimed_count >= g.max_winners;
                    const isWaiting = !isCancelled && !isFull && Number.isFinite(startMs) && nowMs < startMs;
                    const isBusy = gwBusyId === g.id;
                    const claims = g.claims || [];
                    const claimsOpen = Boolean(expandedClaims[g.id]);
                    const giftObj = g.gift || (g.gift_id ? GIFT_BY_ID.get(g.gift_id) || null : null);

                    return (
                      <div
                        key={g.id}
                        className="p-3 rounded-xl border flex flex-col gap-2"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {giftObj && (
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 p-0.5"
                                style={{ background: 'var(--nz-elevated)' }}
                              >
                                <GiftVisual giftId={giftObj.id} size={28} animate />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-display text-[13px] font-bold truncate">
                                  {giftObj?.name || 'Gift Gratis'}
                                </span>
                                <span className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                                  × {formatNumber(g.max_winners)} orang
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                    isCancelled
                                      ? 'bg-[#FF453A]/15 text-[#FF453A]'
                                      : isFull
                                        ? 'bg-[#27272A] text-[#9CA3AF]'
                                        : isWaiting
                                          ? 'bg-[#0A84FF]/20 text-[#60A5FA]'
                                          : 'bg-[#30D158]/20 text-[#30D158]'
                                  }`}
                                >
                                  {isCancelled
                                    ? 'Dibatalkan'
                                    : isFull
                                      ? 'Slot Habis'
                                      : isWaiting
                                        ? 'Terjadwal'
                                        : 'Live'}
                                </span>
                              </div>
                              <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                                {formatWibDateTimeLabel(g.scheduled_at)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isCancelled && !isFull && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCancelGiveaway(g.id)}
                                className="h-7 px-2 rounded-lg border border-[#FF9F0A]/40 text-[#FF9F0A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF9F0A]/10 disabled:opacity-50"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Batalkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteGiveaway(g.id)}
                              className="h-7 px-2 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                              aria-label="Hapus event gift"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div
                          className="flex items-center justify-between text-[11.5px] px-2.5 py-1.5 rounded-lg"
                          style={{ background: 'var(--nz-elevated)' }}
                        >
                          <span style={{ color: 'var(--nz-text-muted)' }}>
                            Diklaim:{' '}
                            <strong style={{ color: 'var(--nz-text)' }}>
                              {g.claimed_count}/{g.max_winners}
                            </strong>
                          </span>
                          {isCancelled ? (
                            <span className="font-semibold text-[#FF453A]">Event dibatalkan</span>
                          ) : isWaiting ? (
                            <span className="font-bold tabular-nums text-[#FACC15]">
                              Timer: {formatCountdown(g.scheduled_at, nowMs)}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#30D158]">
                              {isFull
                                ? 'Semua kuota terambil'
                                : `Sisa ${Math.max(0, g.max_winners - g.claimed_count)}/${g.max_winners}`}
                            </span>
                          )}
                        </div>

                        {claims.length > 0 && (
                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedClaims((prev) => ({ ...prev, [g.id]: !prev[g.id] }))
                              }
                              className="w-full flex items-center justify-between text-[11.5px] font-semibold px-1 py-1 hover:opacity-80"
                              style={{ color: 'var(--nz-accent-text)' }}
                            >
                              <span>Lihat Daftar Pengklaim ({claims.length})</span>
                              {claimsOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {claimsOpen && (
                              <div
                                className="mt-1 rounded-lg border divide-y max-h-[160px] overflow-y-auto"
                                style={{
                                  background: 'var(--nz-elevated)',
                                  borderColor: 'var(--nz-border)',
                                }}
                              >
                                {claims.map((c) => (
                                  <div
                                    key={c.id}
                                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
                                    style={{ borderColor: 'var(--nz-border)' }}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Avatar player={c.player} size={28} />
                                      <span className="font-semibold truncate">
                                        @{c.player?.username || 'member'}
                                      </span>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="text-[#30D158] font-bold">Gratis</span>
                                      <span
                                        className="block text-[10px]"
                                        style={{ color: 'var(--nz-text-muted)' }}
                                      >
                                        {formatWibDateTimeLabel(c.claimed_at)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : tab === 'catalog' ? (
            /* Kelola Katalog Border & Gift (Arsip & Hapus Permanen) */
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogScope('active');
                      setConfirmPermDeleteKey(null);
                    }}
                    className="h-7 px-3 rounded-lg border text-[11.5px] font-semibold transition-colors"
                    style={
                      catalogScope === 'active'
                        ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)', borderColor: 'transparent' }
                        : { background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }
                    }
                  >
                    Tampil ({catalogBorders.filter((b) => b.status === 'active').length + catalogGifts.filter((g) => g.status === 'active').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogScope('archive');
                      setConfirmPermDeleteKey(null);
                    }}
                    className="h-7 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors"
                    style={
                      catalogScope === 'archive'
                        ? { background: 'var(--nz-elevated)', color: 'var(--nz-text)', borderColor: 'var(--nz-accent)' }
                        : { background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }
                    }
                  >
                    <Archive className="w-3 h-3" />
                    <span>arsip ({catalogBorders.filter((b) => b.status === 'archived').length + catalogGifts.filter((g) => g.status === 'archived').length})</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {(['all', 'border', 'gift'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCatalogKindFilter(k)}
                      className="h-7 px-2 rounded-lg border text-[11px] font-semibold"
                      style={
                        catalogKindFilter === k
                          ? { background: 'var(--nz-elevated)', borderColor: 'var(--nz-accent)', color: 'var(--nz-text)' }
                          : { background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }
                      }
                    >
                      {k === 'all' ? 'Semua' : k === 'border' ? 'Border' : 'Gift'}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="flex items-center gap-2 px-3 h-9 rounded-xl border"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cari border atau gift..."
                  className="flex-1 bg-transparent text-[12.5px] focus:outline-none min-w-0"
                  style={{ color: 'var(--nz-text)' }}
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch('')}
                    style={{ color: 'var(--nz-text-muted)' }}
                    aria-label="Hapus pencarian katalog"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {catalogError && (
                <div className="p-2.5 rounded-xl border border-[#FF453A]/35 bg-[#FF453A]/10 text-[12px] text-[#FF453A] font-medium">
                  {catalogError}
                </div>
              )}

              {catalogLoading && catalogBorders.length === 0 && catalogGifts.length === 0 ? (
                <div className="py-10 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat daftar border & gift...
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {(() => {
                    const q = catalogSearch.trim().toLowerCase();
                    const targetStatus = catalogScope === 'archive' ? 'archived' : 'active';
                    const matchingBorders =
                      catalogKindFilter === 'gift'
                        ? []
                        : catalogBorders.filter(
                            (b) =>
                              b.status === targetStatus &&
                              (!q || b.name.toLowerCase().includes(q) || String(b.category || '').toLowerCase().includes(q))
                          );
                    const matchingGifts =
                      catalogKindFilter === 'border'
                        ? []
                        : catalogGifts.filter(
                            (g) =>
                              g.status === targetStatus &&
                              (!q || g.name.toLowerCase().includes(q) || String(g.category || '').toLowerCase().includes(q))
                          );

                    if (matchingBorders.length === 0 && matchingGifts.length === 0) {
                      return (
                        <div
                          className="py-8 text-center rounded-xl border text-[12px]"
                          style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                        >
                          {catalogScope === 'archive'
                            ? 'Belum ada border atau gift di arsip'
                            : 'Tidak ada item yang cocok'}
                        </div>
                      );
                    }

                    return (
                      <>
                        {matchingBorders.map((b) => {
                          const itemKey = `border:${b.id}`;
                          const isBusy = catalogBusyKey === itemKey;
                          const isConfirmingPerm = confirmPermDeleteKey === itemKey;
                          const visual = resolveBorderVisual(b);
                          return (
                            <div
                              key={itemKey}
                              className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  className="w-8 h-8 rounded-full p-[2px] shrink-0"
                                  style={{ background: visual.conicGradient, boxShadow: visual.ringShadow }}
                                >
                                  <div
                                    className="w-full h-full rounded-full flex items-center justify-center"
                                    style={{ background: 'var(--nz-elevated)' }}
                                  >
                                    <Award className="w-3.5 h-3.5" style={{ color: visual.primaryColor }} />
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                                    {b.name}
                                  </div>
                                  <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                                    Border · {b.category || 'Umum'} · {formatNumber(b.price_coins)} coin
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {catalogScope === 'archive' ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRestoreCatalog('border', b.id)}
                                    className="h-7 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50"
                                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)', borderColor: 'transparent' }}
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Munculkan</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleArchiveCatalog('border', b.id)}
                                    className="h-7 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 disabled:opacity-50"
                                    style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                                  >
                                    <Archive className="w-3 h-3" />
                                    <span>arsip</span>
                                  </button>
                                )}

                                {isConfirmingPerm ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handlePermanentDeleteCatalog('border', b.id)}
                                    className="h-7 px-2 rounded-lg bg-[#FF453A] text-white text-[10.5px] font-bold disabled:opacity-50"
                                  >
                                    Yakin Permanen?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmPermDeleteKey(itemKey)}
                                    className="h-7 px-2 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[10.5px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                                    title="Hapus permanen selamanya"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Permanen</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {matchingGifts.map((g) => {
                          const itemKey = `gift:${g.id}`;
                          const isBusy = catalogBusyKey === itemKey;
                          const isConfirmingPerm = confirmPermDeleteKey === itemKey;
                          return (
                            <div
                              key={itemKey}
                              className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                  style={{ background: 'var(--nz-elevated)' }}
                                >
                                  <GiftVisual giftId={g.id} size={28} animate={false} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                                    {g.name}
                                  </div>
                                  <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                                    Gift · {g.category} · {formatNumber(g.price_coins)} coin
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {catalogScope === 'archive' ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRestoreCatalog('gift', g.id)}
                                    className="h-7 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50"
                                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)', borderColor: 'transparent' }}
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Munculkan</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleArchiveCatalog('gift', g.id)}
                                    className="h-7 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1 disabled:opacity-50"
                                    style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                                  >
                                    <Archive className="w-3 h-3" />
                                    <span>arsip</span>
                                  </button>
                                )}

                                {isConfirmingPerm ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handlePermanentDeleteCatalog('gift', g.id)}
                                    className="h-7 px-2 rounded-lg bg-[#FF453A] text-white text-[10.5px] font-bold disabled:opacity-50"
                                  >
                                    Yakin Permanen?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmPermDeleteKey(itemKey)}
                                    className="h-7 px-2 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[10.5px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                                    title="Hapus permanen selamanya"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Permanen</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          ) : tab === 'sticker' ? (
            /* Add Stiker Bawaan Mini App & Kategori (Owner Faiz Only) */
            <div className="flex flex-col gap-3">
              <div
                className="p-3.5 rounded-xl border flex flex-col gap-2.5"
                style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold">Stiker & Kategori Mini App</div>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                      Kategori buatan Faiz tampil di Chat Biasa, Chat Nobar, dan Komentar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStickerCreatorInitCat(
                        selectedStickerCategory !== '__all__'
                          ? selectedStickerCategory
                          : newStickerCategoryName.trim() || ownerStickerCategories[0] || ''
                      );
                      setStickerCreatorOpen(true);
                    }}
                    className="h-9 px-3.5 rounded-xl nz-btn-3d text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.2} />
                    <span>Add Stiker</span>
                  </button>
                </div>

                {/* Quick Create New Category + Add Sticker */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newStickerCategoryName}
                    onChange={(e) => setNewStickerCategoryName(e.target.value.slice(0, 36))}
                    placeholder="Namai kategori baru (misal: Stiker Random, Stiker Kpop, Stiker Lucu)..."
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-[12px] focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={!newStickerCategoryName.trim()}
                    onClick={() => {
                      const cat = newStickerCategoryName.trim();
                      if (!cat) return;
                      setStickerCreatorInitCat(cat);
                      setStickerCreatorOpen(true);
                    }}
                    className="h-9 px-3 rounded-xl nz-btn-3d-soft text-[11.5px] font-bold shrink-0 disabled:opacity-45"
                    style={{ color: 'var(--nz-accent-text)' }}
                  >
                    + Kategori
                  </button>
                </div>

                {/* Category Filter Pills */}
                {ownerStickerCategories.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedStickerCategory('__all__')}
                      className={`h-7.5 px-2.5 rounded-lg text-[11px] font-bold shrink-0 ${
                        selectedStickerCategory === '__all__' ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                      }`}
                      style={selectedStickerCategory !== '__all__' ? { color: 'var(--nz-text-muted)' } : undefined}
                    >
                      Semua ({ownerStickers.length})
                    </button>
                    {ownerStickerCategories.map((cat) => {
                      const count = ownerStickers.filter(
                        (s) => ((s.category || 'Stiker Bawaan').trim() || 'Stiker Bawaan') === cat
                      ).length;
                      const active = selectedStickerCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedStickerCategory(cat)}
                          className={`h-7.5 px-2.5 rounded-lg text-[11px] font-bold shrink-0 whitespace-nowrap ${
                            active ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                          }`}
                          style={!active ? { color: 'var(--nz-text-muted)' } : undefined}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {stickerError && (
                <div className="p-2.5 rounded-xl border border-[#FF453A]/35 bg-[#FF453A]/10 text-[12px] text-[#FF453A] font-medium">
                  {stickerError}
                </div>
              )}

              {stickersLoading ? (
                <div className="py-10 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat stiker bawaan...
                </div>
              ) : ownerStickers.length === 0 ? (
                <div
                  className="py-10 text-center rounded-xl border text-[12.5px]"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                >
                  Belum ada stiker bawaan. Ketuk "Add Stiker" atau buat kategori baru untuk menambahkan.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {(selectedStickerCategory === '__all__'
                    ? ownerStickerCategories
                    : ownerStickerCategories.filter((c) => c === selectedStickerCategory)
                  ).map((cat) => {
                    const catStickers = ownerStickers.filter(
                      (s) => ((s.category || 'Stiker Bawaan').trim() || 'Stiker Bawaan') === cat
                    );
                    if (catStickers.length === 0) return null;
                    const isRenaming = renamingCategory === cat;
                    return (
                      <div
                        key={cat}
                        className="p-3 rounded-xl border flex flex-col gap-2.5"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {isRenaming ? (
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              <input
                                type="text"
                                value={renameCategoryValue}
                                onChange={(e) => setRenameCategoryValue(e.target.value.slice(0, 36))}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border text-[12px] focus:outline-none"
                                style={{
                                  background: 'var(--nz-elevated)',
                                  borderColor: 'var(--nz-border)',
                                  color: 'var(--nz-text)',
                                }}
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={stickerBusyId === `rename:${cat}`}
                                onClick={() => handleRenameStickerCategory(cat)}
                                className="h-8 px-2.5 rounded-lg nz-btn-3d text-[11px] font-bold flex items-center gap-1 shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingCategory(null)}
                                className="h-8 w-8 rounded-lg nz-btn-3d-soft flex items-center justify-center shrink-0"
                                style={{ color: 'var(--nz-text-muted)' }}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[12.5px] font-bold truncate">{cat}</span>
                                <span className="text-[11px] tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                                  ({catStickers.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingCategory(cat);
                                    setRenameCategoryValue(cat);
                                  }}
                                  className="p-1 rounded-md hover:opacity-80"
                                  style={{ color: 'var(--nz-text-muted)' }}
                                  title="Ubah nama kategori"
                                  aria-label={`Ubah nama kategori ${cat}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setStickerCreatorInitCat(cat);
                                  setStickerCreatorOpen(true);
                                }}
                                className="h-7 px-2.5 rounded-lg nz-btn-3d text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Tambah ke sini</span>
                              </button>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {catStickers.map((stk) => {
                            const safeUrl = sanitizeMediaUrl(stk.image_url);
                            if (!safeUrl) return null;
                            return (
                              <div
                                key={stk.id}
                                className="p-2 rounded-xl border flex flex-col items-center gap-1.5 relative"
                                style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                              >
                                <img
                                  src={safeUrl}
                                  alt={stk.name}
                                  referrerPolicy="no-referrer"
                                  className="w-16 h-16 object-contain drop-shadow"
                                />
                                <div className="text-[10.5px] font-semibold truncate w-full text-center">
                                  {stk.name}
                                </div>
                                <button
                                  type="button"
                                  disabled={stickerBusyId === stk.id}
                                  onClick={() => handleDeleteOwnerSticker(stk.id)}
                                  className="w-full h-6.5 rounded-lg border border-[#FF453A]/35 text-[#FF453A] text-[10px] font-semibold flex items-center justify-center gap-1 hover:bg-[#FF453A]/10 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Coin Semua User (Owner Only) */
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 flex items-center gap-2 px-3 h-9 rounded-xl border min-w-0"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari nama atau @username..."
                    className="flex-1 bg-transparent text-[12.5px] focus:outline-none min-w-0"
                    style={{ color: 'var(--nz-text)' }}
                  />
                  {userSearch && (
                    <button
                      type="button"
                      onClick={() => setUserSearch('')}
                      className="p-0.5 hover:opacity-80"
                      style={{ color: 'var(--nz-text-muted)' }}
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setUserSort((prev) =>
                      prev === 'highest' ? 'lowest' : prev === 'lowest' ? 'newest' : 'highest'
                    )
                  }
                  className="h-9 px-2.5 rounded-xl border text-[11.5px] font-semibold flex items-center gap-1 shrink-0 hover:opacity-90"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>
                    {userSort === 'highest'
                      ? 'Terbanyak'
                      : userSort === 'lowest'
                        ? 'Tersedikit'
                        : 'Terbaru'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={loadUsersCoins}
                  disabled={usersLoading}
                  className="h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 hover:opacity-90 disabled:opacity-50"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text-muted)',
                  }}
                  aria-label="Muat ulang daftar coin"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11.5px] px-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                <span>
                  Menampilkan <strong style={{ color: 'var(--nz-text)' }}>{filteredAndSortedUsers.length}</strong> pengguna
                </span>
                <span>
                  Total beredar:{' '}
                  <strong className="text-[#FACC15] tabular-nums">
                    {formatNumber(
                      usersList.reduce((sum, u) => {
                        const isOwnerUser = u.is_owner || u.role === 'owner' || u.telegram_id === 6189849073;
                        if (isOwnerUser || u.is_banned) return sum;
                        return sum + Number(u.coins || 0);
                      }, 0)
                    )}{' '}
                    Coin
                  </strong>
                </span>
              </div>

              {usersError && (
                <div
                  className="p-3 rounded-xl border border-[#FF453A]/35 text-[12px] text-[#FF453A] flex items-center justify-between gap-2"
                  style={{ background: 'var(--nz-card)' }}
                >
                  <span>{usersError}</span>
                  <button
                    type="button"
                    onClick={loadUsersCoins}
                    className="font-bold underline shrink-0"
                  >
                    Coba Lagi
                  </button>
                </div>
              )}

              {usersLoading && !usersLoadedOnce ? (
                <div className="flex flex-col gap-2">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-14 rounded-xl border animate-pulse"
                      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                    />
                  ))}
                </div>
              ) : filteredAndSortedUsers.length === 0 ? (
                <div
                  className="py-8 text-center rounded-xl border text-[12.5px]"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text-muted)',
                  }}
                >
                  {userSearch ? 'Pengguna tidak ditemukan' : 'Belum ada pengguna'}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredAndSortedUsers.map((u) => {
                    const isOwnerUser = Boolean(
                      u.is_owner || u.role === 'owner' || u.telegram_id === 6189849073
                    );
                    return (
                      <div
                        key={u.id}
                        className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onViewProfile?.(u.username)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:opacity-90"
                        >
                          <Avatar player={u} size={36} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-display text-[13px] font-bold truncate">
                                {u.full_name || u.name}
                              </span>
                              {isOwnerUser && <OwnerBadge compact />}
                              {u.is_banned && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#FF453A]/15 text-[#FF453A] uppercase shrink-0">
                                  Banned
                                </span>
                              )}
                            </div>
                            <span
                              className="text-[11.5px] block truncate"
                              style={{ color: 'var(--nz-text-muted)' }}
                            >
                              @{u.username}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <div
                            className="px-2.5 py-1 rounded-lg border text-[12px]"
                            style={{
                              background: 'var(--nz-elevated)',
                              borderColor: 'var(--nz-border)',
                            }}
                          >
                            <CoinDisplay coins={u.coins} isOwner={isOwnerUser} iconSize="sm" />
                          </div>

                          {!isOwnerUser && onTransferToUser && (
                            <button
                              type="button"
                              onClick={() => onTransferToUser(u)}
                              className="h-7 w-7 rounded-lg border flex items-center justify-center hover:opacity-90"
                              style={{
                                background: 'var(--nz-elevated)',
                                borderColor: 'var(--nz-border)',
                                color: 'var(--nz-accent-text)',
                              }}
                              title={`Transfer coin ke @${u.username}`}
                              aria-label={`Transfer coin ke @${u.username}`}
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {stickerCreatorOpen && (
        <StickerCreatorModal
          mode="owner"
          title="Add Stiker Bawaan Mini App"
          submitLabel="Tambahkan ke Kategori"
          initialCategory={stickerCreatorInitCat}
          existingCategories={ownerStickerCategories}
          onClose={() => setStickerCreatorOpen(false)}
          onCreated={(created) => {
            setStickerCreatorOpen(false);
            setNewStickerCategoryName('');
            setOwnerStickers((prev) => [created, ...prev]);
            if (created.category) {
              setSelectedStickerCategory(created.category);
            }
          }}
        />
      )}
    </div>
  );
};

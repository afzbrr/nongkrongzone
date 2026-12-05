import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Disc3,
  Edit3,
  Eye,
  EyeOff,
  Gift,
  ImagePlus,
  LayoutGrid,
  Lock,
  MessageCircle,
  Move,
  Music2,
  Palette,
  Pause,
  Pin,
  Play,
  Repeat2,
  RotateCcw,
  Send,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { GiftItem, GiftRecord, Player, Post, ProfileSong } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { GIFT_BY_ID, GIFT_CATALOG } from '../data/storeCatalog';
import { compressImageFileToDataUrl, persistProfileEditsLocally } from '../services/telegramProfile';
import { useBorders } from '../context/BordersContext';
import { useKnownUsers } from '../context/KnownUsersContext';
import { THEMES, useTheme } from '../context/ThemeContext';
import { audioController, useGlobalAudioState } from '../utils/audioController';
import { formatLastSeenWib, formatNumber, formatRelativeTime, getInitials, sanitizeMediaUrl } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { GiftVisual } from './GiftVisual';
import { MusicPickerModal } from './MusicPickerModal';
import { CoinDisplay, OwnerBadge } from './PlayerBadges';
import { PostCard } from './PostCard';
import { RichCaption } from './RichCaption';
import { SendGiftModal } from './SendGiftModal';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const profileCache = new Map<string, Player>();
const profilePostsCache = new Map<string, Post[]>();

function mergePostsUnique(primary: Post[], secondary: Post[]): Post[] {
  const byId = new Map<string, Post>();
  for (const p of secondary) {
    if (p?.id) byId.set(p.id, p);
  }
  for (const p of primary) {
    if (p?.id) byId.set(p.id, p);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

interface ProfileViewProps {
  username: string;
  currentUser: Player;
  initialPosts?: Post[];
  knownPlayers?: Player[];
  onBack?: () => void;
  onOpenProfile: (username: string) => void;
  onOpenChatWith: (peer: Player) => void;
  onCurrentUserUpdated: (updated: Player) => void;
  onOwnerUnfollowed?: () => void;
  onOpenComments: (post: Post) => void;
  onOpenStore?: (subTab?: 'border' | 'gift' | 'coin') => void;
  onGiftCelebration?: (data: {
    gift: GiftItem;
    sender: Player;
    recipientName: string;
    note?: string | null;
  }) => void;
  onOpenTransferCoin?: (initialRecipient?: Player | null) => void;
  onOpenOwnerPanel?: () => void;
  onRequireTelegram?: () => void;
  onPostCreatedOrReposted?: (post: Post) => void;
  onPostDeleted?: (postId: string) => void;
  onPostPinned?: (
    postId: string,
    pinData: { is_pinned: boolean; pinned_at: string | null; pinned_scope: 'feed' | 'profile' | null }
  ) => void;
  syncVersion?: number;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  username,
  currentUser,
  initialPosts = [],
  knownPlayers = [],
  onBack,
  onOpenProfile,
  onOpenChatWith,
  onCurrentUserUpdated,
  onOwnerUnfollowed,
  onOpenComments,
  onOpenStore,
  onGiftCelebration,
  onOpenTransferCoin,
  onOpenOwnerPanel,
  onRequireTelegram,
  onPostCreatedOrReposted,
  onPostDeleted,
  onPostPinned,
  syncVersion,
}) => {
  const { bordersById } = useBorders();
  const { theme, setThemeId } = useTheme();
  const cacheKey = username.toLowerCase();

  const findSeedPosts = (targetUsername: string, targetId?: string | null) => {
    const key = targetUsername.toLowerCase();
    const validTargetId = targetId && UUID_RE.test(targetId) ? targetId : null;
    const cached = (profilePostsCache.get(key) || []).filter(
      (p) => Boolean(p?.id && p.player_id && (!validTargetId || p.player_id === validTargetId))
    );
    const matchedFromFeed = initialPosts.filter(
      (p) =>
        Boolean(p?.player_id) &&
        ((validTargetId && p.player_id === validTargetId) ||
          (!validTargetId && p.player?.username?.toLowerCase() === key))
    );
    return mergePostsUnique(matchedFromFeed, cached);
  };

  const matchedKnownPlayer =
    username.toLowerCase() === currentUser.username.toLowerCase()
      ? currentUser
      : knownPlayers.find((p) => p.username.toLowerCase() === cacheKey) ||
        profileCache.get(cacheKey) ||
        null;

  const [profile, setProfile] = useState<Player | null>(() =>
    profileCache.get(cacheKey) || matchedKnownPlayer
  );
  const [posts, setPosts] = useState<Post[]>(() =>
    findSeedPosts(username, matchedKnownPlayer?.id)
  );
  const [loading, setLoading] = useState(() => !(profileCache.get(cacheKey) || matchedKnownPlayer));
  const [loadingPosts, setLoadingPosts] = useState(() => {
    const seeded = findSeedPosts(username, matchedKnownPlayer?.id);
    return seeded.length === 0 && !(currentUser.is_guest && username.toLowerCase() === currentUser.username.toLowerCase());
  });

  // Modals / Sheets
  const [unfollowConfirmOpen, setUnfollowConfirmOpen] = useState(false);
  const [followSheetMode, setFollowSheetMode] = useState<'followers' | 'following' | null>(null);
  const [followList, setFollowList] = useState<Player[]>([]);
  const [loadingFollowList, setLoadingFollowList] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [blockedModalOpen, setBlockedModalOpen] = useState(false);
  const [blockedList, setBlockedList] = useState<Player[]>([]);

  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [profileContentTab, setProfileContentTab] = useState<'posts' | 'reposts' | 'gifts'>('posts');
  const [receivedGiftCount, setReceivedGiftCount] = useState(0);
  const [giftSummary, setGiftSummary] = useState<Record<string, number>>({});
  const [recentGifts, setRecentGifts] = useState<GiftRecord[]>([]);
  const [myBagItems, setMyBagItems] = useState<GiftRecord[]>([]);
  const [myGiftBagCounts, setMyGiftBagCounts] = useState<Record<string, number>>({});
  const [loadingGifts, setLoadingGifts] = useState(false);
  const [sendGiftModalOpen, setSendGiftModalOpen] = useState(false);
  const [sendGiftInitialId, setSendGiftInitialId] = useState<string | null>(null);
  const [giftDetailModal, setGiftDetailModal] = useState<{
    gift: GiftItem;
    records: GiftRecord[];
    index: number;
    isOwnBag?: boolean;
  } | null>(null);
  const [pinningGiftId, setPinningGiftId] = useState<string | null>(null);
  const [deletingGiftId, setDeletingGiftId] = useState<string | null>(null);
  const [confirmDeleteGiftId, setConfirmDeleteGiftId] = useState<string | null>(null);
  const [giftOrder, setGiftOrder] = useState<string[]>([]);
  const [savingGiftOrder, setSavingGiftOrder] = useState(false);
  const [draggedGiftKey, setDraggedGiftKey] = useState<string | null>(null);
  const [reorderGiftsMode, setReorderGiftsMode] = useState(false);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [savingProfileSong, setSavingProfileSong] = useState(false);
  const [deletingProfileSong, setDeletingProfileSong] = useState(false);
  const [profileSongError, setProfileSongError] = useState<string | null>(null);
  const autoPlayedProfileSongRef = useRef<string | null>(null);
  const audioState = useGlobalAudioState();
  const [togglingPresence, setTogglingPresence] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bioEmojiOpen, setBioEmojiOpen] = useState(false);
  const [bioLivePlayers, setBioLivePlayers] = useState<Player[]>([]);
  const { registerPlayers } = useKnownUsers();
  const [sheetDragY, setSheetDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const activeUsernameRef = useRef<string>(cacheKey);
  const authoritativeLoadedKeyRef = useRef<string | null>(null);
  activeUsernameRef.current = cacheKey;

  const giftHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const giftPointerStartRef = useRef<{ key: string; x: number; y: number; pointerId: number } | null>(null);
  const giftGrabActiveRef = useRef<string | null>(null);
  const giftSuppressClickUntilRef = useRef<number>(0);
  const orderedTileKeysRef = useRef<string[]>([]);
  const didMoveGiftDuringDragRef = useRef<boolean>(false);
  const lastGiftSwapAtRef = useRef<number>(0);
  const liveReorderGiftRef = useRef<(fromKey: string, toKey: string) => void>(() => {});
  const persistGiftOrderRef = useRef<(keys: string[]) => Promise<void>>(async () => {});

  useEffect(() => {
    const clearHoldTimer = () => {
      if (giftHoldTimerRef.current) {
        clearTimeout(giftHoldTimerRef.current);
        giftHoldTimerRef.current = null;
      }
    };

    const activateGiftGrab = (key: string) => {
      clearHoldTimer();
      giftGrabActiveRef.current = key;
      didMoveGiftDuringDragRef.current = false;
      giftSuppressClickUntilRef.current = Date.now() + 500;
      setDraggedGiftKey(key);
      try {
        (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
      } catch {
        // ignore outside Telegram
      }
    };

    const handleWindowTouchMove = (e: TouchEvent) => {
      if (giftGrabActiveRef.current && e.cancelable) {
        e.preventDefault();
      }
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      const start = giftPointerStartRef.current;
      if (!start || start.pointerId !== e.pointerId) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const dist = Math.hypot(dx, dy);

      if (!giftGrabActiveRef.current) {
        // Instant sideways drag grabs immediately; vertical flick scrolls page normally
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          activateGiftGrab(start.key);
        } else if (dist > 11) {
          clearHoldTimer();
          giftPointerStartRef.current = null;
          return;
        }
      }

      const activeKey = giftGrabActiveRef.current;
      if (activeKey) {
        const now = Date.now();
        if (now - lastGiftSwapAtRef.current < 65) return;
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-gift-key]') as HTMLElement | null;
        const targetKey = el?.getAttribute('data-gift-key') || null;
        if (targetKey && targetKey !== activeKey) {
          lastGiftSwapAtRef.current = now;
          liveReorderGiftRef.current(activeKey, targetKey);
          try {
            (window as any).Telegram?.WebApp?.HapticFeedback?.selectionChanged?.();
          } catch {
            // ignore outside Telegram
          }
        }
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      const start = giftPointerStartRef.current;
      if (start && start.pointerId !== e.pointerId) return;
      clearHoldTimer();
      const wasGrabbed = Boolean(giftGrabActiveRef.current);
      const shouldPersist = didMoveGiftDuringDragRef.current;
      giftPointerStartRef.current = null;
      giftGrabActiveRef.current = null;
      didMoveGiftDuringDragRef.current = false;
      setDraggedGiftKey(null);

      if (wasGrabbed) {
        giftSuppressClickUntilRef.current = Date.now() + 260;
        if (shouldPersist && orderedTileKeysRef.current.length > 0) {
          void persistGiftOrderRef.current(orderedTileKeysRef.current);
        }
      }
    };

    window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      clearHoldTimer();
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, []);

  const loadProfileData = async (silent = false) => {
    const key = username.toLowerCase();
    const isOwnByUsername = key === currentUser.username.toLowerCase();
    if (currentUser.is_guest && isOwnByUsername) {
      setProfile(currentUser);
      setPosts([]);
      setLoading(false);
      setLoadingPosts(false);
      return;
    }

    const cachedProfile = profileCache.get(key) || null;
    const knownPlayer =
      (isOwnByUsername ? currentUser : knownPlayers.find((p) => p.username.toLowerCase() === key)) ||
      cachedProfile;
    const knownUuid = knownPlayer?.id && UUID_RE.test(knownPlayer.id) ? knownPlayer.id : null;

    if (authoritativeLoadedKeyRef.current !== key) {
      const seeded = findSeedPosts(username, knownUuid);
      if (seeded.length > 0 && !silent) {
        setPosts((prev) => mergePostsUnique(seeded, prev));
      }
    }

    if (isOwnByUsername) {
      setProfile((prev) => prev || cachedProfile || currentUser);
      setLoading(false);
    } else if (knownPlayer && !silent) {
      setProfile((prev) => prev || knownPlayer);
      setLoading(false);
    } else if (!profile && !cachedProfile && !silent) {
      setLoading(true);
    }

    if (!silent && !profilePostsCache.has(key) && posts.length === 0) {
      setLoadingPosts(true);
    }

    try {
      const [pRes, earlyPostsRes] = await Promise.all([
        api.getPlayerProfile(username),
        knownUuid ? api.getPosts({ playerId: knownUuid }) : Promise.resolve(null),
      ]);
      if (activeUsernameRef.current !== key) return;

      const mergedProfile: Player = isOwnByUsername
        ? {
            ...pRes.player,
            has_telegram_username:
              pRes.player.has_telegram_username ?? currentUser.has_telegram_username,
          }
        : pRes.player;

      profileCache.set(key, mergedProfile);
      setProfile(mergedProfile);
      setLoading(false);

      if (mergedProfile.is_blocked_by_me || mergedProfile.has_blocked_me) {
        authoritativeLoadedKeyRef.current = key;
        profilePostsCache.set(key, []);
        setPosts([]);
      } else {
        const postsRes =
          earlyPostsRes && knownUuid === mergedProfile.id
            ? earlyPostsRes
            : await api.getPosts({ playerId: mergedProfile.id });
        if (activeUsernameRef.current !== key) return;
        const nextPosts = (postsRes.posts || []).filter(
          (p) => Boolean(p?.id && p.player_id === mergedProfile.id)
        );
        authoritativeLoadedKeyRef.current = key;
        profilePostsCache.set(key, nextPosts);
        setPosts(nextPosts);
      }
    } catch {
      if (activeUsernameRef.current !== key) return;
      if (!silent) {
        if (isOwnByUsername) {
          setProfile((prev) => prev || currentUser);
        } else if (!cachedProfile && !knownPlayer) {
          setProfile(null);
        }
      }
    } finally {
      if (activeUsernameRef.current === key) {
        setLoading(false);
        setLoadingPosts(false);
      }
    }
  };

  useEffect(() => {
    const key = username.toLowerCase();
    activeUsernameRef.current = key;
    authoritativeLoadedKeyRef.current = null;
    setProfileContentTab('posts');
    setDraggedGiftKey(null);
    giftGrabActiveRef.current = null;
    didMoveGiftDuringDragRef.current = false;
    giftPointerStartRef.current = null;
    setGiftOrder([]);
    const known =
      key === currentUser.username.toLowerCase()
        ? currentUser
        : knownPlayers.find((p) => p.username.toLowerCase() === key) || profileCache.get(key) || null;
    setProfile(profileCache.get(key) || known);
    const seeded = findSeedPosts(username, known?.id);
    setPosts(seeded);
    setLoading(!(profileCache.get(key) || known));
    setLoadingPosts(seeded.length === 0 && !profilePostsCache.has(key));
  }, [username]);

  useEffect(() => {
    if (authoritativeLoadedKeyRef.current === cacheKey) return;
    const rawTargetId = profile?.id || matchedKnownPlayer?.id;
    const targetId = rawTargetId && UUID_RE.test(rawTargetId) ? rawTargetId : null;
    if (!targetId) return;
    const fromFeed = initialPosts.filter((p) => Boolean(p?.player_id) && p.player_id === targetId);
    if (fromFeed.length > 0) {
      setPosts((prev) => {
        const filteredPrev = prev.filter((p) => p.player_id === targetId);
        const merged = mergePostsUnique(fromFeed, filteredPrev);
        profilePostsCache.set(cacheKey, merged);
        return merged;
      });
    }
  }, [initialPosts, cacheKey, profile?.id, matchedKnownPlayer?.id]);

  useEffect(() => {
    loadProfileData(false);
  }, [username, currentUser.id, currentUser.username]);

  useEffect(() => {
    if (!syncVersion) return;
    loadProfileData(true);
  }, [syncVersion]);

  useEffect(() => {
    setProfile((prev) =>
      prev && prev.id === currentUser.id
        ? { ...prev, coins: currentUser.coins, is_owner: currentUser.is_owner }
        : prev
    );
  }, [currentUser.id, currentUser.coins, currentUser.is_owner]);

  const loadGiftsData = async (targetIdentifier: string, isOwnViewer: boolean) => {
    if (!targetIdentifier || (currentUser.is_guest && isOwnViewer)) {
      setReceivedGiftCount(0);
      setGiftSummary({});
      setRecentGifts([]);
      setMyBagItems([]);
      setMyGiftBagCounts({});
      setLoadingGifts(false);
      return;
    }
    const key = username.toLowerCase();
    setLoadingGifts(true);
    try {
      const [giftsRes, bagRes] = await Promise.all([
        api.getPlayerGifts(targetIdentifier),
        isOwnViewer && !currentUser.is_guest
          ? api.getGiftCatalog().catch(() => null)
          : Promise.resolve(null),
      ]);
      if (activeUsernameRef.current !== key) return;
      setReceivedGiftCount(Number(giftsRes.receivedCount || 0));
      setGiftSummary(giftsRes.summaryByGift || {});
      setRecentGifts(Array.isArray(giftsRes.recentGifts) ? giftsRes.recentGifts : []);
      setGiftOrder(Array.isArray(giftsRes.giftOrder) ? giftsRes.giftOrder : []);
      setMyBagItems(isOwnViewer && Array.isArray(giftsRes.bagItems) ? giftsRes.bagItems : []);
      if (bagRes?.bagCounts) {
        setMyGiftBagCounts(bagRes.bagCounts);
      } else if (giftsRes.bagCounts) {
        setMyGiftBagCounts(giftsRes.bagCounts);
      }
    } catch {
      // Keep existing gift display on transient errors
    } finally {
      if (activeUsernameRef.current === key) {
        setLoadingGifts(false);
      }
    }
  };

  useEffect(() => {
    const isOwn = username.toLowerCase() === currentUser.username.toLowerCase();
    const targetId =
      profile?.id && UUID_RE.test(profile.id)
        ? profile.id
        : isOwn && UUID_RE.test(currentUser.id)
          ? currentUser.id
          : username;
    loadGiftsData(targetId, isOwn);
  }, [username, profile?.id, currentUser.id, syncVersion, profileContentTab]);

  const isOwnByUsername = username.toLowerCase() === currentUser.username.toLowerCase();
  const isMe = Boolean(isOwnByUsername || (profile && profile.id === currentUser.id));
  const liveKnownPeer = !isOwnByUsername
    ? knownPlayers.find(
        (p) =>
          (profile?.id && p.id === profile.id) ||
          p.username.toLowerCase() === cacheKey
      )
    : undefined;

  const displayProfile: Player | null = isOwnByUsername
    ? {
        ...(profile && profile.id === currentUser.id ? profile : currentUser),
        ...currentUser,
        profile_song:
          profile && profile.id === currentUser.id && profile.profile_song !== undefined
            ? profile.profile_song
            : currentUser.profile_song ?? null,
        followers_count:
          profile && profile.id === currentUser.id
            ? (profile.followers_count ?? currentUser.followers_count ?? 0)
            : (currentUser.followers_count ?? 0),
        following_count:
          profile && profile.id === currentUser.id
            ? (profile.following_count ?? currentUser.following_count ?? 0)
            : (currentUser.following_count ?? 0),
        posts_count:
          profile && profile.id === currentUser.id
            ? (profile.posts_count ?? currentUser.posts_count ?? 0)
            : (currentUser.posts_count ?? 0),
      }
    : profile
      ? {
          ...profile,
          is_online: liveKnownPeer?.is_online ?? profile.is_online,
          last_seen_at: liveKnownPeer?.last_seen_at ?? profile.last_seen_at,
          online_status_hidden:
            liveKnownPeer?.online_status_hidden ?? profile.online_status_hidden,
          show_online_status:
            liveKnownPeer?.show_online_status ?? profile.show_online_status,
        }
      : null;

  useEffect(() => {
    const pid = displayProfile?.id;
    const url = displayProfile?.profile_song?.song_url?.trim();
    if (!pid || !url || displayProfile?.is_blocked_by_me || displayProfile?.has_blocked_me) return;
    const visitKey = `${pid}:${url}`;
    if (autoPlayedProfileSongRef.current === visitKey) return;
    autoPlayedProfileSongRef.current = visitKey;
    const songKey = `profile:${pid}`;
    const snap = audioController.getSnapshot();
    if (!snap.isPlaying && snap.activeKey !== songKey) {
      void audioController.toggle(songKey, url);
    }
  }, [displayProfile?.id, displayProfile?.profile_song?.song_url, displayProfile?.is_blocked_by_me, displayProfile?.has_blocked_me]);

  const handleDeleteProfileSong = async () => {
    if (!isMe || deletingProfileSong || savingProfileSong) return;
    setDeletingProfileSong(true);
    setProfileSongError(null);
    try {
      audioController.pause(`profile:${displayProfile?.id || currentUser.id}`);
      const res = await api.deleteProfileSong();
      const updated = { ...res.player, profile_song: null };
      profileCache.set(cacheKey, updated);
      setProfile(updated);
      onCurrentUserUpdated(updated);
    } catch (err: any) {
      setProfileSongError(err?.message || 'Gagal menghapus lagu profil');
    } finally {
      setDeletingProfileSong(false);
    }
  };

  const handleSetPresencePrivacy = async (nextVisible: boolean) => {
    if (!isMe || currentUser.is_guest || togglingPresence) return;
    if ((currentUser.show_online_status !== false) === nextVisible) return;
    setTogglingPresence(true);
    try {
      const res = await api.updatePresencePrivacy(nextVisible);
      const updatedUser: Player = {
        ...currentUser,
        show_online_status: res.show_online_status,
      };
      onCurrentUserUpdated(updatedUser);
      setProfile((prev) =>
        prev && prev.id === currentUser.id
          ? { ...prev, show_online_status: res.show_online_status }
          : prev
      );
    } catch {
      // ignore transient error
    } finally {
      setTogglingPresence(false);
    }
  };

  const handlePinGift = async (record: GiftRecord) => {
    if (!isMe || !record.id || !UUID_RE.test(record.id) || pinningGiftId) return;
    const nextPinned = !Boolean(record.is_pinned);
    setPinningGiftId(record.id);
    try {
      const res = await api.pinGift(record.id, !nextPinned);
      const applyPatch = (r: GiftRecord): GiftRecord =>
        r.id === record.id
          ? { ...r, is_pinned: res.is_pinned, pinned_at: res.pinned_at }
          : r;
      setRecentGifts((prev) => prev.map(applyPatch));
      setMyBagItems((prev) => prev.map(applyPatch));
      setGiftDetailModal((prev) =>
        prev
          ? {
              ...prev,
              records: prev.records.map(applyPatch),
            }
          : prev
      );
    } catch {
      // ignore transient error
    } finally {
      setPinningGiftId(null);
    }
  };

  const handleDeleteGift = async (record: GiftRecord) => {
    if (!isMe || !record.id || !UUID_RE.test(record.id) || deletingGiftId) return;
    setDeletingGiftId(record.id);
    try {
      await api.deleteGift(record.id);
      setConfirmDeleteGiftId(null);
      const wasInRecent = recentGifts.some((r) => r.id === record.id);
      const wasInBag = myBagItems.some((r) => r.id === record.id);

      if (wasInRecent) {
        setRecentGifts((prev) => prev.filter((r) => r.id !== record.id));
        setReceivedGiftCount((c) => Math.max(0, c - 1));
        setGiftSummary((prev) => {
          const next = { ...prev };
          const nextVal = Math.max(0, Number(next[record.gift_id] || 0) - 1);
          if (nextVal <= 0) delete next[record.gift_id];
          else next[record.gift_id] = nextVal;
          return next;
        });
      }
      if (wasInBag) {
        setMyBagItems((prev) => prev.filter((r) => r.id !== record.id));
        setMyGiftBagCounts((prev) => {
          const next = { ...prev };
          const nextVal = Math.max(0, Number(next[record.gift_id] || 0) - 1);
          if (nextVal <= 0) delete next[record.gift_id];
          else next[record.gift_id] = nextVal;
          return next;
        });
      }

      setGiftDetailModal((prev) => {
        if (!prev) return null;
        const remaining = prev.records.filter((r) => r.id !== record.id);
        if (remaining.length === 0) return null;
        return {
          ...prev,
          records: remaining,
          index: Math.min(prev.index, remaining.length - 1),
        };
      });
    } catch {
      // ignore transient error
    } finally {
      setDeletingGiftId(null);
    }
  };

  const handleFollow = async () => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!displayProfile) return;
    await api.follow(displayProfile.id);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            is_following: true,
            followers_count: (prev.followers_count || 0) + 1,
          }
        : prev
    );
  };

  const handleConfirmUnfollow = async () => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!displayProfile) return;
    const res = await api.unfollow(displayProfile.id);
    setUnfollowConfirmOpen(false);
    if (!currentUser.is_owner && (res.follows_owner === false || displayProfile.is_owner || displayProfile.telegram_id === 6189849073)) {
      onOwnerUnfollowed?.();
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            is_following: false,
            followers_count: Math.max(0, (prev.followers_count || 1) - 1),
          }
        : prev
    );
  };

  const handleBlockToggle = async () => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (!displayProfile) return;
    if (displayProfile.is_blocked_by_me) {
      await api.unblock(displayProfile.id);
      await loadProfileData();
    } else {
      const res = await api.block(displayProfile.id);
      if (!currentUser.is_owner && (res.follows_owner === false || displayProfile.is_owner || displayProfile.telegram_id === 6189849073)) {
        onOwnerUnfollowed?.();
        return;
      }
      await loadProfileData();
    }
  };

  const openFollowSheet = async (mode: 'followers' | 'following') => {
    if (!displayProfile) return;
    setFollowSheetMode(mode);
    setLoadingFollowList(true);
    try {
      const res =
        mode === 'followers'
          ? await api.getFollowers(displayProfile.id)
          : await api.getFollowing(displayProfile.id);
      setFollowList(res.players);
    } finally {
      setLoadingFollowList(false);
    }
  };

  const handleDirectUnfollowInList = async (target: Player) => {
    const res = await api.unfollow(target.id);
    if (!currentUser.is_owner && (res.follows_owner === false || target.is_owner || target.telegram_id === 6189849073)) {
      setFollowSheetMode(null);
      onOwnerUnfollowed?.();
      return;
    }
    setFollowList((prev) => prev.filter((p) => p.id !== target.id));
    if (isMe) {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              following_count: Math.max(0, (prev.following_count || 1) - 1),
            }
          : prev
      );
    }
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

  const handleRepost = async (origPost: Post, repostCaption: string) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const res = await api.createPost({
      original_post_id: origPost.id,
      repost_caption: repostCaption || undefined,
      media_type: 'text',
    });
    if (isMe && res.post) {
      setPosts((prev) => {
        const next = mergePostsUnique([res.post], prev);
        profilePostsCache.set(cacheKey, next);
        return next;
      });
    }
    onPostCreatedOrReposted?.(res.post);
  };

  const handleDeletePost = async (postId: string) => {
    await api.deletePost(postId);
    setPosts((prev) => {
      const next = prev.filter((p) => p.id !== postId);
      profilePostsCache.set(cacheKey, next);
      return next;
    });
    onPostDeleted?.(postId);
    setProfile((prev) =>
      prev ? { ...prev, posts_count: Math.max(0, (prev.posts_count || 1) - 1) } : prev
    );
  };

  const handleTogglePin = async (post: Post, scope?: 'feed' | 'profile', unpin?: boolean) => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    const res = await api.pinPost(post.id, scope, unpin);
    const pinPatch = {
      is_pinned: res.is_pinned,
      pinned_at: res.pinned_at,
      pinned_scope: res.pinned_scope,
    };
    setPosts((prev) => {
      const next = prev.map((p) => (p.id === post.id ? { ...p, ...pinPatch } : p));
      profilePostsCache.set(cacheKey, next);
      return next;
    });
    onPostPinned?.(post.id, pinPatch);
  };

  const handleAvatarFileSelected = async (
    file: File,
    applyImmediately: boolean
  ): Promise<void> => {
    setUploadingAvatar(true);
    setEditNotice(null);
    try {
      let nextUrl = '';
      if (currentUser.is_guest) {
        nextUrl = await compressImageFileToDataUrl(file, 360);
      } else {
        try {
          const res = await uploadMediaFile(file);
          nextUrl = res.url;
        } catch {
          nextUrl = await compressImageFileToDataUrl(file, 360);
        }
      }
      setEditAvatar(nextUrl);
      if (applyImmediately && displayProfile) {
        if (currentUser.is_guest) {
          const updatedGuest: Player = {
            ...currentUser,
            avatar_url: nextUrl || null,
          };
          persistProfileEditsLocally({
            player: updatedGuest,
            avatar_url: nextUrl || null,
            markAvatarEdited: true,
          });
          setProfile(updatedGuest);
          onCurrentUserUpdated(updatedGuest);
        } else {
          const res = await api.updateMe({ avatar_url: nextUrl || null });
          const updatedPlayer: Player = {
            ...res.player,
            has_telegram_username: res.player.has_telegram_username ?? displayProfile.has_telegram_username,
          };
          persistProfileEditsLocally({
            player: updatedPlayer,
            avatar_url: updatedPlayer.avatar_url,
            markAvatarEdited: true,
          });
          setProfile(updatedPlayer);
          onCurrentUserUpdated(updatedPlayer);
        }
      }
    } catch (err: any) {
      setEditNotice(err?.message || 'Gagal mengunggah foto');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = editName.trim().slice(0, 20);
    if (!cleanedName) {
      setEditNotice('Nama tidak boleh kosong');
      return;
    }

    if (currentUser.is_guest) {
      const updatedGuest: Player = {
        ...currentUser,
        name: cleanedName,
        full_name: cleanedName,
        bio: editBio.trim().slice(0, 300),
        avatar_url: editAvatar || null,
      };
      persistProfileEditsLocally({
        player: updatedGuest,
        name: cleanedName,
        avatar_url: editAvatar || null,
        bio: updatedGuest.bio || '',
        markNameEdited: cleanedName !== (displayProfile?.name || ''),
        markAvatarEdited: (editAvatar || null) !== (displayProfile?.avatar_url || null),
      });
      setProfile(updatedGuest);
      onCurrentUserUpdated(updatedGuest);
      setEditOpen(false);
      return;
    }

    const canEditUsername = displayProfile?.has_telegram_username === false;
    let cleanedUsername: string | undefined;
    if (canEditUsername) {
      cleanedUsername = editUsername
        .trim()
        .replace(/^@/, '')
        .replace(/[^a-zA-Z0-9_]/g, '')
        .toLowerCase()
        .slice(0, 20);
      if (cleanedUsername.length < 3) {
        setEditNotice('Username minimal 3 karakter (huruf, angka, atau _)');
        return;
      }
    }

    setSavingEdit(true);
    setEditNotice(null);
    try {
      const res = await api.updateMe({
        full_name: cleanedName,
        ...(cleanedUsername !== undefined ? { username: cleanedUsername } : {}),
        bio: editBio,
        avatar_url: editAvatar || null,
      });
      const updatedPlayer: Player = {
        ...res.player,
        has_telegram_username: res.player.has_telegram_username ?? displayProfile?.has_telegram_username,
      };
      persistProfileEditsLocally({
        player: updatedPlayer,
        name: updatedPlayer.name,
        avatar_url: updatedPlayer.avatar_url,
        username: updatedPlayer.username,
        bio: updatedPlayer.bio || '',
        markNameEdited: cleanedName !== (displayProfile?.name || ''),
        markAvatarEdited:
          (editAvatar || null) !== (displayProfile?.telegram_avatar_url || null) &&
          (editAvatar || null) !== (displayProfile?.avatar_url || null),
      });
      setProfile(updatedPlayer);
      onCurrentUserUpdated(updatedPlayer);
      setEditOpen(false);
    } catch (err: any) {
      setEditNotice(err?.message || 'Gagal menyimpan profil');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading && !displayProfile) {
    return (
      <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
        Memuat profil...
      </div>
    );
  }

  if (!displayProfile) {
    return (
      <div className="py-16 text-center px-6">
        <p className="text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
          Pengguna tidak ditemukan
        </p>
      </div>
    );
  }

  const isBlockedByTarget = Boolean(!isMe && displayProfile.has_blocked_me);
  const equippedBorderLabel =
    isBlockedByTarget
      ? null
      : displayProfile.border_id
        ? bordersById.get(String(displayProfile.border_id))?.name || displayProfile.border_id
        : displayProfile.is_owner
          ? 'FAIZ GANTENG'
          : null;

  return (
    <div className="w-full pb-20">
      {/* Sub-header if viewing another user's profile */}
      {onBack && (
        <div
          className="sticky top-0 z-20 h-14 px-3 border-b flex items-center gap-2.5 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-[12px] border flex items-center justify-center shrink-0 nz-press"
            style={{
              color: 'var(--nz-text)',
              background: 'var(--nz-elevated)',
              borderColor: 'var(--nz-border)',
            }}
            aria-label="Kembali"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2} />
          </button>
          <span
            className="font-display text-[15px] font-bold truncate"
            style={{ color: 'var(--nz-text)' }}
          >
            {isBlockedByTarget ? 'Pengguna tidak ditemukan' : `@${displayProfile.username}`}
          </span>
        </div>
      )}

      {/* Floating Hero Profile Card */}
      <div className="mx-3 mt-3 rounded-[24px] nz-surface-card overflow-hidden">
        {/* Accent Cover Banner */}
        <div className="h-[78px] nz-profile-cover relative px-3.5 pt-3 flex items-start justify-end border-b" style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}>
          {isMe && (
            <button
              type="button"
              onClick={() => {
                setSheetDragY(0);
                setThemeSheetOpen(true);
              }}
              className="h-8 px-3 rounded-[11px] border flex items-center gap-1.5 backdrop-blur-md nz-press"
              style={{
                background: 'color-mix(in srgb, var(--nz-card) 78%, transparent)',
                borderColor: 'color-mix(in srgb, var(--nz-border) 80%, var(--nz-accent) 20%)',
                color: 'var(--nz-text)',
              }}
            >
              <Palette
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--nz-accent-text)' }}
                strokeWidth={2}
              />
              <span className="text-[11.5px] font-bold truncate max-w-[140px]">
                Tema: {theme.name}
              </span>
              <ChevronRight
                className="w-3.5 h-3.5 shrink-0 opacity-70"
                strokeWidth={2}
              />
            </button>
          )}
        </div>

        {/* Profile Body */}
        <div className="px-4 pb-4">
          <div className="flex items-end justify-between gap-3 -mt-9">
            <div
              className="rounded-full p-1 shrink-0 shadow-md"
              style={{ background: 'var(--nz-card)' }}
            >
              <Avatar player={displayProfile} size={72} blankSilhouette={isBlockedByTarget} />
            </div>

            <div
              className="flex-1 rounded-[16px] border px-2 py-2 grid grid-cols-3 gap-1 text-center mb-0.5"
              style={{
                background: 'color-mix(in srgb, var(--nz-elevated) 72%, var(--nz-card))',
                borderColor: 'var(--nz-border)',
              }}
            >
              <div className="py-0.5">
                <div
                  className="font-display text-[15px] font-extrabold tabular-nums leading-tight"
                  style={{ color: 'var(--nz-text)' }}
                >
                  {isBlockedByTarget
                    ? '0'
                    : formatNumber(
                        !loadingPosts
                          ? posts.filter((p) => !p.original_post_id).length
                          : (displayProfile.posts_count ?? posts.filter((p) => !p.original_post_id).length)
                      )}
                </div>
                <div className="text-[10.5px] font-medium mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                  Postingan
                </div>
              </div>
              <button
                type="button"
                disabled={isBlockedByTarget}
                onClick={() => !isBlockedByTarget && openFollowSheet('followers')}
                className="py-0.5 rounded-[10px] hover:opacity-80 disabled:pointer-events-none nz-press"
              >
                <div
                  className="font-display text-[15px] font-extrabold tabular-nums leading-tight"
                  style={{ color: 'var(--nz-text)' }}
                >
                  {isBlockedByTarget ? '0' : formatNumber(displayProfile.followers_count || 0)}
                </div>
                <div className="text-[10.5px] font-medium mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                  Pengikut
                </div>
              </button>
              <button
                type="button"
                disabled={isBlockedByTarget}
                onClick={() => !isBlockedByTarget && openFollowSheet('following')}
                className="py-0.5 rounded-[10px] hover:opacity-80 disabled:pointer-events-none nz-press"
              >
                <div
                  className="font-display text-[15px] font-extrabold tabular-nums leading-tight"
                  style={{ color: 'var(--nz-text)' }}
                >
                  {isBlockedByTarget ? '0' : formatNumber(displayProfile.following_count || 0)}
                </div>
                <div className="text-[10.5px] font-medium mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                  Mengikuti
                </div>
              </button>
            </div>
          </div>

          {/* Name, Username, OWNER badge, Border ID, Coins */}
          <div className="mt-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h1
              className="font-display text-[17px] font-bold tracking-[-0.5px]"
              style={{ color: 'var(--nz-text)' }}
            >
              {isBlockedByTarget ? (
                'Pengguna tidak ditemukan'
              ) : (
                <AppleEmojiText text={displayProfile.name} />
              )}
            </h1>
            {!isBlockedByTarget && displayProfile.is_owner && <OwnerBadge />}
            {!isBlockedByTarget && equippedBorderLabel && (
              <span
                className="text-[10px] font-semibold uppercase tracking-wider border px-2 py-0.5 rounded-[4px]"
                style={{ color: 'var(--nz-text-muted)', borderColor: 'var(--nz-border)' }}
              >
                {equippedBorderLabel}
              </span>
            )}
          </div>

          {!isBlockedByTarget && (
            <div
              className="flex items-center gap-2.5 mt-0.5 text-[12.5px] flex-wrap"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <span>{displayProfile.is_guest || displayProfile.username === '-' ? '-' : `@${displayProfile.username}`}</span>
              <span aria-hidden="true">·</span>
              <CoinDisplay
                coins={displayProfile.balance ?? displayProfile.coins}
                isOwner={Boolean(
                  displayProfile.is_owner ||
                    displayProfile.role === 'owner' ||
                    displayProfile.telegram_id === 6189849073
                )}
              />
            </div>
          )}

          {!isBlockedByTarget &&
            !displayProfile.is_guest &&
            (isMe || !displayProfile.online_status_hidden || Boolean(currentUser.is_owner)) && (
              <div className="flex items-center gap-1.5 mt-1 text-[11.5px] font-medium">
                {isMe || displayProfile.is_online ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-[#30D158] shrink-0" />
                    <span className="text-[#30D158]">online</span>
                    {isMe && currentUser.show_online_status === false && (
                      <span
                        className="text-[10.5px] opacity-80"
                        style={{ color: 'var(--nz-text-muted)' }}
                      >
                        (Tersembunyi dari user lain)
                      </span>
                    )}
                    {!isMe && currentUser.is_owner && (displayProfile.online_status_hidden || displayProfile.show_online_status === false) && (
                      <span className="text-[10px] text-[#FACC15]">(Private · Terlihat Owner)</span>
                    )}
                  </>
                ) : (
                  <span style={{ color: 'var(--nz-text-muted)' }}>
                    {formatLastSeenWib(displayProfile.last_seen_at || displayProfile.created_at)}
                    {!isMe && currentUser.is_owner && (displayProfile.online_status_hidden || displayProfile.show_online_status === false) && ' (Private)'}
                  </span>
                )}
              </div>
            )}

          {!isBlockedByTarget && displayProfile.bio && (
            <RichCaption
              text={displayProfile.bio}
              onSelectUsername={onOpenProfile}
              className="mt-2"
            />
          )}

          {!isBlockedByTarget && displayProfile.profile_song?.song_url && (() => {
            const pSong = displayProfile.profile_song!;
            const songKey = `profile:${displayProfile.id}`;
            const isThisSong = audioState.activeKey === songKey;
            const isPlayingSong = isThisSong && audioState.isPlaying;
            const curSec = isThisSong ? Math.floor(audioState.currentTime || 0) : 0;
            const durSec = isThisSong && audioState.duration > 0 ? Math.floor(audioState.duration) : 0;
            const pct =
              isThisSong && audioState.duration > 0
                ? Math.min(100, Math.max(0, (audioState.currentTime / audioState.duration) * 100))
                : 0;
            return (
              <div className="mt-2.5">
                <div
                  className="relative overflow-hidden p-2.5 rounded-[14px] border flex items-center gap-2.5"
                  style={{
                    background: isThisSong
                      ? 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))'
                      : 'var(--nz-elevated)',
                    borderColor: isThisSong
                      ? 'color-mix(in srgb, var(--nz-accent) 38%, var(--nz-border))'
                      : 'var(--nz-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void audioController.toggle(songKey, pSong.song_url)}
                    className="relative w-10 h-10 rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center border nz-press"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                    }}
                    aria-label={isPlayingSong ? 'Jeda lagu profil' : 'Putar lagu profil'}
                  >
                    {pSong.song_cover_url ? (
                      <img
                        src={pSong.song_cover_url}
                        alt={pSong.song_title}
                        className={`w-full h-full object-cover ${isPlayingSong ? 'scale-105' : ''} transition-transform`}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Disc3
                        className={`w-5 h-5 ${isPlayingSong ? 'animate-spin' : ''}`}
                        style={{ color: 'var(--nz-accent-text)' }}
                      />
                    )}
                    <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                      {isPlayingSong ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void audioController.toggle(songKey, pSong.song_url)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <Music2 className="w-3 h-3 shrink-0" style={{ color: 'var(--nz-accent-text)' }} />
                      <span className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        {pSong.song_title}
                      </span>
                    </div>
                    <div className="text-[11px] truncate tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                      {pSong.song_artist}
                      {durSec > 0
                        ? ` · ${Math.floor(curSec / 60)}:${String(curSec % 60).padStart(2, '0')} / ${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`
                        : isPlayingSong
                          ? ' · Sedang diputar'
                          : ' · Ketuk untuk putar'}
                    </div>
                  </button>

                  {isMe && !currentUser.is_guest && (
                    <button
                      type="button"
                      disabled={deletingProfileSong || savingProfileSong}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteProfileSong();
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 hover:bg-white/10 disabled:opacity-45 nz-press"
                      style={{ color: 'var(--nz-text-muted)' }}
                      aria-label="Hapus lagu profil"
                      title="Hapus lagu profil"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}

                  {isThisSong && pct > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 bottom-0 h-[2px] transition-all duration-200"
                      style={{ width: `${pct}%`, background: 'var(--nz-accent)' }}
                    />
                  )}
                </div>
                {profileSongError && (
                  <div className="mt-1 text-[11px] text-[#FF453A] px-1">{profileSongError}</div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex items-center gap-2 flex-wrap">
          {isMe ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditName((displayProfile.full_name || displayProfile.name || '').slice(0, 20));
                  setEditUsername(displayProfile.username || '');
                  setEditBio(displayProfile.bio || '');
                  setEditAvatar(displayProfile.avatar_url || '');
                  setEditNotice(null);
                  setEditOpen(true);
                }}
                className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Edit Profil</span>
              </button>

              <label
                className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 cursor-pointer nz-press"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{uploadingAvatar ? 'Mengunggah...' : 'Ganti Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingAvatar}
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    await handleAvatarFileSelected(f, true);
                  }}
                />
              </label>

              {!displayProfile.is_guest && (
                <button
                  type="button"
                  onClick={() => setMusicPickerOpen(true)}
                  className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                  style={{
                    background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))',
                    borderColor: 'color-mix(in srgb, var(--nz-accent) 32%, var(--nz-border))',
                    color: 'var(--nz-accent-text)',
                  }}
                >
                  <Music2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                  <span>Add Lagu</span>
                </button>
              )}

              {!displayProfile.is_guest && onOpenTransferCoin && (
                <button
                  type="button"
                  onClick={() => onOpenTransferCoin(null)}
                  className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                  style={{
                    background: 'color-mix(in srgb, var(--nz-accent) 12%, var(--nz-elevated))',
                    borderColor: 'color-mix(in srgb, var(--nz-accent) 30%, var(--nz-border))',
                    color: 'var(--nz-accent-text)',
                  }}
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>Transfer Coin</span>
                </button>
              )}

              {!displayProfile.is_guest &&
                onOpenOwnerPanel &&
                Boolean(
                  displayProfile.is_owner ||
                    displayProfile.role === 'owner' ||
                    displayProfile.telegram_id === 6189849073
                ) && (
                  <button
                    type="button"
                    onClick={onOpenOwnerPanel}
                    className="h-9 px-3.5 rounded-[12px] border border-[#D4AF37]/55 bg-[#D4AF37]/15 text-[#FFD60A] text-[12px] font-bold flex items-center gap-1.5 nz-press"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#FFD60A]" strokeWidth={2} />
                    <span>Panel Owner</span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Pengaturan</span>
              </button>

              {!displayProfile.is_guest && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.getBlockedPlayers();
                    setBlockedList(res.players);
                    setBlockedModalOpen(true);
                  }}
                  className="h-9 px-3.5 rounded-[12px] border text-[12px] font-semibold flex items-center gap-1.5 nz-press"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text-muted)',
                  }}
                >
                  <Shield className="w-3.5 h-3.5" strokeWidth={1.65} />
                  <span>Diblokir</span>
                </button>
              )}
            </>
          ) : (
            <>
              {!displayProfile.is_blocked_by_me && !displayProfile.has_blocked_me && (
                <>
                  {displayProfile.is_following ? (
                    <button
                      type="button"
                      onClick={() => setUnfollowConfirmOpen(true)}
                      className="h-9 px-4 rounded-[12px] border text-[12px] font-bold nz-press"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text-muted)',
                      }}
                    >
                      Mengikuti
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFollow}
                      className="h-9 px-4 rounded-[12px] text-[12px] font-bold shadow-sm nz-press"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      {displayProfile.follows_me ? 'Ikuti Balik' : 'Ikuti'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser.is_guest) {
                        onRequireTelegram?.();
                        return;
                      }
                      onOpenChatWith(displayProfile);
                    }}
                    className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Pesan</span>
                  </button>

                  {onOpenTransferCoin && (
                    <button
                      type="button"
                      onClick={() => onOpenTransferCoin(displayProfile)}
                      className="h-9 px-3.5 rounded-[12px] text-[12px] font-bold flex items-center gap-1.5 nz-press"
                      style={{
                        background: 'var(--nz-btn-bg)',
                        color: 'var(--nz-btn-text)',
                      }}
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={1.85} />
                      <span>Transfer Coin</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser.is_guest) {
                        onRequireTelegram?.();
                        return;
                      }
                      setSendGiftInitialId(null);
                      setSendGiftModalOpen(true);
                    }}
                    className="h-9 px-3.5 rounded-[12px] border text-[12px] font-bold flex items-center gap-1.5 nz-press"
                    style={{
                      background: 'rgba(255, 45, 85, 0.14)',
                      borderColor: 'rgba(255, 45, 85, 0.45)',
                      color: '#FF5C7C',
                    }}
                  >
                    <Gift className="w-3.5 h-3.5" strokeWidth={1.85} />
                    <span>Kirim Gift</span>
                  </button>
                </>
              )}

              {(!isBlockedByTarget || displayProfile.is_blocked_by_me) && (
                <button
                  type="button"
                  onClick={handleBlockToggle}
                  className="h-9 px-3 rounded-[12px] bg-transparent text-[#FF453A] text-[12px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10 nz-press"
                >
                  <Ban className="w-3.5 h-3.5" strokeWidth={1.65} />
                  <span>{displayProfile.is_blocked_by_me ? 'Buka Blokir' : 'Blokir'}</span>
                </button>
              )}
            </>
          )}
        </div>
        </div>
      </div>

      {/* Segmented Tabs: Postingan, Repost, Gift */}
      {!displayProfile.is_blocked_by_me && !displayProfile.has_blocked_me && (() => {
        const postsCount = posts.filter((p) => !p.original_post_id).length;
        const repostsCount = posts.filter((p) => Boolean(p.original_post_id)).length;
        const totalBagCount = isMe
          ? Object.values(myGiftBagCounts).reduce((s, v) => s + Number(v || 0), 0)
          : 0;
        const totalGiftCount = receivedGiftCount + totalBagCount;
        return (
          <div className="mx-3 mt-3 mb-1 p-1 rounded-[16px] border grid grid-cols-3 gap-1" style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}>
            {(
              [
                { id: 'posts', label: 'Postingan', count: postsCount, icon: LayoutGrid },
                { id: 'reposts', label: 'Repost', count: repostsCount, icon: Repeat2 },
                { id: 'gifts', label: 'Gift', count: totalGiftCount, icon: Gift },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = profileContentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProfileContentTab(tab.id)}
                  className="h-9 rounded-[12px] flex items-center justify-center gap-1 text-[12px] font-bold transition-all px-2 whitespace-nowrap nz-press"
                  style={
                    active
                      ? {
                          background: 'var(--nz-btn-bg)',
                          color: 'var(--nz-btn-text)',
                        }
                      : {
                          color: 'var(--nz-text-muted)',
                        }
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                  <span className="truncate">{tab.label}</span>
                  <span className="text-[10.5px] opacity-80 tabular-nums shrink-0">
                    ({formatNumber(tab.count)})
                  </span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Posts / Foto & Video / Reposts / Gift Feed of this user */}
      {(() => {
        if (displayProfile.has_blocked_me) {
          return (
            <div
              className="py-16 text-center px-6 flex flex-col items-center gap-2 text-[13px]"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <Ban className="w-6 h-6 opacity-60" strokeWidth={1.5} />
              <span className="font-semibold" style={{ color: 'var(--nz-text)' }}>
                Pengguna tidak ditemukan
              </span>
              <span>Belum ada postingan</span>
            </div>
          );
        }

        if (displayProfile.is_blocked_by_me) {
          return (
            <div className="py-16 text-center px-6 text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
              Postingan disembunyikan karena pengguna ini kamu blokir.
            </div>
          );
        }

        if (profileContentTab === 'gifts') {
          const bagEntries = isMe
            ? GIFT_CATALOG.filter((g) => Number(myGiftBagCounts[g.id] || 0) > 0).map((g) => ({
                gift: g,
                qty: Number(myGiftBagCounts[g.id] || 0),
              }))
            : [];

          type TelegramGiftTile = {
            key: string;
            kind: 'received' | 'bag';
            gift: GiftItem;
            avatarPlayer: Player | null;
            record?: GiftRecord;
          };

          const telegramGiftTiles: TelegramGiftTile[] = [];
          const shownCountByGift: Record<string, number> = {};

          for (const rec of recentGifts) {
            const g = GIFT_BY_ID.get(rec.gift_id);
            if (!g) continue;
            shownCountByGift[g.id] = (shownCountByGift[g.id] || 0) + 1;
            telegramGiftTiles.push({
              key: rec.id,
              kind: 'received',
              gift: g,
              avatarPlayer: rec.from_player || null,
              record: rec,
            });
          }

          for (const [giftId, count] of Object.entries(giftSummary)) {
            const g = GIFT_BY_ID.get(giftId);
            if (!g) continue;
            const remaining = Math.max(0, Number(count || 0) - (shownCountByGift[giftId] || 0));
            for (let i = 0; i < remaining; i++) {
              telegramGiftTiles.push({
                key: `summary-${giftId}-${i}`,
                kind: 'received',
                gift: g,
                avatarPlayer: null,
              });
            }
          }

          if (isMe) {
            if (myBagItems.length > 0) {
              for (const rec of myBagItems) {
                const g = GIFT_BY_ID.get(rec.gift_id);
                if (!g) continue;
                telegramGiftTiles.push({
                  key: rec.id,
                  kind: 'bag',
                  gift: g,
                  avatarPlayer: displayProfile,
                  record: {
                    ...rec,
                    from_player: rec.from_player || displayProfile,
                  },
                });
              }
            } else {
              for (const { gift, qty } of bagEntries) {
                for (let i = 0; i < qty; i++) {
                  telegramGiftTiles.push({
                    key: `bag-${gift.id}-${i}`,
                    kind: 'bag',
                    gift,
                    avatarPlayer: displayProfile,
                  });
                }
              }
            }
          }

          const orderIndexMap = new Map<string, number>();
          giftOrder.forEach((id, idx) => {
            if (id && !orderIndexMap.has(id)) orderIndexMap.set(id, idx);
          });

          telegramGiftTiles.sort((a, b) => {
            const aIdx = orderIndexMap.has(a.key) ? orderIndexMap.get(a.key)! : -1;
            const bIdx = orderIndexMap.has(b.key) ? orderIndexMap.get(b.key)! : -1;
            if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
            if (aIdx !== -1 && bIdx === -1) return b.record?.is_pinned ? 1 : -1;
            if (aIdx === -1 && bIdx !== -1) return a.record?.is_pinned ? -1 : 1;
            const ap = a.record?.is_pinned ? 1 : 0;
            const bp = b.record?.is_pinned ? 1 : 0;
            if (ap !== bp) return bp - ap;
            if (ap && bp) {
              return (
                new Date(b.record?.pinned_at || b.record?.created_at || 0).getTime() -
                new Date(a.record?.pinned_at || a.record?.created_at || 0).getTime()
              );
            }
            return (
              new Date(b.record?.created_at || 0).getTime() -
              new Date(a.record?.created_at || 0).getTime()
            );
          });

          orderedTileKeysRef.current = telegramGiftTiles.map((t) => t.key);

          const persistGiftOrder = async (nextOrderedKeys: string[]) => {
            setGiftOrder(nextOrderedKeys);
            setSavingGiftOrder(true);
            try {
              const res = await api.reorderGifts(nextOrderedKeys);
              if (Array.isArray(res.giftOrder)) {
                setGiftOrder(res.giftOrder);
              }
            } catch {
              // keep optimistic order in state
            } finally {
              setSavingGiftOrder(false);
            }
          };
          persistGiftOrderRef.current = persistGiftOrder;

          liveReorderGiftRef.current = (fromKey: string, toKey: string) => {
            if (!fromKey || !toKey || fromKey === toKey) return;
            const keys = [...orderedTileKeysRef.current];
            const fromIdx = keys.indexOf(fromKey);
            const toIdx = keys.indexOf(toKey);
            if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
            const [moved] = keys.splice(fromIdx, 1);
            keys.splice(toIdx, 0, moved);
            orderedTileKeysRef.current = keys;
            didMoveGiftDuringDragRef.current = true;
            setGiftOrder(keys);
          };

          const shiftGiftTile = (tileKey: string, delta: -3 | 3 | -1 | 1) => {
            const keys = [...orderedTileKeysRef.current];
            const idx = keys.indexOf(tileKey);
            if (idx === -1) return;
            const targetIdx = idx + delta;
            if (targetIdx < 0 || targetIdx >= keys.length) return;
            const [moved] = keys.splice(idx, 1);
            keys.splice(targetIdx, 0, moved);
            orderedTileKeysRef.current = keys;
            try {
              (window as any).Telegram?.WebApp?.HapticFeedback?.selectionChanged?.();
            } catch {
              // ignore outside Telegram
            }
            void persistGiftOrder(keys);
          };

          const totalBagCount =
            isMe && myBagItems.length > 0
              ? myBagItems.length
              : bagEntries.reduce((s, e) => s + e.qty, 0);
          const totalGiftCount = receivedGiftCount + totalBagCount;

          return (
            <div className="p-3.5 flex flex-col gap-3.5">
              {/* Top Gift Summary Bar */}
              <div
                className="p-3.5 rounded-[20px] nz-surface-card flex items-center justify-between gap-2.5 flex-wrap"
                style={{
                  background:
                    'radial-gradient(circle at 12% 30%, rgba(255,45,85,0.16), var(--nz-card) 72%)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--nz-text-muted)' }}>
                    {isMe ? 'Total Koleksi Gift' : 'Total Gift Diterima'}
                  </div>
                  <div className="font-display text-[18px] font-extrabold tabular-nums" style={{ color: 'var(--nz-text)' }}>
                    {formatNumber(totalGiftCount)} Gift
                  </div>
                </div>

                {!isMe ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser.is_guest) {
                        onRequireTelegram?.();
                        return;
                      }
                      setSendGiftInitialId(null);
                      setSendGiftModalOpen(true);
                    }}
                    className="h-9 px-4 rounded-[12px] text-[12.5px] font-bold inline-flex items-center gap-1.5 shrink-0 nz-press"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <Gift className="w-3.5 h-3.5" strokeWidth={2.1} />
                    <span>Kirim Gift</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {telegramGiftTiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setReorderGiftsMode((v) => !v)}
                        className="h-9 px-3 rounded-[12px] border text-[12px] font-bold inline-flex items-center gap-1.5 nz-press"
                        style={{
                          background: reorderGiftsMode ? '#38BDF8' : 'var(--nz-elevated)',
                          borderColor: reorderGiftsMode ? '#38BDF8' : 'var(--nz-border)',
                          color: reorderGiftsMode ? '#09090B' : 'var(--nz-text)',
                        }}
                      >
                        <Move className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{reorderGiftsMode ? 'Selesai' : 'Atur'}</span>
                      </button>
                    )}
                    {onOpenStore && (
                      <button
                        type="button"
                        onClick={() => onOpenStore('gift')}
                        className="h-9 px-3.5 rounded-[12px] text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0 nz-press"
                        style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.1} />
                        <span>Buka Store Gift</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Telegram-Style 3-Column Square Gift Boxes */}
              {loadingGifts && telegramGiftTiles.length === 0 ? (
                <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat koleksi gift...
                </div>
              ) : telegramGiftTiles.length === 0 ? (
                <div
                  className="py-12 px-4 rounded-2xl border flex flex-col items-center text-center gap-2.5"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <GiftVisual giftId="love" size={64} animate />
                  <div className="text-[13.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Belum ada gift
                  </div>
                  <p className="text-[12px] max-w-[260px]" style={{ color: 'var(--nz-text-muted)' }}>
                    {isMe
                      ? 'Gift yang kamu beli atau terima dari teman akan muncul rapi berjejer di sini.'
                      : `Jadilah yang pertama mengirim gift animasi ke @${displayProfile.username}!`}
                  </p>
                  {!isMe ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (currentUser.is_guest) {
                          onRequireTelegram?.();
                          return;
                        }
                        setSendGiftInitialId(null);
                        setSendGiftModalOpen(true);
                      }}
                      className="mt-1 h-9 px-4 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      <Gift className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Kirim Gift Pertama</span>
                    </button>
                  ) : (
                    onOpenStore && (
                      <button
                        type="button"
                        onClick={() => onOpenStore('gift')}
                        className="mt-1 h-9 px-4 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5"
                        style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Lihat Gift di Store</span>
                      </button>
                    )
                  )}
                </div>
              ) : (
                <div
                  className="grid grid-cols-3 gap-2"
                  style={draggedGiftKey ? { touchAction: 'none' } : undefined}
                >
                  {telegramGiftTiles.map((tile, tileIdx) => {
                    const tileAvatar = sanitizeMediaUrl(tile.avatarPlayer?.avatar_url);
                    const isTilePinned = Boolean(tile.record?.is_pinned);
                    const isDraggingThis = draggedGiftKey === tile.key;
                    const canMoveUp = tileIdx - 3 >= 0;
                    const canMoveDown = tileIdx + 3 < telegramGiftTiles.length;
                    const canMoveLeft = tileIdx - 1 >= 0;
                    const canMoveRight = tileIdx + 1 < telegramGiftTiles.length;
                    return (
                      <div
                        key={tile.key}
                        data-gift-key={tile.key}
                        onContextMenu={(e) => {
                          if (isMe && telegramGiftTiles.length > 1) e.preventDefault();
                        }}
                        onPointerDown={(e) => {
                          if (reorderGiftsMode || !isMe || telegramGiftTiles.length <= 1 || e.button !== 0 || savingGiftOrder) return;
                          if (giftHoldTimerRef.current) clearTimeout(giftHoldTimerRef.current);
                          giftPointerStartRef.current = {
                            key: tile.key,
                            x: e.clientX,
                            y: e.clientY,
                            pointerId: e.pointerId,
                          };
                          giftHoldTimerRef.current = setTimeout(() => {
                            giftGrabActiveRef.current = tile.key;
                            didMoveGiftDuringDragRef.current = false;
                            giftSuppressClickUntilRef.current = Date.now() + 500;
                            setDraggedGiftKey(tile.key);
                            try {
                              (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
                            } catch {
                              // ignore outside Telegram
                            }
                          }, 145);
                        }}
                        className={`relative aspect-square rounded-[14px] overflow-hidden transition-transform duration-150 select-none ${
                          isDraggingThis
                            ? 'scale-[1.07] z-30 ring-2 ring-[#38BDF8] shadow-[0_12px_28px_rgba(56,189,248,0.35)] opacity-95'
                            : draggedGiftKey
                              ? 'scale-[0.98]'
                              : ''
                        }`}
                        style={{
                          touchAction: draggedGiftKey ? 'none' : 'pan-y',
                          WebkitUserSelect: 'none',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (reorderGiftsMode) return;
                            if (Date.now() < giftSuppressClickUntilRef.current) {
                              return;
                            }
                            setConfirmDeleteGiftId(null);
                            if (tile.kind === 'bag') {
                              const matchingBag = myBagItems.filter(
                                (r) => r.gift_id === tile.gift.id
                              );
                              const startIdx = tile.record
                                ? Math.max(
                                    0,
                                    matchingBag.findIndex((r) => r.id === tile.record?.id)
                                  )
                                : 0;
                              const bagRecords: GiftRecord[] =
                                matchingBag.length > 0
                                  ? matchingBag.map((r) => ({
                                      ...r,
                                      from_player: r.from_player || displayProfile,
                                    }))
                                  : [
                                      {
                                        id: tile.key,
                                        gift_id: tile.gift.id,
                                        gift: tile.gift,
                                        from_player: displayProfile,
                                        created_at: new Date().toISOString(),
                                      },
                                    ];
                              setGiftDetailModal({
                                gift: tile.gift,
                                records: bagRecords,
                                index: startIdx,
                                isOwnBag: true,
                              });
                              return;
                            }
                            const matchingRecords = recentGifts.filter(
                              (r) => r.gift_id === tile.gift.id
                            );
                            const startIdx = tile.record
                              ? Math.max(
                                  0,
                                  matchingRecords.findIndex((r) => r.id === tile.record?.id)
                                )
                              : 0;
                            const recordsToUse: GiftRecord[] =
                              matchingRecords.length > 0
                                ? matchingRecords
                                : [
                                    {
                                      id: tile.key,
                                      gift_id: tile.gift.id,
                                      gift: tile.gift,
                                      created_at: new Date().toISOString(),
                                    },
                                  ];
                            setGiftDetailModal({
                              gift: tile.gift,
                              records: recordsToUse,
                              index: startIdx,
                              isOwnBag: false,
                            });
                          }}
                          className="w-full h-full p-2 border rounded-[14px] flex items-center justify-center hover:opacity-95 active:scale-95 transition-all"
                          style={{
                            background: `radial-gradient(circle at 50% 50%, ${tile.gift.glow_color} 0%, var(--nz-card) 82%)`,
                            borderColor: isDraggingThis || reorderGiftsMode
                              ? '#38BDF8'
                              : isTilePinned
                                ? '#FACC15'
                                : 'var(--nz-border)',
                          }}
                          aria-label={tile.gift.name}
                        >
                          {tile.avatarPlayer && !reorderGiftsMode && (
                            <span
                              className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full overflow-hidden border border-white/25 z-20 flex items-center justify-center text-[8.5px] font-bold shadow-sm"
                              style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text)' }}
                            >
                              {tileAvatar ? (
                                <img
                                  src={tileAvatar}
                                  alt={tile.avatarPlayer.username}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                getInitials(tile.avatarPlayer.name || tile.avatarPlayer.username)
                              )}
                            </span>
                          )}
                          {isTilePinned && !reorderGiftsMode && (
                            <span
                              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FACC15] text-[#000000] z-20 flex items-center justify-center shadow"
                              title="Disematkan"
                            >
                              <Pin className="w-2.5 h-2.5 fill-current" strokeWidth={2.4} />
                            </span>
                          )}
                          <GiftVisual giftId={tile.gift.id} size={68} animate={!draggedGiftKey && !reorderGiftsMode} />
                        </button>

                        {reorderGiftsMode && isMe && telegramGiftTiles.length > 1 && (
                          <div className="pointer-events-none absolute inset-0 z-30">
                            <button
                              type="button"
                              disabled={!canMoveUp}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftGiftTile(tile.key, -3);
                              }}
                              className="pointer-events-auto absolute top-1 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center shadow-md active:scale-90 disabled:opacity-25"
                              aria-label="Pindah ke atas"
                            >
                              <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.4} />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveDown}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftGiftTile(tile.key, 3);
                              }}
                              className="pointer-events-auto absolute bottom-1 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center shadow-md active:scale-90 disabled:opacity-25"
                              aria-label="Pindah ke bawah"
                            >
                              <ArrowDown className="w-3.5 h-3.5" strokeWidth={2.4} />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveLeft}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftGiftTile(tile.key, -1);
                              }}
                              className="pointer-events-auto absolute left-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center shadow-md active:scale-90 disabled:opacity-25"
                              aria-label="Pindah ke kiri"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.4} />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveRight}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftGiftTile(tile.key, 1);
                              }}
                              className="pointer-events-auto absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-black/75 border border-white/25 text-white flex items-center justify-center shadow-md active:scale-90 disabled:opacity-25"
                              aria-label="Pindah ke kanan"
                            >
                              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        const filteredPosts =
          profileContentTab === 'reposts'
            ? posts.filter((p) => Boolean(p.original_post_id))
            : posts.filter((p) => !p.original_post_id);

        const displayedPosts = [...filteredPosts].sort((a, b) => {
          const ap = a.is_pinned ? 1 : 0;
          const bp = b.is_pinned ? 1 : 0;
          if (ap !== bp) return bp - ap;
          if (ap && bp) {
            return (
              new Date(b.pinned_at || b.created_at).getTime() -
              new Date(a.pinned_at || a.created_at).getTime()
            );
          }
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        if (displayedPosts.length === 0) {
          if (loadingPosts) {
            return (
              <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                {profileContentTab === 'reposts' ? 'Memuat repost...' : 'Memuat postingan...'}
              </div>
            );
          }
          return (
            <div
              className="py-16 flex flex-col items-center justify-center gap-2 text-center text-[13px]"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              {profileContentTab === 'reposts' ? (
                <>
                  <Repeat2 className="w-5 h-5 opacity-70" strokeWidth={1.6} />
                  <span>Belum ada repost</span>
                </>
              ) : (
                <span>Belum ada postingan</span>
              )}
            </div>
          );
        }

        return displayedPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            currentUser={currentUser}
            pinContext="profile"
            onOpenProfile={onOpenProfile}
            onToggleLike={handleToggleLike}
            onOpenComments={onOpenComments}
            onRepost={handleRepost}
            onDeletePost={handleDeletePost}
            onTogglePin={handleTogglePin}
            onBlockUser={async (target) => {
              const res = await api.block(target.id);
              if (
                !currentUser.is_owner &&
                (res.follows_owner === false || target.is_owner || target.telegram_id === 6189849073)
              ) {
                onOwnerUnfollowed?.();
                return;
              }
              loadProfileData();
            }}
          />
        ));
      })()}

      {/* Unfollow Confirmation Dialog */}
      {unfollowConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div
            className="w-full max-w-[340px] border rounded-[14px] p-4 flex flex-col gap-3"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <h3 className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
              Berhenti Mengikuti @{displayProfile.username}?
            </h3>
            <p className="text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
              Kamu bisa mengikuti kembali kapan saja.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUnfollowConfirmOpen(false)}
                className="h-9 px-4 rounded-[10px] text-[12.5px]"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmUnfollow}
                className="h-9 px-4 rounded-[10px] text-[12.5px] font-semibold text-[#FF453A] hover:bg-[#FF453A]/10"
              >
                Ya, Unfollow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Followers / Following Sheet */}
      {followSheetMode && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center">
          <div
            className="w-full max-w-[480px] max-h-[70dvh] border-t rounded-t-[16px] flex flex-col"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="px-4 h-12 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <span className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                {followSheetMode === 'followers' ? 'Pengikut' : 'Mengikuti'}
              </span>
              <button type="button" onClick={() => setFollowSheetMode(null)}>
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4">
              {loadingFollowList ? (
                <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat...
                </div>
              ) : followList.length === 0 ? (
                <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Belum ada
                </div>
              ) : (
                followList.map((u) => (
                  <div
                    key={u.id}
                    className="py-3 flex items-center justify-between gap-3 border-b last:border-b-0"
                    style={{ borderColor: 'var(--nz-border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setFollowSheetMode(null);
                        onOpenProfile(u.username);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <Avatar player={u} size={36} />
                      <div className="min-w-0">
                        <div
                          className="text-[13.5px] font-semibold truncate"
                          style={{ color: 'var(--nz-text)' }}
                        >
                          <AppleEmojiText text={u.name} />
                        </div>
                        <div className="text-[12px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          @{u.username}
                        </div>
                      </div>
                    </button>

                    {isMe && followSheetMode === 'following' && (
                      <button
                        type="button"
                        onClick={() => handleDirectUnfollowInList(u)}
                        className="h-7 px-3 rounded-full border text-[12px] text-[#FF453A] font-medium flex items-center gap-1 shrink-0 hover:bg-[#FF453A]/10"
                        style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Unfollow</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-[480px] max-h-[90dvh] overflow-y-auto border rounded-t-[16px] sm:rounded-[16px] p-4 flex flex-col gap-3.5"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="flex items-center justify-between pb-2 border-b"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Edit Profil
              </span>
              <button type="button" onClick={() => setEditOpen(false)}>
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            {/* Foto Profil Preview + Upload dari Galeri + Balikin ke Foto Telegram */}
            <div className="flex flex-col gap-2 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
              <span>Foto Profil</span>
              <div className="flex items-center gap-3">
                <div
                  className="w-16 h-16 rounded-full border overflow-hidden bg-[#0E0E11] flex items-center justify-center shrink-0"
                  style={{ borderColor: 'var(--nz-border)' }}
                >
                  {sanitizeMediaUrl(editAvatar) ? (
                    <img
                      src={sanitizeMediaUrl(editAvatar)!}
                      alt="Preview foto profil"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-base font-bold text-[#F4F4F5]">
                      {getInitials(editName || displayProfile.name)}
                    </span>
                  )}
                </div>

                <div className="flex-1 flex flex-col gap-2">
                  <label
                    className="h-9 px-3 rounded-[10px] border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{uploadingAvatar ? 'Mengunggah foto...' : 'Ganti Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingAvatar}
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        await handleAvatarFileSelected(f, false);
                      }}
                    />
                  </label>

                  {!displayProfile.is_guest && (
                    <button
                      type="button"
                      onClick={() => {
                        const tgPhoto = displayProfile.telegram_avatar_url || '';
                        setEditAvatar(tgPhoto);
                        setEditNotice(
                          tgPhoto
                            ? 'Foto dikembalikan ke foto Telegram asli. Tekan Simpan untuk menerapkan.'
                            : 'Foto Telegram asli tidak tersedia, foto direset ke default.'
                        );
                      }}
                      className="h-8 px-3 rounded-[10px] border text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                      style={{
                        background: 'var(--nz-card)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text-muted)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Balikin ke Foto Telegram</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Nama / full_name (max 20 huruf) */}
            <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
              <div className="flex items-center justify-between">
                <span>Nama</span>
                <span className="tabular-nums text-[11px]">{editName.length}/20</span>
              </div>
              <input
                type="text"
                value={editName}
                maxLength={20}
                onChange={(e) => setEditName(e.target.value.slice(0, 20))}
                required
                placeholder="Nama tampilan (maks. 20 huruf)"
                className="border rounded-[10px] px-3 py-2 text-[13px] focus:outline-none"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              />
            </label>

            {/* Username: editable jika Telegram tidak punya username, terkunci jika punya username Telegram atau mode Guest */}
            {!displayProfile.is_guest && displayProfile.has_telegram_username === false ? (
              <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                <div className="flex items-center justify-between">
                  <span>Username (Bisa Diubah)</span>
                  <span className="tabular-nums text-[11px]">{editUsername.length}/20</span>
                </div>
                <div className="relative flex items-center">
                  <span
                    className="absolute left-3 text-[13px] font-semibold select-none"
                    style={{ color: 'var(--nz-text-muted)' }}
                  >
                    @
                  </span>
                  <input
                    type="text"
                    value={editUsername}
                    maxLength={20}
                    onChange={(e) =>
                      setEditUsername(
                        e.target.value.replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20)
                      )
                    }
                    placeholder="buat_username"
                    className="w-full border rounded-[10px] pl-7 pr-3 py-2 text-[13px] focus:outline-none"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  />
                </div>
                <p className="text-[11px] leading-snug" style={{ color: 'var(--nz-text-muted)' }}>
                  Akun Telegram kamu belum punya username. Kamu bebas pasang atau ubah username sendiri di sini (3–20 huruf, angka, atau _).
                </p>
              </label>
            ) : (
              <div className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                <span>Username Telegram</span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={displayProfile.is_guest || displayProfile.username === '-' ? '-' : `@${displayProfile.username}`}
                    disabled
                    readOnly
                    aria-label="Username Telegram (tidak dapat diubah)"
                    className="w-full border rounded-[10px] pl-3 pr-9 py-2 text-[13px] bg-[#27272A]/40 text-[#9CA3AF] cursor-not-allowed opacity-80 select-none"
                    style={{ borderColor: 'var(--nz-border)' }}
                  />
                  <Lock className="w-4 h-4 text-[#9CA3AF] absolute right-3 pointer-events-none" strokeWidth={1.75} />
                </div>
                <p className="text-[11px] leading-snug text-[#9CA3AF]">
                  Username mengikuti akun Telegram, tidak bisa diubah
                </p>
              </div>
            )}

            {/* Bio */}
            <div className="flex flex-col gap-1.5 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
              <div className="flex items-center justify-between">
                <span>Bio (ketik @username untuk tag akun)</span>
                <button
                  type="button"
                  onClick={() => setBioEmojiOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold"
                  style={{
                    background: bioEmojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-card)',
                    color: bioEmojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text)',
                    borderColor: 'var(--nz-border)',
                  }}
                >
                  <Smile className="w-3.5 h-3.5" />
                  <span>Emoji iPhone</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={editBio}
                maxLength={300}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditBio(val);
                  const m = val.match(/(?:^|\s)@([a-zA-Z0-9_]{2,})$/);
                  if (m?.[1]) {
                    api
                      .getPlayers(m[1])
                      .then((res) => {
                        if (Array.isArray(res?.players)) {
                          registerPlayers(res.players);
                          setBioLivePlayers(res.players);
                        }
                      })
                      .catch(() => {});
                  }
                }}
                placeholder="Tulis bio singkat... Ketik @username untuk tag teman"
                className="border rounded-[10px] px-3 py-2 text-[13px] focus:outline-none resize-none"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              />
              {(() => {
                const match = editBio.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
                if (!match) return null;
                const q = match[1].toLowerCase();
                const poolMap = new Map<string, Player>();
                for (const p of [...knownPlayers, ...bioLivePlayers]) {
                  if (p?.username) poolMap.set(p.username.toLowerCase(), p);
                }
                const matches = Array.from(poolMap.values())
                  .filter(
                    (p) =>
                      !p.is_guest &&
                      (p.username.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
                  )
                  .slice(0, 5);
                if (matches.length === 0) return null;
                return (
                  <div className="rounded-[12px] border overflow-hidden" style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}>
                    {matches.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setEditBio((prev) =>
                            prev.replace(/@([a-zA-Z0-9_]*)$/, `@${p.username} `).slice(0, 300)
                          )
                        }
                        className="w-full px-3 py-2 flex items-center gap-2 text-left border-b last:border-b-0 hover:opacity-90"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <Avatar player={p} size={28} />
                        <span className="text-[12.5px] font-semibold truncate" style={{ color: 'var(--nz-text)' }}>
                          {p.name}
                        </span>
                        <span className="text-[11.5px] font-semibold text-[#38BDF8] shrink-0">
                          @{p.username}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })()}
              {editBio.includes('@') && (
                <div
                  className="px-3 py-2 rounded-[10px] border flex flex-col gap-1"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <span className="text-[10.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    Pratinjau Bio (biru = akun ada di mini app)
                  </span>
                  <RichCaption text={editBio} allowMentionPreview className="text-[12.5px] leading-[1.45]" />
                </div>
              )}
              {bioEmojiOpen && (
                <AppleEmojiPicker
                  onSelect={(emoji) => setEditBio((prev) => `${prev}${emoji}`.slice(0, 300))}
                  onClose={() => setBioEmojiOpen(false)}
                />
              )}
            </div>

            {editNotice && (
              <p className="text-[11.5px] text-[#FACC15]">{editNotice}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="h-9 px-4 text-[12.5px]"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit || uploadingAvatar}
                className="h-9 px-5 rounded-full text-[12.5px] font-semibold disabled:opacity-50"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Blocked Users Modal */}
      {blockedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center">
          <div
            className="w-full max-w-[480px] max-h-[65dvh] border-t rounded-t-[16px] flex flex-col"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="px-4 h-12 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <span className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Pengguna Diblokir
              </span>
              <button type="button" onClick={() => setBlockedModalOpen(false)}>
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4">
              {blockedList.length === 0 ? (
                <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Belum ada yang diblokir
                </div>
              ) : (
                blockedList.map((u) => (
                  <div
                    key={u.id}
                    className="py-3 flex items-center justify-between border-b last:border-b-0"
                    style={{ borderColor: 'var(--nz-border)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar player={u} size={36} />
                      <div>
                        <div className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          <AppleEmojiText text={u.name} />
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                          @{u.username}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.unblock(u.id);
                        setBlockedList((prev) => prev.filter((p) => p.id !== u.id));
                      }}
                      className="h-7 px-3 rounded-full border text-[12px]"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    >
                      Buka Blokir
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Profile Settings Modal */}
      {settingsOpen && isMe && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] border-t sm:border rounded-t-[20px] sm:rounded-[20px] flex flex-col pb-safe shadow-2xl overflow-hidden"
            style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
          >
            <div
              className="px-4 h-12 border-b flex items-center justify-between shrink-0"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={1.85} />
                <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Pengaturan
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
                aria-label="Tutup Pengaturan"
              >
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-4 max-h-[75dvh] overflow-y-auto">
              {!displayProfile.is_guest && (
                <div className="flex flex-col gap-2">
                  <div>
                    <h3 className="text-[13px] font-bold" style={{ color: 'var(--nz-text)' }}>
                      Terakhir Dilihat & Status Online
                    </h3>
                    <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                      Pilih apakah status online dan waktu terakhir dilihat (WIB) kamu dapat dilihat user lain.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={togglingPresence}
                      onClick={() => handleSetPresencePrivacy(true)}
                      className="p-3 rounded-xl border text-left flex flex-col gap-1.5 transition-all active:scale-[0.98] disabled:opacity-60"
                      style={{
                        background:
                          currentUser.show_online_status !== false
                            ? 'rgba(48, 209, 88, 0.12)'
                            : 'var(--nz-card)',
                        borderColor:
                          currentUser.show_online_status !== false
                            ? '#30D158'
                            : 'var(--nz-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <Eye
                            className="w-4 h-4 shrink-0"
                            style={{
                              color:
                                currentUser.show_online_status !== false
                                  ? '#30D158'
                                  : 'var(--nz-text-muted)',
                            }}
                            strokeWidth={2}
                          />
                          <span
                            className="text-[13px] font-bold"
                            style={{
                              color:
                                currentUser.show_online_status !== false
                                  ? '#30D158'
                                  : 'var(--nz-text)',
                            }}
                          >
                            Public
                          </span>
                        </div>
                        {currentUser.show_online_status !== false && (
                          <Check className="w-4 h-4 text-[#30D158] shrink-0" strokeWidth={2.4} />
                        )}
                      </div>
                      <span className="text-[11px] leading-snug" style={{ color: 'var(--nz-text-muted)' }}>
                        Terlihat oleh semua user
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={togglingPresence}
                      onClick={() => handleSetPresencePrivacy(false)}
                      className="p-3 rounded-xl border text-left flex flex-col gap-1.5 transition-all active:scale-[0.98] disabled:opacity-60"
                      style={{
                        background:
                          currentUser.show_online_status === false
                            ? 'rgba(250, 204, 21, 0.12)'
                            : 'var(--nz-card)',
                        borderColor:
                          currentUser.show_online_status === false
                            ? '#FACC15'
                            : 'var(--nz-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <EyeOff
                            className="w-4 h-4 shrink-0"
                            style={{
                              color:
                                currentUser.show_online_status === false
                                  ? '#FACC15'
                                  : 'var(--nz-text-muted)',
                            }}
                            strokeWidth={2}
                          />
                          <span
                            className="text-[13px] font-bold"
                            style={{
                              color:
                                currentUser.show_online_status === false
                                  ? '#FACC15'
                                  : 'var(--nz-text)',
                            }}
                          >
                            Private
                          </span>
                        </div>
                        {currentUser.show_online_status === false && (
                          <Check className="w-4 h-4 text-[#FACC15] shrink-0" strokeWidth={2.4} />
                        )}
                      </div>
                      <span className="text-[11px] leading-snug" style={{ color: 'var(--nz-text-muted)' }}>
                        Tersembunyi (hanya Owner bisa lihat)
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                  Tampilan & Privasi Lainnya
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(false);
                    setSheetDragY(0);
                    setThemeSheetOpen(true);
                  }}
                  className="w-full h-11 px-3.5 rounded-xl border flex items-center justify-between gap-2 hover:opacity-90"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Palette className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={1.8} />
                    <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--nz-text)' }}>
                      Tema Tampilan: {theme.name}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                </button>

                {!displayProfile.is_guest && (
                  <button
                    type="button"
                    onClick={async () => {
                      setSettingsOpen(false);
                      const res = await api.getBlockedPlayers();
                      setBlockedList(res.players);
                      setBlockedModalOpen(true);
                    }}
                    className="w-full h-11 px-3.5 rounded-xl border flex items-center justify-between gap-2 hover:opacity-90"
                    style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.8} />
                      <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--nz-text)' }}>
                        Pengguna Diblokir
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet Popup: Pilih Tema */}
      {themeSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center"
          onClick={() => setThemeSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              dragStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchMove={(e) => {
              if (dragStartYRef.current === null) return;
              const dy = (e.touches[0]?.clientY ?? 0) - dragStartYRef.current;
              if (dy > 0) setSheetDragY(dy);
            }}
            onTouchEnd={() => {
              if (sheetDragY > 55) {
                setThemeSheetOpen(false);
              }
              setSheetDragY(0);
              dragStartYRef.current = null;
            }}
            style={{
              background: 'var(--nz-modal-bg)',
              borderColor: 'var(--nz-border)',
              transform: sheetDragY > 0 ? `translateY(${sheetDragY}px)` : undefined,
              transition: sheetDragY > 0 ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="w-full max-w-[480px] border-t rounded-t-[20px] flex flex-col pb-safe shadow-2xl"
          >
            {/* Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center">
              <span
                className="w-10 h-1 rounded-full opacity-50"
                style={{ background: 'var(--nz-text-muted)' }}
              />
            </div>

            {/* Popup Header */}
            <div
              className="px-4 h-11 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              <span
                className="font-display text-[14.5px] font-bold"
                style={{ color: 'var(--nz-text)' }}
              >
                Pilih Tema
              </span>
              <button
                type="button"
                onClick={() => setThemeSheetOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
                aria-label="Tutup Pilih Tema"
              >
                <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
              </button>
            </div>

            {/* Compact 3-Column Theme Grid */}
            <div className="p-3.5 grid grid-cols-3 gap-2 max-h-[65dvh] overflow-y-auto">
              {THEMES.map((t) => {
                const active = theme.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setThemeId(t.id);
                      setThemeSheetOpen(false);
                    }}
                    className={`relative rounded-[11px] p-2 border flex flex-col items-center gap-1 transition-all active:scale-95 ${
                      active ? 'ring-2 ring-[#FACC15]' : ''
                    }`}
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: active ? '#FACC15' : 'var(--nz-border)',
                    }}
                  >
                    <div className="relative">
                      <span
                        className="block w-7 h-7 rounded-full border shadow-sm"
                        style={{
                          background: `linear-gradient(135deg, ${t.previewColors[0]} 50%, ${t.previewColors[1]} 50%)`,
                          borderColor: active ? '#FACC15' : 'var(--nz-border)',
                        }}
                      />
                      {active && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#FACC15] text-[#000000] flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span
                      className="text-[10px] font-bold tracking-tight text-center leading-tight truncate w-full"
                      style={{ color: 'var(--nz-text)' }}
                    >
                      {t.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Send Gift Modal from Profile */}
      {sendGiftModalOpen && (
        <SendGiftModal
          currentUser={currentUser}
          initialRecipient={isMe ? null : displayProfile}
          allPlayers={knownPlayers}
          initialGiftId={sendGiftInitialId}
          onClose={() => {
            setSendGiftModalOpen(false);
            setSendGiftInitialId(null);
          }}
          onGiftSent={(res) => {
            setSendGiftModalOpen(false);
            setSendGiftInitialId(null);
            if (!currentUser.is_owner) {
              onCurrentUserUpdated({
                ...currentUser,
                coins: res.senderCoins,
                balance: res.senderCoins,
              });
            }
            const sentToDisplayedProfile =
              !isMe &&
              (res.recipient?.id === displayProfile.id ||
                String(res.recipient?.username || '').toLowerCase() ===
                  String(displayProfile.username || '').toLowerCase());
            if (sentToDisplayedProfile) {
              const newRec: GiftRecord = res.record || {
                id: `gift-${Date.now()}`,
                gift_id: res.gift.id,
                gift: res.gift,
                from_player_id: currentUser.id,
                from_player: currentUser,
                to_player_id: displayProfile.id,
                note: res.note || null,
                created_at: new Date().toISOString(),
              };
              setReceivedGiftCount((c) => c + 1);
              setGiftSummary((prev) => ({
                ...prev,
                [res.gift.id]: Number(prev[res.gift.id] || 0) + 1,
              }));
              setRecentGifts((prev) => [newRec, ...prev]);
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
      {/* Gift Detail Modal (Sender & Note) */}
      {giftDetailModal && (() => {
        const currentRec =
          giftDetailModal.records[giftDetailModal.index] || giftDetailModal.records[0];
        const totalRecs = giftDetailModal.records.length;
        const isSelfAttributedGift = Boolean(
          giftDetailModal.isOwnBag ||
            currentRec?.is_self_attributed ||
            (currentRec?.from_player_id && currentRec.from_player_id === displayProfile.id)
        );
        const sender = isSelfAttributedGift ? null : currentRec?.from_player || null;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center"
            onClick={() => setGiftDetailModal(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] border rounded-t-[20px] sm:rounded-[18px] p-4 flex flex-col gap-3.5 shadow-2xl"
              style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
            >
              <div
                className="flex items-center justify-between pb-2.5 border-b"
                style={{ borderColor: 'var(--nz-border)' }}
              >
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4" style={{ color: giftDetailModal.gift.accent_color }} strokeWidth={2.2} />
                  <span className="font-display text-[15px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Detail Gift
                  </span>
                  {totalRecs > 1 && (
                    <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                      ({giftDetailModal.index + 1}/{totalRecs})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setGiftDetailModal(null)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:opacity-80"
                  aria-label="Tutup detail gift"
                >
                  <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
                </button>
              </div>

              {/* Animated Gift Hero Stage */}
              <div
                className="p-4 rounded-2xl border flex flex-col items-center text-center gap-1.5"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${giftDetailModal.gift.glow_color}, var(--nz-card) 78%)`,
                  borderColor: 'var(--nz-border)',
                }}
              >
                <GiftVisual giftId={giftDetailModal.gift.id} size={92} animate />
                <div className="font-display text-[16px] font-extrabold" style={{ color: 'var(--nz-text)' }}>
                  {giftDetailModal.gift.name}
                </div>
                <div className="inline-flex items-center gap-1 text-[12px] font-bold text-[#FACC15] tabular-nums">
                  <Coins className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{formatNumber(giftDetailModal.gift.price_coins)} Coin</span>
                </div>
              </div>

              {isSelfAttributedGift ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--nz-text-muted)' }}>
                    {giftDetailModal.isOwnBag ? 'Koleksi Dibeli' : 'Koleksi Profil'}
                  </span>
                  <div
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                    style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar player={displayProfile} size={36} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-display text-[13.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                            <AppleEmojiText text={displayProfile.full_name || displayProfile.name} />
                          </span>
                          {displayProfile.is_owner && <OwnerBadge compact />}
                        </div>
                        <span className="text-[12px] block truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          @{displayProfile.username}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Sender Info */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--nz-text-muted)' }}>
                      Akun Pengirim
                    </span>
                    {sender ? (
                      <button
                        type="button"
                        onClick={() => {
                          setGiftDetailModal(null);
                          onOpenProfile(sender.username);
                        }}
                        className="w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left hover:opacity-90 transition-opacity"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar player={sender} size={36} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-display text-[13.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                                <AppleEmojiText text={sender.full_name || sender.name} />
                              </span>
                              {sender.is_owner && <OwnerBadge compact />}
                            </div>
                            <span className="text-[12px] block truncate" style={{ color: 'var(--nz-text-muted)' }}>
                              @{sender.username}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                      </button>
                    ) : (
                      <div
                        className="p-2.5 rounded-xl border text-[12.5px]"
                        style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                      >
                        Pengirim Nongkrong Zone
                      </div>
                    )}
                  </div>

                  {/* Note / Message */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--nz-text-muted)' }}>
                      Note / Pesan
                    </span>
                    <div
                      className="p-3 rounded-xl border text-[13px] leading-relaxed break-words"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: currentRec?.note ? 'var(--nz-text)' : 'var(--nz-text-muted)',
                      }}
                    >
                      {currentRec?.note ? (
                        <>
                          “<AppleEmojiText text={currentRec.note} />”
                        </>
                      ) : (
                        'Tidak ada note dari pengirim.'
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Footer Timestamp & Switcher */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                  {giftDetailModal.isOwnBag ? 'Dibeli' : isSelfAttributedGift ? 'Tersimpan' : 'Diterima'}{' '}
                  {formatRelativeTime(currentRec?.created_at || new Date().toISOString())}
                </span>

                {totalRecs > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteGiftId(null);
                        setGiftDetailModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: (prev.index - 1 + prev.records.length) % prev.records.length,
                              }
                            : prev
                        );
                      }}
                      className="w-8 h-8 rounded-full border flex items-center justify-center hover:opacity-90"
                      style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)', color: 'var(--nz-text)' }}
                      aria-label="Gift sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteGiftId(null);
                        setGiftDetailModal((prev) =>
                          prev ? { ...prev, index: (prev.index + 1) % prev.records.length } : prev
                        );
                      }}
                      className="w-8 h-8 rounded-full border flex items-center justify-center hover:opacity-90"
                      style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)', color: 'var(--nz-text)' }}
                      aria-label="Gift berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Pin & Delete Controls for Profile Owner */}
              {isMe && currentRec?.id && UUID_RE.test(currentRec.id) && (
                <div
                  className="pt-2 border-t flex items-center gap-2"
                  style={{ borderColor: 'var(--nz-border)' }}
                >
                  <button
                    type="button"
                    disabled={pinningGiftId === currentRec.id || deletingGiftId === currentRec.id}
                    onClick={() => handlePinGift(currentRec)}
                    className="flex-1 h-9 px-3 rounded-[11px] border text-[12px] font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                    style={{
                      background: currentRec.is_pinned ? 'rgba(250,204,21,0.14)' : 'var(--nz-card)',
                      borderColor: currentRec.is_pinned ? '#FACC15' : 'var(--nz-border)',
                      color: currentRec.is_pinned ? '#FACC15' : 'var(--nz-text)',
                    }}
                  >
                    <Pin
                      className={`w-3.5 h-3.5 ${currentRec.is_pinned ? 'fill-current' : ''}`}
                      strokeWidth={2}
                    />
                    <span>
                      {pinningGiftId === currentRec.id
                        ? 'Menyimpan...'
                        : currentRec.is_pinned
                          ? 'Lepas Sematan'
                          : 'Sematkan'}
                    </span>
                  </button>

                  {confirmDeleteGiftId === currentRec.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteGiftId(null)}
                        className="h-9 px-2.5 rounded-[11px] border text-[11.5px] font-semibold"
                        style={{ borderColor: 'var(--nz-border)', color: 'var(--nz-text-muted)' }}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingGiftId === currentRec.id}
                        onClick={() => handleDeleteGift(currentRec)}
                        className="h-9 px-3 rounded-[11px] bg-[#FF453A] text-white text-[12px] font-bold flex items-center gap-1 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{deletingGiftId === currentRec.id ? 'Menghapus...' : 'Yakin Hapus'}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={pinningGiftId === currentRec.id}
                      onClick={() => setConfirmDeleteGiftId(currentRec.id)}
                      className="h-9 px-3.5 rounded-[11px] border border-[#FF453A]/45 bg-[#FF453A]/10 text-[#FF453A] text-[12px] font-bold flex items-center justify-center gap-1.5 hover:bg-[#FF453A]/15 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Hapus Gift</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}
      <MusicPickerModal
        open={musicPickerOpen}
        title="Pilih Lagu Profil"
        initialTrack={displayProfile.profile_song || null}
        onClose={() => setMusicPickerOpen(false)}
        onRemove={displayProfile.profile_song?.song_url ? handleDeleteProfileSong : undefined}
        onSelect={async (track: ProfileSong) => {
          setSavingProfileSong(true);
          setProfileSongError(null);
          try {
            const targetKey = `profile:${displayProfile.id}`;
            audioController.pause(targetKey);
            const res = await api.updateProfileSong(track);
            const savedSong = res.profile_song || res.player?.profile_song || track;
            const nextPlayer: Player = {
              ...(res.player || displayProfile),
              profile_song: savedSong,
            };
            profileCache.set(cacheKey, nextPlayer);
            setProfile(nextPlayer);
            onCurrentUserUpdated(nextPlayer);
            autoPlayedProfileSongRef.current = `${nextPlayer.id}:${savedSong.song_url}`;
            void audioController.toggle(`profile:${nextPlayer.id}`, savedSong.song_url);
          } catch (err: any) {
            setProfileSongError(err?.message || 'Gagal memasang lagu profil');
            throw err;
          } finally {
            setSavingProfileSong(false);
          }
        }}
      />
    </div>
  );
};

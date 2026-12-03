import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  Gift,
  ImagePlus,
  LayoutGrid,
  Lock,
  MessageCircle,
  Palette,
  Pin,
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
import type { GiftItem, GiftRecord, Player, Post } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { GIFT_BY_ID, GIFT_CATALOG } from '../data/storeCatalog';
import { compressImageFileToDataUrl, persistProfileEditsLocally } from '../services/telegramProfile';
import { useBorders } from '../context/BordersContext';
import { THEMES, useTheme } from '../context/ThemeContext';
import { formatLastSeenWib, formatNumber, formatRelativeTime, getInitials, sanitizeMediaUrl } from '../utils/format';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { GiftVisual } from './GiftVisual';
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
  const [reorderingGifts, setReorderingGifts] = useState(false);
  const [selectedMoveGiftKey, setSelectedMoveGiftKey] = useState<string | null>(null);
  const [savingGiftOrder, setSavingGiftOrder] = useState(false);
  const [draggedGiftKey, setDraggedGiftKey] = useState<string | null>(null);
  const [hoverTargetGiftKey, setHoverTargetGiftKey] = useState<string | null>(null);
  const [togglingPresence, setTogglingPresence] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bioEmojiOpen, setBioEmojiOpen] = useState(false);
  const [sheetDragY, setSheetDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const activeUsernameRef = useRef<string>(cacheKey);
  const authoritativeLoadedKeyRef = useRef<string | null>(null);
  activeUsernameRef.current = cacheKey;

  const giftHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const giftPointerStartRef = useRef<{ key: string; x: number; y: number; pointerId: number } | null>(null);
  const giftGrabActiveRef = useRef<string | null>(null);
  const giftHoverRef = useRef<string | null>(null);
  const giftSuppressClickUntilRef = useRef<number>(0);
  const moveTileOrderRef = useRef<(fromKey: string, toKey: string) => void>(() => {});
  const reorderingGiftsRef = useRef<boolean>(false);
  reorderingGiftsRef.current = reorderingGifts;

  useEffect(() => {
    const clearHoldTimer = () => {
      if (giftHoldTimerRef.current) {
        clearTimeout(giftHoldTimerRef.current);
        giftHoldTimerRef.current = null;
      }
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      const start = giftPointerStartRef.current;
      if (!start || start.pointerId !== e.pointerId) return;

      const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);

      if (!giftGrabActiveRef.current) {
        if (reorderingGiftsRef.current && dist > 9) {
          clearHoldTimer();
          giftGrabActiveRef.current = start.key;
          giftHoverRef.current = start.key;
          giftSuppressClickUntilRef.current = Date.now() + 300;
          setDraggedGiftKey(start.key);
          setSelectedMoveGiftKey(start.key);
          setHoverTargetGiftKey(start.key);
        } else if (dist > 10) {
          clearHoldTimer();
          giftPointerStartRef.current = null;
          return;
        }
      }

      if (giftGrabActiveRef.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-gift-key]') as HTMLElement | null;
        const targetKey = el?.getAttribute('data-gift-key') || null;
        if (targetKey && targetKey !== giftHoverRef.current) {
          giftHoverRef.current = targetKey;
          setHoverTargetGiftKey(targetKey);
        } else if (!targetKey && giftHoverRef.current !== null) {
          giftHoverRef.current = null;
          setHoverTargetGiftKey(null);
        }
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      const start = giftPointerStartRef.current;
      if (start && start.pointerId !== e.pointerId) return;
      clearHoldTimer();
      const grabbed = giftGrabActiveRef.current;
      const hovered = giftHoverRef.current;
      giftPointerStartRef.current = null;
      giftGrabActiveRef.current = null;
      giftHoverRef.current = null;
      setDraggedGiftKey(null);
      setHoverTargetGiftKey(null);

      if (grabbed && hovered && hovered !== grabbed) {
        giftSuppressClickUntilRef.current = Date.now() + 300;
        moveTileOrderRef.current(grabbed, hovered);
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      clearHoldTimer();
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
    setReorderingGifts(false);
    setSelectedMoveGiftKey(null);
    setDraggedGiftKey(null);
    setHoverTargetGiftKey(null);
    giftGrabActiveRef.current = null;
    giftHoverRef.current = null;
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
          className="h-11 px-2 border-b flex items-center gap-2"
          style={{ borderColor: 'var(--nz-border)', background: 'var(--nz-header-bg)' }}
        >
          <button
            type="button"
            onClick={onBack}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center"
            style={{ color: 'var(--nz-text)' }}
            aria-label="Kembali"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
          </button>
          <span
            className="font-display text-[15px] font-bold truncate"
            style={{ color: 'var(--nz-text)' }}
          >
            {isBlockedByTarget ? 'Pengguna tidak ditemukan' : `@${displayProfile.username}`}
          </span>
        </div>
      )}

      {/* Compact Tema Bar at top of own profile */}
      {isMe && (
        <div className="px-4 pt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setSheetDragY(0);
              setThemeSheetOpen(true);
            }}
            className="w-full h-10 px-3.5 rounded-[12px] border flex items-center justify-between gap-2 hover:opacity-90 active:scale-[0.99] transition-all"
            style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Palette
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--nz-accent-text)' }}
                strokeWidth={1.75}
              />
              <span
                className="text-[12.5px] font-semibold truncate"
                style={{ color: 'var(--nz-text)' }}
              >
                Tema: {theme.name}
              </span>
            </div>
            <ChevronRight
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--nz-text-muted)' }}
              strokeWidth={1.75}
            />
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="px-4 pt-5 pb-4 border-b" style={{ borderColor: 'var(--nz-border)' }}>
        <div className="flex items-start justify-between gap-4">
          <Avatar player={displayProfile} size={72} blankSilhouette={isBlockedByTarget} />

          <div className="flex-1 grid grid-cols-3 gap-2 pt-2 text-center">
            <div>
              <div
                className="font-display text-[15px] font-bold tabular-nums"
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
              <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                Postingan
              </div>
            </div>
            <button
              type="button"
              disabled={isBlockedByTarget}
              onClick={() => !isBlockedByTarget && openFollowSheet('followers')}
              className="hover:opacity-80 disabled:pointer-events-none"
            >
              <div
                className="font-display text-[15px] font-bold tabular-nums"
                style={{ color: 'var(--nz-text)' }}
              >
                {isBlockedByTarget ? '0' : formatNumber(displayProfile.followers_count || 0)}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                Pengikut
              </div>
            </button>
            <button
              type="button"
              disabled={isBlockedByTarget}
              onClick={() => !isBlockedByTarget && openFollowSheet('following')}
              className="hover:opacity-80 disabled:pointer-events-none"
            >
              <div
                className="font-display text-[15px] font-bold tabular-nums"
                style={{ color: 'var(--nz-text)' }}
              >
                {isBlockedByTarget ? '0' : formatNumber(displayProfile.following_count || 0)}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                Mengikuti
              </div>
            </button>
          </div>
        </div>

        {/* Name, Username, OWNER badge, Border ID, Coins */}
        <div className="mt-3.5">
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
              {isMe && !displayProfile.is_guest && onOpenTransferCoin && (
                <button
                  type="button"
                  onClick={() => onOpenTransferCoin(null)}
                  className="h-6 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 active:scale-[0.98] transition-all"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Send className="w-3 h-3" strokeWidth={2} />
                  <span>Transfer Coin</span>
                </button>
              )}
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
                className="h-8 px-3.5 rounded-full border text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
                style={{
                  background: 'var(--nz-card)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Edit Profil</span>
              </button>

              <label
                className="h-8 px-3.5 rounded-full border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                style={{
                  background: 'var(--nz-card)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.5} />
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

              {!displayProfile.is_guest && onOpenTransferCoin && (
                <button
                  type="button"
                  onClick={() => onOpenTransferCoin(null)}
                  className="h-8 px-3.5 rounded-full border text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-accent-text)',
                  }}
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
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
                    className="h-8 px-3.5 rounded-full border border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#FFD60A] text-[12px] font-bold flex items-center gap-1.5 hover:opacity-90"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#FFD60A]" strokeWidth={2} />
                    <span>Panel Owner</span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="h-8 px-3.5 rounded-full border text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
                style={{
                  background: 'var(--nz-card)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.6} />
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
                  className="h-8 px-3.5 rounded-full border text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text-muted)',
                  }}
                >
                  <Shield className="w-3.5 h-3.5" strokeWidth={1.5} />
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
                      className="h-[28px] px-[14px] rounded-full border text-[12px] font-semibold transition-colors"
                      style={{
                        background: 'var(--nz-card)',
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
                      className="h-[28px] px-[14px] rounded-full text-[12px] font-semibold hover:opacity-90 transition-opacity"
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
                    className="h-[28px] px-[14px] rounded-full border text-[12px] font-semibold flex items-center gap-1.5"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Pesan</span>
                  </button>

                  {onOpenTransferCoin && (
                    <button
                      type="button"
                      onClick={() => onOpenTransferCoin(displayProfile)}
                      className="h-[28px] px-[14px] rounded-full text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
                      style={{
                        background: 'var(--nz-btn-bg)',
                        color: 'var(--nz-btn-text)',
                      }}
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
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
                    className="h-[28px] px-[14px] rounded-full border text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90"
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
                  className="h-[28px] px-[12px] rounded-full bg-transparent text-[#FF453A] text-[12px] font-semibold flex items-center gap-1 hover:bg-[#FF453A]/10"
                >
                  <Ban className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{displayProfile.is_blocked_by_me ? 'Buka Blokir' : 'Blokir'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs: Postingan, Repost, Gift */}
      {!displayProfile.is_blocked_by_me && !displayProfile.has_blocked_me && (() => {
        const postsCount = posts.filter((p) => !p.original_post_id).length;
        const repostsCount = posts.filter((p) => Boolean(p.original_post_id)).length;
        const totalBagCount = isMe
          ? Object.values(myGiftBagCounts).reduce((s, v) => s + Number(v || 0), 0)
          : 0;
        const totalGiftCount = receivedGiftCount + totalBagCount;
        return (
          <div className="grid grid-cols-3 border-b" style={{ borderColor: 'var(--nz-border)' }}>
            <button
              type="button"
              onClick={() => setProfileContentTab('posts')}
              className="h-11 flex items-center justify-center gap-1 text-[12px] font-semibold relative transition-colors px-2 whitespace-nowrap"
              style={{
                color: profileContentTab === 'posts' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
              }}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Postingan</span>
              <span className="text-[10.5px] opacity-75 tabular-nums shrink-0">
                ({formatNumber(postsCount)})
              </span>
              {profileContentTab === 'posts' && (
                <span
                  className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full"
                  style={{ background: 'var(--nz-btn-bg)' }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileContentTab('reposts')}
              className="h-11 flex items-center justify-center gap-1 text-[12px] font-semibold relative transition-colors px-2 whitespace-nowrap"
              style={{
                color: profileContentTab === 'reposts' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
              }}
            >
              <Repeat2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Repost</span>
              <span className="text-[10.5px] opacity-75 tabular-nums shrink-0">
                ({formatNumber(repostsCount)})
              </span>
              {profileContentTab === 'reposts' && (
                <span
                  className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full"
                  style={{ background: 'var(--nz-btn-bg)' }}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileContentTab('gifts')}
              className="h-11 flex items-center justify-center gap-1 text-[12px] font-semibold relative transition-colors px-2 whitespace-nowrap"
              style={{
                color: profileContentTab === 'gifts' ? 'var(--nz-text)' : 'var(--nz-text-muted)',
              }}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Gift</span>
              <span className="text-[10.5px] opacity-75 tabular-nums shrink-0">
                ({formatNumber(totalGiftCount)})
              </span>
              {profileContentTab === 'gifts' && (
                <span
                  className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full"
                  style={{ background: 'var(--nz-btn-bg)' }}
                />
              )}
            </button>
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

          const moveTileOrder = (fromKey: string, toKey: string) => {
            if (!fromKey || !toKey || fromKey === toKey) return;
            const keys = telegramGiftTiles.map((t) => t.key);
            const fromIdx = keys.indexOf(fromKey);
            const toIdx = keys.indexOf(toKey);
            if (fromIdx === -1 || toIdx === -1) return;
            const next = [...keys];
            const [moved] = next.splice(fromIdx, 1);
            next.splice(toIdx, 0, moved);
            setSelectedMoveGiftKey(null);
            setDraggedGiftKey(null);
            setHoverTargetGiftKey(null);
            void persistGiftOrder(next);
          };
          moveTileOrderRef.current = moveTileOrder;

          const shiftTileOrder = (key: string, delta: -1 | 1) => {
            const keys = telegramGiftTiles.map((t) => t.key);
            const idx = keys.indexOf(key);
            const targetIdx = idx + delta;
            if (idx === -1 || targetIdx < 0 || targetIdx >= keys.length) return;
            const next = [...keys];
            const [moved] = next.splice(idx, 1);
            next.splice(targetIdx, 0, moved);
            void persistGiftOrder(next);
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
                className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                style={{
                  background:
                    'radial-gradient(circle at 12% 30%, rgba(255,45,85,0.16), var(--nz-card) 72%)',
                  borderColor: 'var(--nz-border)',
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
                    className="h-9 px-4 rounded-full text-[12.5px] font-bold inline-flex items-center gap-1.5 shrink-0 hover:opacity-90 active:scale-95"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <Gift className="w-3.5 h-3.5" strokeWidth={2.1} />
                    <span>Kirim Gift</span>
                  </button>
                ) : (
                  onOpenStore && (
                    <button
                      type="button"
                      onClick={() => onOpenStore('gift')}
                      className="h-9 px-3.5 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0 hover:opacity-90 active:scale-95"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.1} />
                      <span>Buka Store Gift</span>
                    </button>
                  )
                )}
              </div>

              {isMe && telegramGiftTiles.length > 1 && (
                reorderingGifts ? (
                  <div
                    className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      background: 'rgba(56, 189, 248, 0.08)',
                      borderColor: 'rgba(56, 189, 248, 0.45)',
                    }}
                  >
                    <span className="text-[11.5px] leading-snug" style={{ color: 'var(--nz-text)' }}>
                      {savingGiftOrder
                        ? 'Menyimpan urutan gift...'
                        : draggedGiftKey
                          ? 'Lepas di atas gift tujuan untuk memindahkan'
                          : selectedMoveGiftKey
                            ? 'Geser atau ketuk gift tujuan untuk pindah posisi'
                            : 'Geser gift langsung, ketuk 2 gift, atau tekan ◄ ►'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReorderingGifts(false);
                        setSelectedMoveGiftKey(null);
                        setDraggedGiftKey(null);
                        setHoverTargetGiftKey(null);
                      }}
                      className="h-7 px-3 rounded-lg text-[11.5px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                      style={{
                        background: 'var(--nz-btn-bg)',
                        color: 'var(--nz-btn-text)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.3} />
                      <span>Selesai</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] px-0.5" style={{ color: 'var(--nz-text-muted)' }}>
                    {savingGiftOrder
                      ? 'Menyimpan urutan gift...'
                      : 'Tekan & tahan gift untuk memindahkan posisinya'}
                  </p>
                )
              )}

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
                    const isSelectedToMove = reorderingGifts && selectedMoveGiftKey === tile.key;
                    const isDraggingThis = reorderingGifts && draggedGiftKey === tile.key;
                    const isDropHovered =
                      reorderingGifts &&
                      draggedGiftKey &&
                      hoverTargetGiftKey === tile.key &&
                      draggedGiftKey !== tile.key;
                    return (
                      <div
                        key={tile.key}
                        data-gift-key={tile.key}
                        onContextMenu={(e) => {
                          if (isMe && telegramGiftTiles.length > 1) e.preventDefault();
                        }}
                        onPointerDown={(e) => {
                          if (!isMe || telegramGiftTiles.length <= 1 || e.button !== 0) return;
                          if (giftHoldTimerRef.current) clearTimeout(giftHoldTimerRef.current);
                          giftPointerStartRef.current = {
                            key: tile.key,
                            x: e.clientX,
                            y: e.clientY,
                            pointerId: e.pointerId,
                          };
                          const holdMs = reorderingGifts ? 140 : 280;
                          giftHoldTimerRef.current = setTimeout(() => {
                            giftGrabActiveRef.current = tile.key;
                            giftHoverRef.current = tile.key;
                            giftSuppressClickUntilRef.current = Date.now() + 500;
                            setReorderingGifts(true);
                            setSelectedMoveGiftKey(tile.key);
                            setDraggedGiftKey(tile.key);
                            setHoverTargetGiftKey(tile.key);
                            try {
                              (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium');
                            } catch {
                              // ignore outside Telegram
                            }
                          }, holdMs);
                        }}
                        className={`relative aspect-square rounded-[14px] overflow-hidden transition-all select-none ${
                          isDropHovered
                            ? 'scale-[1.05] ring-2 ring-[#FACC15]'
                            : isDraggingThis
                              ? 'scale-95 opacity-60 ring-2 ring-[#38BDF8]'
                              : isSelectedToMove
                                ? 'scale-[1.03] ring-2 ring-[#38BDF8]'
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
                            if (Date.now() < giftSuppressClickUntilRef.current) {
                              return;
                            }
                            if (reorderingGifts) {
                              if (!selectedMoveGiftKey) {
                                setSelectedMoveGiftKey(tile.key);
                              } else if (selectedMoveGiftKey === tile.key) {
                                setSelectedMoveGiftKey(null);
                              } else {
                                moveTileOrder(selectedMoveGiftKey, tile.key);
                              }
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
                            borderColor: isSelectedToMove
                              ? '#38BDF8'
                              : isTilePinned
                                ? '#FACC15'
                                : 'var(--nz-border)',
                            borderStyle: reorderingGifts && !isSelectedToMove ? 'dashed' : 'solid',
                          }}
                          aria-label={tile.gift.name}
                        >
                          {tile.avatarPlayer && (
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
                          {isTilePinned && (
                            <span
                              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FACC15] text-[#000000] z-20 flex items-center justify-center shadow"
                              title="Disematkan"
                            >
                              <Pin className="w-2.5 h-2.5 fill-current" strokeWidth={2.4} />
                            </span>
                          )}
                          <GiftVisual giftId={tile.gift.id} size={68} animate={!reorderingGifts} />
                        </button>

                        {reorderingGifts && (
                          <div className="absolute inset-x-1 bottom-1 z-30 flex items-center justify-between pointer-events-none">
                            <button
                              type="button"
                              disabled={tileIdx === 0 || savingGiftOrder}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftTileOrder(tile.key, -1);
                              }}
                              className="pointer-events-auto w-6 h-5 rounded-md bg-black/75 text-white border border-white/20 flex items-center justify-center disabled:opacity-30 active:scale-90"
                              aria-label="Geser ke kiri"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={tileIdx === telegramGiftTiles.length - 1 || savingGiftOrder}
                              onClick={(e) => {
                                e.stopPropagation();
                                shiftTileOrder(tile.key, 1);
                              }}
                              className="pointer-events-auto w-6 h-5 rounded-md bg-black/75 text-white border border-white/20 flex items-center justify-center disabled:opacity-30 active:scale-90"
                              aria-label="Geser ke kanan"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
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
                <span>Bio</span>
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
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Tulis bio singkat..."
                className="border rounded-[10px] px-3 py-2 text-[13px] focus:outline-none resize-none"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text)',
                }}
              />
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
    </div>
  );
};

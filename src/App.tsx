import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Database,
  PlusSquare,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import type {
  Giveaway,
  NotificationItem,
  OwnerBroadcast,
  OwnerPanelStats,
  Player,
  Post,
  StoryGroup,
} from './types';
import {
  api,
  isStaticSpaHost,
  setActivePlayerId,
  setActiveSessionToken,
  setGuestMode,
  setNoOwnerFallback,
} from './services/api';
import {
  buildGuestPlayerFromLocal,
  buildTelegramPlayerFromClient,
  initTelegramWebAppSafe,
  persistProfileEditsLocally,
  readTelegramClientAuthSafe,
  syncTelegramUserWithLocalProfile,
} from './services/telegramProfile';
import { BordersProvider } from './context/BordersContext';
import { useKnownUsers } from './context/KnownUsersContext';
import { StoryBar } from './components/StoryBar';
import { PostCard } from './components/PostCard';
import { BrandLogo } from './components/BrandLogo';
import { HomeOwnerBanners } from './components/HomeOwnerBanners';
import { CoinDisplay } from './components/PlayerBadges';
import { Avatar } from './components/Avatar';
import { AppleEmojiText } from './components/AppleEmoji';
import {
  GiftCelebrationOverlay,
  type ActiveGiftCelebration,
} from './components/GiftCelebrationOverlay';
import {
  StreakMilestoneOverlay,
  type ActiveStreakMilestone,
} from './components/StreakMilestoneOverlay';
import {
  Bell3DIcon,
  Chat3DIcon,
  CuteEmptyFeed,
  Game3DIcon,
  Home3DIcon,
  Nobar3DIcon,
  Profile3DIcon,
  Search3DIcon,
  Store3DIcon,
} from './components/CuteCharms';
import { formatNumber } from './utils/format';
import {
  clearActiveWebAccountBackup,
  collectCollectibleHandles,
  readActiveWebAccountBackup,
  readBackupUsernames,
  saveAccountBackupSnapshot,
  syncAndRecoverMyUsernames,
} from './utils/usernameBackup';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      await new Promise((r) => setTimeout(r, 300));
      try {
        return await factory();
      } catch (retryErr) {
        if (typeof window !== 'undefined') {
          try {
            const key = 'nz_chunk_reload_ts';
            const last = Number(sessionStorage.getItem(key) || '0');
            if (!last || Date.now() - last > 15000) {
              sessionStorage.setItem(key, String(Date.now()));
              window.location.reload();
            }
          } catch {
            // ignore storage errors
          }
        }
        throw retryErr;
      }
    }
  });
}

const StoryViewer = lazyWithRetry(() => import('./components/StoryViewer').then((m) => ({ default: m.StoryViewer })));
const CommentsSheet = lazyWithRetry(() => import('./components/CommentsSheet').then((m) => ({ default: m.CommentsSheet })));
const CreateModal = lazyWithRetry(() => import('./components/CreateModal').then((m) => ({ default: m.CreateModal })));
const ChatView = lazyWithRetry(() => import('./components/ChatView').then((m) => ({ default: m.ChatView })));
const ProfileView = lazyWithRetry(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));
const ExploreView = lazyWithRetry(() => import('./components/ExploreView').then((m) => ({ default: m.ExploreView })));
const NotificationsView = lazyWithRetry(() =>
  import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView }))
);
const StoreView = lazyWithRetry(() => import('./components/StoreView').then((m) => ({ default: m.StoreView })));
const NobarView = lazyWithRetry(() => import('./components/NobarView').then((m) => ({ default: m.NobarView })));
const ComingSoonView = lazyWithRetry(() => import('./components/ComingSoonView').then((m) => ({ default: m.ComingSoonView })));
const FollowOwnerGate = lazyWithRetry(() =>
  import('./components/FollowOwnerGate').then((m) => ({ default: m.FollowOwnerGate }))
);
const TransferCoinModal = lazyWithRetry(() =>
  import('./components/TransferCoinModal').then((m) => ({ default: m.TransferCoinModal }))
);
const OwnerPanelModal = lazyWithRetry(() =>
  import('./components/OwnerPanelModal').then((m) => ({ default: m.OwnerPanelModal }))
);
const WebAuthScreen = lazyWithRetry(() =>
  import('./components/WebAuthScreen').then((m) => ({ default: m.WebAuthScreen }))
);
import { testFirebaseConnection } from './lib/firebase';

type Tab = 'feed' | 'nobar' | 'game' | 'explore' | 'store' | 'profile';
type BootState =
  | 'ready'
  | 'unconfigured'
  | 'telegram_required'
  | 'web_auth'
  | 'static_host'
  | 'error';

const PLACEHOLDER_BOOT_PLAYER: Player = {
  id: '',
  telegram_id: null,
  name: 'Pengguna',
  username: 'user',
  avatar_url: null,
  bio: null,
  coins: 0,
  is_owner: false,
  is_banned: false,
  border_id: null,
  created_at: '1970-01-01T00:00:00.000Z',
  is_guest: false,
};

function readInitialAppSnapshot() {
  initTelegramWebAppSafe();
  const auth = readTelegramClientAuthSafe({ debug: false });
  const tgId = auth.tgUser?.id ? Number(auth.tgUser.id) : null;
  let player: Player | null = auth.tgUser?.id
    ? buildTelegramPlayerFromClient(auth.tgUser)
    : null;
  let cacheKey: string | null = null;
  let initialPosts: Post[] = [];
  let initialStories: StoryGroup[] = [];
  let hadHint = false;
  let cachedAuthVerified = false;

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname || '';
    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
    const isAiStudioDevHost = /^ais-dev-.*\.run\.app$/i.test(hostname);
    const isFramed = window.self !== window.top;
    const ref = typeof document !== 'undefined' ? document.referrer || '' : '';
    const isStudioFrame =
      isFramed &&
      (!ref || /aistudio\.google|googleusercontent\.com|usercontent\.goog|google\.com|run\.app|localhost/i.test(ref));
    const inTg = Boolean(auth.isTelegramEnv || tgId || auth.initData);
    const allowOwnerPreview = !inTg && (isLocalHost || isStudioFrame || isAiStudioDevHost);
    setNoOwnerFallback(!allowOwnerPreview);

    if (tgId) {
      cacheKey = `nz_home_cache_v1_tg_${tgId}`;
    } else if (allowOwnerPreview) {
      cacheKey = 'nz_home_cache_v1_owner_preview';
    } else {
      cacheKey = 'nz_home_cache_v1_guest';
    }
    try {
      localStorage.removeItem('nz_tg_session_hint_v1');
    } catch {
      // ignore storage errors
    }

    if (cacheKey) {
      try {
        const rawCached = localStorage.getItem(cacheKey);
        if (rawCached) {
          const parsed = JSON.parse(rawCached);
          if (parsed && Date.now() - Number(parsed.ts || 0) < 60 * 60 * 1000) {
            if (Array.isArray(parsed.posts) && parsed.posts.length > 0) {
              initialPosts = parsed.posts;
            }
            if (Array.isArray(parsed.storyGroups)) {
              initialStories = parsed.storyGroups;
            }
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  return {
    inTelegram: Boolean(auth.isTelegramEnv || tgId || auth.initData),
    player: player || PLACEHOLDER_BOOT_PLAYER,
    cacheKey,
    initialPosts,
    initialStories,
    hadHint,
    cachedAuthVerified,
  };
}

export default function App() {
  const initialSnapRef = useRef<ReturnType<typeof readInitialAppSnapshot> | null>(null);
  if (!initialSnapRef.current) {
    initialSnapRef.current = readInitialAppSnapshot();
  }
  const initialSnap = initialSnapRef.current;

  const [bootState, setBootState] = useState<BootState>('ready');
  const [bootError, setBootError] = useState<string | null>(null);
  const [missingEnv, setMissingEnv] = useState<string[]>([]);
  const [sessionAuthVerified, setSessionAuthVerified] = useState<boolean>(initialSnap.cachedAuthVerified);
  const [initialFeedReady, setInitialFeedReady] = useState<boolean>(initialSnap.initialPosts.length > 0);
  const homeCacheKeyRef = useRef<string | null>(initialSnap.cacheKey);
  const hadSessionHintRef = useRef<boolean>(initialSnap.hadHint);

  const [currentUser, setCurrentUser] = useState<Player | null>(initialSnap.player);
  const [ownerPlayer, setOwnerPlayer] = useState<Player | null>(null);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('feed');
  const [storeSubTab, setStoreSubTab] = useState<'border' | 'gift' | 'coin' | 'username'>('border');
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);
  const [isTelegramMiniApp, setIsTelegramMiniApp] = useState(initialSnap.inTelegram);
  const isTelegramMiniAppRef = useRef(initialSnap.inTelegram);
  const [chromeBannerDismissed, setChromeBannerDismissed] = useState(false);

  // Feed & Stories
  const [posts, setPosts] = useState<Post[]>(initialSnap.initialPosts);
  const [repostCache, setRepostCache] = useState<Post[]>([]);
  const [loadingFeed, setLoadingFeed] = useState<boolean>(initialSnap.initialPosts.length === 0);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>(initialSnap.initialStories);
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);
  const { registerPlayers, registerUsernames, refreshUsernames } = useKnownUsers();

  useEffect(() => {
    const batch: Array<Partial<Player> | null | undefined> = [
      currentUser,
      ownerPlayer,
      ...allPlayers,
      ...posts.map((p) => p.player),
      ...posts.map((p) => p.original_post?.player),
      ...storyGroups.map((g) => g.player),
    ];
    registerPlayers(batch);
  }, [currentUser, ownerPlayer, allPlayers, posts, storyGroups, registerPlayers]);

  useEffect(() => {
    if (currentUser?.id && !currentUser.is_guest) {
      refreshUsernames();
    }
  }, [currentUser?.id, currentUser?.is_guest, refreshUsernames]);
  const homePosts = useMemo(() => {
    const base = posts.filter((p) => !p.original_post_id);
    return [...base].sort((a, b) => {
      const ap = a.is_pinned && a.pinned_scope === 'feed' ? 1 : 0;
      const bp = b.is_pinned && b.pinned_scope === 'feed' ? 1 : 0;
      if (ap !== bp) return bp - ap;
      if (ap && bp) {
        return (
          new Date(b.pinned_at || b.created_at).getTime() -
          new Date(a.pinned_at || a.created_at).getTime()
        );
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [posts]);
  const profileSeedPosts = useMemo(() => [...posts, ...repostCache], [posts, repostCache]);

  // Modals / Overlays
  const [commentsPost, setCommentsPost] = useState<Post | null>(null);
  const [createMode, setCreateMode] = useState<'post' | 'story' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialPeer, setChatInitialPeer] = useState<Player | null>(null);
  const [chatInitialDraft, setChatInitialDraft] = useState<string | null>(null);
  const [activeGiftCelebration, setActiveGiftCelebration] = useState<ActiveGiftCelebration | null>(null);
  const [activeStreakMilestone, setActiveStreakMilestone] = useState<ActiveStreakMilestone | null>(null);
  const seenStreakMilestonesRef = useRef<Set<string>>(new Set());
  const [notifOpen, setNotifOpen] = useState(false);
  const [focusedPost, setFocusedPost] = useState<Post | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferInitialRecipient, setTransferInitialRecipient] = useState<Player | null>(null);
  const [ownerPanelOpen, setOwnerPanelOpen] = useState(false);
  const [nobarInRoom, setNobarInRoom] = useState(false);
  const [activeBroadcasts, setActiveBroadcasts] = useState<OwnerBroadcast[]>([]);
  const [ownerAllBroadcasts, setOwnerAllBroadcasts] = useState<OwnerBroadcast[]>([]);
  const [giveaways, setGiveaways] = useState<Giveaway[]>([]);
  const [ownerStats, setOwnerStats] = useState<OwnerPanelStats | null>(null);
  const [transferToast, setTransferToast] = useState<{
    id: string;
    kind: 'sent' | 'received';
    text: string;
    fromPlayer?: Player | null;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownTransferNotifIdsRef = useRef<Set<string>>(new Set());
  const seenWsNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifLoadedRef = useRef(false);

  const showTransferToast = useCallback(
    (toast: { id: string; kind: 'sent' | 'received'; text: string; fromPlayer?: Player | null }) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setTransferToast(toast);
      toastTimerRef.current = setTimeout(() => {
        setTransferToast(null);
      }, 5000);
    },
    []
  );

  const triggerStreakMilestoneCelebration = useCallback(
    (payload: {
      streak: any;
      milestone: number;
      roomLabel?: string;
      forceReplay?: boolean;
    }) => {
      const milestone = Number(payload?.milestone || 0);
      const streak = payload?.streak;
      if (!streak || milestone < 10 || milestone % 10 !== 0) return;
      const roomKey = String(streak.room_key || `${streak.target_type || 'dm'}:${streak.target_id || ''}`);
      const dedupKey = `${currentUser?.id || 'me'}:${roomKey}:${milestone}`;
      if (!payload.forceReplay) {
        if (seenStreakMilestonesRef.current.has(dedupKey)) return;
        try {
          if (localStorage.getItem(`nz_ms_${dedupKey}`) === '1') {
            seenStreakMilestonesRef.current.add(dedupKey);
            return;
          }
          localStorage.setItem(`nz_ms_${dedupKey}`, '1');
        } catch {
          // ignore storage failures
        }
        seenStreakMilestonesRef.current.add(dedupKey);
      }
      setActiveStreakMilestone({
        id: `${dedupKey}-${Date.now()}`,
        milestone,
        streak,
        roomLabel: payload.roomLabel,
      });
    },
    [currentUser?.id]
  );

  useEffect(() => {
    const onCustomMilestone = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail?.streak && detail?.milestone) {
        triggerStreakMilestoneCelebration(detail);
      }
    };
    window.addEventListener('nz-streak-milestone', onCustomMilestone as EventListener);
    return () => {
      window.removeEventListener('nz-streak-milestone', onCustomMilestone as EventListener);
    };
  }, [triggerStreakMilestoneCelebration]);

  const openTransferModal = useCallback(
    (recipient?: Player | null) => {
      if (currentUser?.is_guest) {
        if (!isTelegramMiniApp) {
          showTransferToast({
            id: `tg-only-${Date.now()}`,
            kind: 'sent',
            text: 'Buka NONGKRONG ZONE lewat Bot Telegram untuk fitur ini.',
          });
        }
        return;
      }
      setTransferInitialRecipient(recipient ?? null);
      setTransferOpen(true);
    },
    [currentUser?.is_guest, isTelegramMiniApp, showTransferToast]
  );

  // Notifications & Real-Time WebSocket
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );
  const optimisticReadNotifIdsRef = useRef<Set<string>>(new Set());
  const optimisticReadAllAtRef = useRef<number>(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const [wsEvent, setWsEvent] = useState<{ event: string; payload: any; seq: number } | null>(null);
  const wsSeqRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);

  const sendWsEvent = useCallback((event: string, payload: unknown) => {
    try {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ event, payload }));
      }
    } catch {
      // Ignore WS send failures
    }
  }, []);

  const broadcastOwnerPanelUpdate = useCallback(() => {
    sendWsEvent('owner_panel:updated', { ts: Date.now() });
  }, [sendWsEvent]);

  const loadOwnerPanelState = useCallback(async () => {
    const fetchOnce = async () => {
      const res = await api.getOwnerPanelState();
      setActiveBroadcasts(res.activeBroadcasts || []);
      if (Array.isArray(res.allBroadcasts)) {
        setOwnerAllBroadcasts(res.allBroadcasts);
      } else {
        setOwnerAllBroadcasts(res.activeBroadcasts || []);
      }
      setGiveaways(res.giveaways || []);
      if (res.stats !== undefined) {
        setOwnerStats(res.stats || null);
      }
    };
    try {
      await fetchOnce();
    } catch {
      try {
        await new Promise((r) => setTimeout(r, 450));
        await fetchOnce();
      } catch {
        // Ignore background errors
      }
    }
  }, []);

  const [activitySyncVersion, setActivitySyncVersion] = useState(0);
  const feedInFlightRef = useRef(false);
  const feedSeqRef = useRef(0);

  const loadFeedAndStories = useCallback(
    async (silent = false, skipPlayers = false, force = false) => {
      if (silent && !force && feedInFlightRef.current) return;
      const mySeq = ++feedSeqRef.current;
      feedInFlightRef.current = true;
      if (!silent) {
        setLoadingFeed(true);
      }

      const writeHomeCache = (patch: { posts?: Post[]; storyGroups?: StoryGroup[] }) => {
        if (!homeCacheKeyRef.current) return;
        try {
          let existing: Record<string, unknown> = {};
          const rawExisting = localStorage.getItem(homeCacheKeyRef.current);
          if (rawExisting) {
            existing = JSON.parse(rawExisting) || {};
          }
          localStorage.setItem(
            homeCacheKeyRef.current,
            JSON.stringify({
              ...existing,
              ts: Date.now(),
              ...(patch.posts ? { posts: patch.posts.slice(0, 20) } : {}),
              ...(patch.storyGroups ? { storyGroups: patch.storyGroups } : {}),
            })
          );
        } catch {
          // ignore storage quota errors
        }
      };

      try {
        const fetchPostsWithRetry = async () => {
          try {
            return await api.getPosts();
          } catch {
            await new Promise((r) => setTimeout(r, 350));
            return await api.getPosts();
          }
        };

        let postsSucceeded = false;
        const postsPromise = fetchPostsWithRetry()
          .then((res) => {
            postsSucceeded = true;
            if (mySeq < feedSeqRef.current && res.posts?.length === 0) return;
            const nextPosts = (res.posts || []).filter((p) => !p.original_post_id);
            setPosts((prev) => (nextPosts.length > 0 || prev.length === 0 ? nextPosts : prev));
            if (nextPosts.length > 0) {
              writeHomeCache({ posts: nextPosts });
            }
          })
          .catch(() => {})
          .finally(() => {
            if (postsSucceeded || mySeq === feedSeqRef.current) {
              setInitialFeedReady(true);
            }
            if (!silent) {
              setLoadingFeed(false);
            }
          });

        const storiesPromise = api
          .getStories()
          .then((res) => {
            if (Array.isArray(res.storyGroups)) {
              setStoryGroups(res.storyGroups);
              writeHomeCache({ storyGroups: res.storyGroups });
            }
          })
          .catch(() => {});

        const playersPromise = skipPlayers
          ? Promise.resolve()
          : api
              .getPlayers()
              .then((res) => {
                if (res?.players) {
                  setAllPlayers(res.players);
                }
              })
              .catch(() => {});

        const ownerPromise = loadOwnerPanelState();

        await Promise.allSettled([postsPromise, storiesPromise, playersPromise, ownerPromise]);
      } finally {
        if (mySeq === feedSeqRef.current) {
          feedInFlightRef.current = false;
        }
        if (!silent) {
          setLoadingFeed(false);
        }
      }
    },
    [loadOwnerPanelState]
  );

  const loadNotificationsAndChats = useCallback(async () => {
    try {
      const [notifRes, convRes] = await Promise.all([
        api.getNotifications(),
        api.getConversations(),
      ]);
      const internalTypes = new Set([
        'post_view',
        'post_pin',
        'chat_pin',
        'chat_hidden',
        'chat_appearance',
        'chat_streak',
        'streak_restore_quota',
        'border_drop_meta',
        'gift_drop_meta',
        'gift_bag',
        'gift_pin',
        'gift_order',
        'post_meta',
        'story_meta',
        'player_song',
        'catalog_item_state',
        'msg_react',
        'presence_seen',
        'presence_privacy',
        'border_owned',
        'sticker_global',
        'sticker_user',
        'sticker_saved',
        'comment_meta',
      ]);
      const mergedNotifs = (notifRes.notifications || [])
        .filter((n) => !internalTypes.has(String(n.type || '')))
        .map((n) => {
          if (n.is_read) {
            optimisticReadNotifIdsRef.current.delete(n.id);
            return n;
          }
          const createdMs = new Date(n.created_at || 0).getTime();
          if (
            optimisticReadNotifIdsRef.current.has(n.id) ||
            (optimisticReadAllAtRef.current > 0 && createdMs <= optimisticReadAllAtRef.current)
          ) {
            return { ...n, is_read: true };
          }
          return n;
        });

      const isCoinNotif = (n: NotificationItem) =>
        !String(n.title || '').startsWith('Klaim Bagi-Bagi') &&
        n.type !== 'giveaway_claim' &&
        (n.type === 'transfer' || n.type === 'coin_drop' || n.title === 'Terima Coin');

      if (!initialNotifLoadedRef.current) {
        initialNotifLoadedRef.current = true;
        mergedNotifs.forEach((n) => {
          seenWsNotifIdsRef.current.add(n.id);
          if (isCoinNotif(n)) {
            shownTransferNotifIdsRef.current.add(n.id);
          }
        });
      } else {
        const freshTransfer = mergedNotifs.find(
          (n) =>
            isCoinNotif(n) &&
            !n.is_read &&
            !shownTransferNotifIdsRef.current.has(n.id)
        );
        if (freshTransfer) {
          shownTransferNotifIdsRef.current.add(freshTransfer.id);
          showTransferToast({
            id: freshTransfer.id,
            kind: 'received',
            text:
              freshTransfer.message ||
              freshTransfer.title ||
              `Kamu menerima coin dari @${freshTransfer.from_player?.username || 'pengguna'}`,
            fromPlayer: freshTransfer.from_player || null,
          });
          api
            .getMe()
            .then((meRes) => {
              if (meRes?.player) {
                setCurrentUser((prev) =>
                  prev && !prev.is_owner
                    ? {
                        ...prev,
                        coins: meRes.player.coins,
                        balance: meRes.player.balance ?? meRes.player.coins,
                      }
                    : prev
                );
              }
            })
            .catch(() => {});
        }
        mergedNotifs.forEach((n) => seenWsNotifIdsRef.current.add(n.id));
      }
      setNotifications(mergedNotifs);
      const totalUnreadChat = convRes.conversations.reduce(
        (sum, c) => sum + (c.unread_count || 0),
        0
      );
      setUnreadChats(totalUnreadChat);
    } catch {
      // Ignore background errors
    }
  }, [showTransferToast]);

  const autoRetryCountRef = useRef(0);
  const resolvedByServerRef = useRef(false);
  const bootstrapInFlightRef = useRef(false);
  const lastBackgroundSyncRef = useRef(0);

  const extractTelegramAuth = useCallback((debug = false) => {
    return readTelegramClientAuthSafe({ debug });
  }, []);

  const enterGuestPreview = useCallback(() => {
    if (isTelegramMiniAppRef.current) return;
    resolvedByServerRef.current = true;
    autoRetryCountRef.current = 0;
    homeCacheKeyRef.current = 'nz_home_cache_v1_guest';
    setIsTelegramMiniApp(false);
    setActivePlayerId(null);
    setActiveSessionToken(null);
    setNoOwnerFallback(true);
    setGuestMode(true);
    setOwnerPlayer(null);
    setSessionAuthVerified(true);
    setCurrentUser(buildGuestPlayerFromLocal());
    setBootState('ready');
    void loadFeedAndStories(false, true);
  }, [loadFeedAndStories]);

  const enterTelegramRequired = useCallback((insideTelegram = false) => {
    resolvedByServerRef.current = true;
    autoRetryCountRef.current = 0;
    if (insideTelegram) {
      isTelegramMiniAppRef.current = true;
    }
    setIsTelegramMiniApp(insideTelegram || isTelegramMiniAppRef.current);
    setActivePlayerId(null);
    setActiveSessionToken(null);
    setNoOwnerFallback(true);
    setGuestMode(false);
    setOwnerPlayer(null);
    setCurrentUser(null);
    setSessionAuthVerified(true);
    setAllPlayers([]);
    setPosts([]);
    setInitialFeedReady(true);
    setBootState('telegram_required');
  }, []);

  const enterWebAuth = useCallback(() => {
    resolvedByServerRef.current = true;
    autoRetryCountRef.current = 0;
    isTelegramMiniAppRef.current = false;
    setIsTelegramMiniApp(false);
    setActivePlayerId(null);
    setActiveSessionToken(null);
    setNoOwnerFallback(true);
    setGuestMode(false);
    setOwnerPlayer(null);
    setCurrentUser(null);
    setSessionAuthVerified(false);
    setAllPlayers([]);
    setPosts([]);
    setInitialFeedReady(true);
    setViewingUsername(null);
    setChatOpen(false);
    setNotifOpen(false);
    setCreateMode(null);
    setCommentsPost(null);
    setFocusedPost(null);
    setStoryViewerIndex(null);
    setTransferOpen(false);
    setOwnerPanelOpen(false);
    setBootState('web_auth');
  }, []);

  const syncPlayerCollectiblesAfterAuth = useCallback(
    async (resolvedPlayer: Player) => {
      if (!resolvedPlayer?.id || resolvedPlayer.is_guest) return;
      try {
        const mkt = await api.getUsernameMarket();
        const rawMine = Array.isArray(mkt.myUsernames) ? mkt.myUsernames : [];
        const synced = await syncAndRecoverMyUsernames(resolvedPlayer.id, rawMine, {
          isOwner: resolvedPlayer.is_owner,
          telegramId: resolvedPlayer.telegram_id,
          fallbackHandles: resolvedPlayer.collectible_usernames,
        });
        const primaryActive =
          synced.find((u) => u.is_primary_active)?.username || resolvedPlayer.username;
        const handles = collectCollectibleHandles(primaryActive, synced);
        if (handles.length > 0) {
          registerUsernames(handles);
        }
        const prevHandles = (resolvedPlayer.collectible_usernames || []).map((h) => h.toLowerCase());
        const changed =
          primaryActive.toLowerCase() !== String(resolvedPlayer.username || '').toLowerCase() ||
          handles.length !== prevHandles.length ||
          handles.some((h, idx) => h.toLowerCase() !== prevHandles[idx]);
        if (changed) {
          const patchedPlayer: Player = {
            ...resolvedPlayer,
            username: primaryActive,
            collectible_usernames: handles,
          };
          setCurrentUser((prev) =>
            prev && prev.id === resolvedPlayer.id
              ? { ...prev, username: primaryActive, collectible_usernames: handles }
              : prev
          );
          setAllPlayers((prev) =>
            prev.map((p) =>
              p.id === resolvedPlayer.id
                ? { ...p, username: primaryActive, collectible_usernames: handles }
                : p
            )
          );
          setOwnerPlayer((prev) =>
            prev && prev.id === resolvedPlayer.id
              ? { ...prev, username: primaryActive, collectible_usernames: handles }
              : prev
          );
          saveAccountBackupSnapshot(patchedPlayer);
          setActivitySyncVersion((v) => v + 1);
        }
      } catch {
        // ignore transient username sync error on boot
      }
    },
    [registerUsernames]
  );

  const handleWebAuthSuccess = useCallback(
    (meRes: {
      player: Player;
      sessionToken?: string;
      players: Player[];
      ownerPlayer?: Player | null;
    }) => {
      resolvedByServerRef.current = true;
      autoRetryCountRef.current = 0;
      isTelegramMiniAppRef.current = false;
      setIsTelegramMiniApp(false);
      setGuestMode(false);
      setNoOwnerFallback(true);
      setActivePlayerId(meRes.player.id);
      if (meRes.sessionToken) {
        setActiveSessionToken(meRes.sessionToken);
      }
      const resolvedPlayer: Player = {
        ...meRes.player,
        auth_mode: 'web',
        joined_channel: true,
        is_guest: false,
      };
      const resolvedOwner =
        meRes.ownerPlayer ||
        (meRes.players || []).find((p) => p.is_owner || p.telegram_id === 6189849073) ||
        null;
      setOwnerPlayer(resolvedOwner);
      setCurrentUser(resolvedPlayer);
      setAllPlayers(meRes.players || [resolvedPlayer]);
      setSessionAuthVerified(true);
      setBootState('ready');
      setActiveTab('feed');
      saveAccountBackupSnapshot(resolvedPlayer);
      void syncPlayerCollectiblesAfterAuth(resolvedPlayer);

      if (resolvedPlayer.is_owner || resolvedPlayer.follows_owner === true) {
        Promise.allSettled([loadFeedAndStories(false, true, true), loadNotificationsAndChats()]).catch(() => {});
      } else {
        setInitialFeedReady(true);
        void loadOwnerPanelState();
      }
    },
    [loadFeedAndStories, loadNotificationsAndChats, loadOwnerPanelState, syncPlayerCollectiblesAfterAuth]
  );

  const handleLogout = useCallback(() => {
    clearActiveWebAccountBackup();
    api.logout().catch(() => {});
    try {
      localStorage.removeItem('nz_tg_session_hint_v1');
    } catch {
      // ignore storage errors
    }
    if (isTelegramMiniAppRef.current) {
      enterTelegramRequired(true);
    } else {
      enterWebAuth();
    }
  }, [enterTelegramRequired, enterWebAuth]);

  const bootstrap = useCallback(
    async (backgroundRefresh = false) => {
      if (backgroundRefresh && bootstrapInFlightRef.current) return;
      bootstrapInFlightRef.current = true;
      if (!backgroundRefresh) {
        resolvedByServerRef.current = false;
        setGuestMode(false);
        setBootState('ready');
        setBootError(null);
      }
      try {
        initTelegramWebAppSafe();
        let auth = extractTelegramAuth(true);
        let inTelegram = Boolean(auth.isTelegramEnv || isTelegramMiniAppRef.current);
        if (inTelegram) {
          isTelegramMiniAppRef.current = true;
          setIsTelegramMiniApp(true);
        }

        const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
        const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
        const isAiStudioDevHost = /^ais-dev-.*\.run\.app$/i.test(hostname);
        const isPreviewHost = /^ais-(dev|pre)-.*\.run\.app$/i.test(hostname) || /usercontent\.goog$/i.test(hostname);
        const isFramed = typeof window !== 'undefined' && window.self !== window.top;
        const ref = typeof document !== 'undefined' ? document.referrer || '' : '';
        const isStudioFrame =
          isFramed &&
          (!ref || /aistudio\.google|googleusercontent\.com|usercontent\.goog|google\.com|run\.app|localhost/i.test(ref));

        const allowOwnerPreview = !inTelegram && (isLocalHost || isStudioFrame || isAiStudioDevHost);
        setNoOwnerFallback(!allowOwnerPreview);

        // Start fetching posts & stories immediately in parallel without waiting for Telegram auth
        const eagerFeedPromise = !backgroundRefresh ? loadFeedAndStories(false, true, true) : null;

        // If inside Telegram WebView and SDK/initData hasn't injected yet (async script load), wait cleanly up to ~2.2s
        if (!auth.tgUser?.id && !auth.initData && !backgroundRefresh && inTelegram) {
          const waitUntil = Date.now() + 2200;
          while (Date.now() < waitUntil) {
            await new Promise<void>((resolve) => {
              const onReady = () => {
                window.removeEventListener('nz:tg-sdk-ready', onReady);
                resolve();
              };
              window.addEventListener('nz:tg-sdk-ready', onReady);
              setTimeout(() => {
                window.removeEventListener('nz:tg-sdk-ready', onReady);
                resolve();
              }, 110);
            });
            auth = extractTelegramAuth(false);
            if (auth.isTelegramEnv) {
              inTelegram = true;
              isTelegramMiniAppRef.current = true;
              setIsTelegramMiniApp(true);
            }
            if (auth.tgUser?.id || auth.initData) break;
          }
        }

        const { initData, tgUser } = auth;
        const immediateTgPlayer = tgUser?.id ? buildTelegramPlayerFromClient(tgUser) : null;
        if (immediateTgPlayer && !backgroundRefresh) {
          setGuestMode(false);
          setCurrentUser((prev) => (prev && prev.id ? prev : immediateTgPlayer));
        }

        let meRes: {
          player: Player;
          sessionToken?: string;
          players: Player[];
          ownerPlayer?: Player | null;
        };

        if (tgUser?.id || initData) {
          isTelegramMiniAppRef.current = true;
          setIsTelegramMiniApp(true);

          if (tgUser?.id && !backgroundRefresh) {
            const cacheKey = `nz_home_cache_v1_tg_${tgUser.id}`;
            homeCacheKeyRef.current = cacheKey;
            try {
              const rawCached = localStorage.getItem(cacheKey);
              if (rawCached) {
                const parsed = JSON.parse(rawCached);
                if (parsed && Date.now() - Number(parsed.ts || 0) < 60 * 60 * 1000) {
                  if (Array.isArray(parsed.posts) && parsed.posts.length > 0) {
                    setPosts((prev) => (prev.length > 0 ? prev : parsed.posts));
                    setInitialFeedReady(true);
                    setLoadingFeed(false);
                  }
                  if (Array.isArray(parsed.storyGroups)) {
                    setStoryGroups((prev) => (prev.length > 0 ? prev : parsed.storyGroups));
                  }
                }
              }
            } catch {
              // ignore storage errors
            }
          }

          const payload = {
            initData,
            ...(tgUser?.id
              ? {
                  user: {
                    id: Number(tgUser.id),
                    username: tgUser.username,
                    first_name: tgUser.first_name,
                    last_name: tgUser.last_name,
                    photo_url: tgUser.photo_url,
                  },
                }
              : {}),
          };
          const tryLoginOnce = async () => {
            try {
              return await api.telegramLogin(payload);
            } catch (postErr: any) {
              if (
                postErr?.code === 'SUPABASE_NOT_CONFIGURED' ||
                postErr?.status === 401 ||
                postErr?.status === 400 ||
                postErr?.isSpaFallbackHtml
              ) {
                throw postErr;
              }
              return await api.telegramLoginGet(payload);
            }
          };

          try {
            meRes = await tryLoginOnce();
          } catch (firstErr: any) {
            if (
              firstErr?.code === 'SUPABASE_NOT_CONFIGURED' ||
              firstErr?.status === 401 ||
              firstErr?.status === 400 ||
              firstErr?.isSpaFallbackHtml
            ) {
              throw firstErr;
            }
            await new Promise((r) => setTimeout(r, 350));
            meRes = await tryLoginOnce();
          }
        } else if (!inTelegram) {
          homeCacheKeyRef.current = allowOwnerPreview
            ? 'nz_home_cache_v1_owner_preview'
            : 'nz_home_cache_v1_web';
          try {
            // Try restoring an authenticated web session cookie (or Studio owner preview)
            meRes = await api.getMe();
          } catch (webErr: any) {
            if (
              webErr?.code === 'SUPABASE_NOT_CONFIGURED' ||
              webErr?.isSpaFallbackHtml
            ) {
              throw webErr;
            }
            if (
              webErr?.code === 'TELEGRAM_AUTH_REQUIRED' ||
              webErr?.status === 401 ||
              webErr?.status === 400
            ) {
              const savedWeb = readActiveWebAccountBackup();
              if (savedWeb?.username) {
                try {
                  const savedAssets = readBackupUsernames(savedWeb.id);
                  const restored = await api.restoreWebAccount({
                    id: savedWeb.id,
                    name: savedWeb.name,
                    username: savedWeb.username,
                    avatar_url: savedWeb.avatar_url,
                    bio: savedWeb.bio,
                    follows_owner: savedWeb.follows_owner,
                    usernames:
                      savedAssets.length > 0
                        ? savedAssets
                        : savedWeb.collectible_usernames,
                  });
                  meRes = restored;
                } catch {
                  enterWebAuth();
                  return;
                }
              } else {
                enterWebAuth();
                return;
              }
            } else if (isPreviewHost) {
              enterGuestPreview();
              return;
            } else {
              enterWebAuth();
              return;
            }
          }
        } else {
          try {
            meRes = await api.getMe();
          } catch {
            enterTelegramRequired(inTelegram);
            return;
          }
        }

        resolvedByServerRef.current = true;
        autoRetryCountRef.current = 0;
        setGuestMode(false);
        setActivePlayerId(meRes.player.id);
        if (meRes.sessionToken) {
          setActiveSessionToken(meRes.sessionToken);
        }
        const tgHasUser = tgUser?.id
          ? Boolean(typeof tgUser?.username === 'string' && tgUser.username.trim())
          : undefined;
        const resolvedAuthMode: 'telegram' | 'web' =
          meRes.player.auth_mode === 'web' || !inTelegram ? 'web' : 'telegram';
        let resolvedPlayer: Player = {
          ...meRes.player,
          auth_mode: resolvedAuthMode,
          has_telegram_username: meRes.player.has_telegram_username ?? tgHasUser ?? true,
        };

        if (tgUser?.id) {
          const synced = syncTelegramUserWithLocalProfile(tgUser, resolvedPlayer);
          resolvedPlayer = {
            ...resolvedPlayer,
            name: synced.resolvedName,
            full_name: synced.resolvedName,
            avatar_url: synced.resolvedAvatarUrl,
            username: synced.resolvedUsername,
            has_telegram_username: synced.hasTelegramUsername,
            is_guest: false,
          };
          if (synced.needsServerSync) {
            api
              .updateMe({
                full_name: synced.resolvedName,
                avatar_url: synced.resolvedAvatarUrl,
              })
              .catch(() => {});
          }
        }

        const resolvedOwner =
          meRes.ownerPlayer ||
          (meRes.players || []).find((p) => p.is_owner || p.telegram_id === 6189849073) ||
          null;
        setOwnerPlayer(resolvedOwner);
        setCurrentUser(resolvedPlayer);
        setAllPlayers(meRes.players || [resolvedPlayer]);
        setSessionAuthVerified(true);
        setBootState('ready');
        saveAccountBackupSnapshot(resolvedPlayer);
        void syncPlayerCollectiblesAfterAuth(resolvedPlayer);

        const gatePassed =
          resolvedPlayer.is_owner ||
          (resolvedPlayer.follows_owner === true &&
            (resolvedAuthMode === 'web' || resolvedPlayer.joined_channel === true));

        if (gatePassed) {
          if (eagerFeedPromise) {
            void eagerFeedPromise.then(() => loadFeedAndStories(false, true, true));
            void loadNotificationsAndChats();
          } else {
            Promise.allSettled([
              loadFeedAndStories(false, true, true),
              loadNotificationsAndChats(),
            ]).catch(() => {});
          }
        } else {
          setInitialFeedReady(true);
          void loadOwnerPanelState();
        }
      } catch (err: any) {
        const latestAuth = extractTelegramAuth(false);
        const insideTg = Boolean(latestAuth.isTelegramEnv || isTelegramMiniAppRef.current);
        setInitialFeedReady(true);
        if (err?.code === 'SUPABASE_NOT_CONFIGURED') {
          resolvedByServerRef.current = true;
          setMissingEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY']);
          setBootState('unconfigured');
        } else if (err?.isSpaFallbackHtml) {
          try {
            const h = await api.health();
            if (!h.supabaseConfigured) {
              resolvedByServerRef.current = true;
              setMissingEnv(h.missing?.length ? h.missing : ['SUPABASE_URL', 'SUPABASE_ANON_KEY']);
              setBootState('unconfigured');
              return;
            }
            if (insideTg) enterTelegramRequired(true);
            else enterWebAuth();
            return;
          } catch (healthErr: any) {
            if (healthErr?.isSpaFallbackHtml) {
              resolvedByServerRef.current = true;
              setBootState('static_host');
              return;
            }
            if (insideTg) enterTelegramRequired(true);
            else enterWebAuth();
            return;
          }
        } else if (
          err?.code === 'TELEGRAM_AUTH_REQUIRED' ||
          err?.status === 401 ||
          err?.status === 400
        ) {
          if (insideTg) enterTelegramRequired(true);
          else enterWebAuth();
        } else if (!backgroundRefresh) {
          resolvedByServerRef.current = true;
          setCurrentUser(null);
          setActivePlayerId(null);
          setActiveSessionToken(null);
          setBootError(err?.message || 'Gagal menyambung ke server. Coba lagi.');
          setBootState('error');
        }
      } finally {
        bootstrapInFlightRef.current = false;
      }
    },
    [enterGuestPreview, enterTelegramRequired, enterWebAuth, extractTelegramAuth, loadFeedAndStories, loadNotificationsAndChats, loadOwnerPanelState]
  );

  // Map any direct/refreshed SPA path via JS state & normalize URL to "/" without page reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (rawPath !== '/') {
      if (rawPath === '/nobar') setActiveTab('nobar');
      else if (rawPath === '/game' || rawPath === '/mabar') setActiveTab('game');
      else if (rawPath === '/search' || rawPath === '/explore') setActiveTab('explore');
      else if (rawPath === '/store' || rawPath === '/border' || rawPath === '/borders') setActiveTab('store');
      else if (rawPath === '/profil' || rawPath === '/profile') setActiveTab('profile');
      else if (rawPath === '/chat') setChatOpen(true);
      else if (rawPath === '/post') setCreateMode('post');
      else setActiveTab('feed');

      try {
        window.history.replaceState(null, '', `/${window.location.search}${window.location.hash}`);
      } catch {
        // ignore history error
      }
    }
  }, []);

  useEffect(() => {
    document.title = 'NONGKRONG ZONE - Tempat Nongkrong Anak Muda';
    initTelegramWebAppSafe();
    void testFirebaseConnection();
  }, []);

  useEffect(() => {
    bootstrap(false);
  }, [bootstrap]);

  // If Telegram SDK finishes loading after initial mount or on telegram_required/web_auth, detect & auto-enter
  useEffect(() => {
    const checkAndBootstrapTg = () => {
      const lateAuth = extractTelegramAuth(false);
      if ((lateAuth.tgUser?.id || lateAuth.initData) && (!sessionAuthVerified || bootState === 'telegram_required' || bootState === 'web_auth')) {
        setIsTelegramMiniApp(true);
        isTelegramMiniAppRef.current = true;
        bootstrap(false);
      }
    };
    window.addEventListener('nz:tg-sdk-ready', checkAndBootstrapTg);
    if (bootState !== 'telegram_required' && !(isTelegramMiniApp && !sessionAuthVerified)) {
      return () => {
        window.removeEventListener('nz:tg-sdk-ready', checkAndBootstrapTg);
      };
    }
    let checks = 0;
    const timer = setInterval(() => {
      checks += 1;
      const lateAuth = extractTelegramAuth(false);
      if (lateAuth.tgUser?.id || lateAuth.initData) {
        clearInterval(timer);
        setIsTelegramMiniApp(true);
        isTelegramMiniAppRef.current = true;
        bootstrap(false);
      } else if (checks >= 25) {
        clearInterval(timer);
      }
    }, 450);
    return () => {
      window.removeEventListener('nz:tg-sdk-ready', checkAndBootstrapTg);
      clearInterval(timer);
    };
  }, [bootState, bootstrap, extractTelegramAuth, isTelegramMiniApp, sessionAuthVerified]);

  // Universal background sync, foreground resume sync, & strict Owner+Channel gate re-check
  useEffect(() => {
    if (bootState !== 'ready' || !currentUser || isStaticSpaHost()) return;
    const isOwnerViewer = Boolean(
      currentUser.is_owner ||
        currentUser.role === 'owner' ||
        currentUser.telegram_id === 6189849073
    );

    const checkGateAndKickIfInvalid = () => {
      if (currentUser.is_guest || isOwnerViewer) return;
      const isWebUser = Boolean(!isTelegramMiniAppRef.current || currentUser.auth_mode === 'web');
      api
        .getGateStatus(true)
        .then((gate) => {
          if (!gate.follows_owner || (!isWebUser && !gate.joined_channel)) {
            setViewingUsername(null);
            setChatOpen(false);
            setNotifOpen(false);
            setCreateMode(null);
            setCommentsPost(null);
            setFocusedPost(null);
            setStoryViewerIndex(null);
            setTransferOpen(false);
            setTransferInitialRecipient(null);
            setOwnerPanelOpen(false);
            setActiveTab('feed');
            if (gate.ownerPlayer) setOwnerPlayer(gate.ownerPlayer);
            setCurrentUser((prev) =>
              prev && !prev.is_owner
                ? {
                    ...prev,
                    follows_owner: Boolean(gate.follows_owner),
                    joined_channel: Boolean(gate.joined_channel),
                  }
                : prev
            );
          }
        })
        .catch(() => {});
    };

    const onGateRequiredEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ follows_owner?: boolean; joined_channel?: boolean }>)?.detail;
      setViewingUsername(null);
      setChatOpen(false);
      setNotifOpen(false);
      setCreateMode(null);
      setCommentsPost(null);
      setFocusedPost(null);
      setStoryViewerIndex(null);
      setTransferOpen(false);
      setTransferInitialRecipient(null);
      setOwnerPanelOpen(false);
      setActiveTab('feed');
      setCurrentUser((prev) =>
        prev && !prev.is_owner
          ? {
              ...prev,
              follows_owner: detail?.follows_owner ?? false,
              joined_channel: detail?.joined_channel ?? false,
            }
          : prev
      );
    };

    const runSync = (force = false) => {
      const now = Date.now();
      if (!force && now - lastBackgroundSyncRef.current < 3500) return;
      lastBackgroundSyncRef.current = now;
      loadFeedAndStories(true);
      if (!currentUser.is_guest) {
        loadNotificationsAndChats();
        checkGateAndKickIfInvalid();
      }
      setActivitySyncVersion((v) => v + 1);
    };
    const syncTimer = setInterval(() => runSync(true), 12000);
    const onFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      runSync(false);
    };
    window.addEventListener('nz:owner-gate-required', onGateRequiredEvent);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      clearInterval(syncTimer);
      window.removeEventListener('nz:owner-gate-required', onGateRequiredEvent);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [bootState, currentUser, loadFeedAndStories, loadNotificationsAndChats]);

  const hasActiveGiveaways = useMemo(
    () =>
      giveaways.some(
        (g) =>
          g.status !== 'cancelled' &&
          g.status !== 'ended' &&
          Math.max(0, Number(g.max_winners || 0) - Number(g.claimed_count || 0)) > 0
      ),
    [giveaways]
  );

  // Fallback giveaway sync while active giveaways exist (WS + Supabase Realtime handle instant updates)
  useEffect(() => {
    if (bootState !== 'ready' || !currentUser || isStaticSpaHost() || !hasActiveGiveaways) return;
    const pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      loadOwnerPanelState();
    }, 15000);
    return () => clearInterval(pollTimer);
  }, [bootState, currentUser, hasActiveGiveaways, loadOwnerPanelState]);

  useEffect(() => {
    if (bootState !== 'error') return;
    if (autoRetryCountRef.current >= 1) return;
    const timer = setTimeout(() => {
      autoRetryCountRef.current += 1;
      bootstrap(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [bootState, bootstrap]);

  // WebSocket real-time connection
  useEffect(() => {
    if (!currentUser?.id || currentUser.is_guest || isStaticSpaHost()) return;
    const isRealUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(currentUser.id || '')
    );
    if (!isRealUuid) return;
    let closedByCleanup = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let wsFailures = 0;

    const patchAuthorAcrossFeed = (updatedPlayer: Player) => {
      if (!updatedPlayer?.id) return;
      registerPlayers([updatedPlayer]);
      if (Array.isArray(updatedPlayer.collectible_usernames) && updatedPlayer.collectible_usernames.length > 0) {
        registerUsernames(updatedPlayer.collectible_usernames);
      }
      setCurrentUser((prev) => {
        if (!prev || prev.id !== updatedPlayer.id) return prev;
        const merged: Player = {
          ...prev,
          ...updatedPlayer,
          collectible_usernames:
            Array.isArray(updatedPlayer.collectible_usernames) &&
            updatedPlayer.collectible_usernames.length > 0
              ? updatedPlayer.collectible_usernames
              : prev.collectible_usernames,
          profile_song:
            updatedPlayer.profile_song !== undefined
              ? updatedPlayer.profile_song
              : prev.profile_song,
        };
        if (
          updatedPlayer.username !== prev.username ||
          (Array.isArray(updatedPlayer.collectible_usernames) &&
            updatedPlayer.collectible_usernames.length > 0)
        ) {
          saveAccountBackupSnapshot(merged);
          persistProfileEditsLocally({
            player: merged,
            username: merged.username,
          });
        }
        return merged;
      });
      setAllPlayers((prev) => {
        const exists = prev.some((p) => p.id === updatedPlayer.id);
        return exists
          ? prev.map((p) => (p.id === updatedPlayer.id ? { ...p, ...updatedPlayer } : p))
          : [...prev, updatedPlayer];
      });
      setOwnerPlayer((prev) =>
        prev && prev.id === updatedPlayer.id ? { ...prev, ...updatedPlayer } : prev
      );
      setPosts((prev) =>
        prev.map((post) => {
          const nextPlayer =
            post.player && post.player.id === updatedPlayer.id
              ? { ...post.player, ...updatedPlayer }
              : post.player;
          const nextOrig =
            post.original_post && post.original_post.player?.id === updatedPlayer.id
              ? {
                  ...post.original_post,
                  player: { ...post.original_post.player, ...updatedPlayer },
                }
              : post.original_post;
          if (nextPlayer === post.player && nextOrig === post.original_post) return post;
          return { ...post, player: nextPlayer, original_post: nextOrig };
        })
      );
      setStoryGroups((prev) =>
        prev.map((g) =>
          g.player.id === updatedPlayer.id ? { ...g, player: { ...g.player, ...updatedPlayer } } : g
        )
      );
    };

    const connect = () => {
      if (closedByCleanup) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws?playerId=${currentUser.id}`);
        wsRef.current = ws;

        ws.onopen = () => {
          wsFailures = 0;
          window.dispatchEvent(new CustomEvent('nz-ws-open'));
          if (pingTimer) clearInterval(pingTimer);
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ event: 'ping' }));
            }
          }, 25000);
        };

        ws.onmessage = (e) => {
          try {
            const parsed = JSON.parse(e.data);
            wsSeqRef.current += 1;
            const wsDetail = { event: parsed.event, payload: parsed.payload, seq: wsSeqRef.current };
            setWsEvent(wsDetail);
            window.dispatchEvent(new CustomEvent('nz-ws-event', { detail: wsDetail }));

            if (parsed.event === 'presence:updated' && parsed.payload?.player_id) {
              const pr = parsed.payload as {
                player_id: string;
                is_online: boolean;
                last_seen_at: string | null;
                show_online_status?: boolean;
                online_status_hidden?: boolean;
              };
              const applyPresence = (p: Player): Player =>
                p.id === pr.player_id
                  ? {
                      ...p,
                      is_online: pr.is_online,
                      last_seen_at: pr.last_seen_at,
                      ...(typeof pr.show_online_status === 'boolean'
                        ? { show_online_status: pr.show_online_status }
                        : {}),
                      ...(typeof pr.online_status_hidden === 'boolean'
                        ? { online_status_hidden: pr.online_status_hidden }
                        : {}),
                    }
                  : p;
              setAllPlayers((prev) => prev.map(applyPresence));
              setOwnerPlayer((prev) => (prev ? applyPresence(prev) : prev));
              setChatInitialPeer((prev) => (prev ? applyPresence(prev) : prev));
              if (pr.player_id === currentUser.id && typeof pr.show_online_status === 'boolean') {
                setCurrentUser((prev) =>
                  prev
                    ? {
                        ...prev,
                        show_online_status: pr.show_online_status,
                        is_online: pr.is_online,
                        last_seen_at: pr.last_seen_at,
                      }
                    : prev
                );
              }
            } else if (parsed.event === 'notification:new' && parsed.payload) {
              const notif = parsed.payload as NotificationItem;
              const internalTypes = new Set([
                'post_view',
                'post_pin',
                'chat_pin',
                'chat_hidden',
                'chat_appearance',
                'chat_streak',
                'streak_restore_quota',
                'border_drop_meta',
                'gift_drop_meta',
                'gift_bag',
                'gift_pin',
                'gift_order',
                'post_meta',
                'story_meta',
                'player_song',
                'catalog_item_state',
                'msg_react',
                'presence_seen',
                'presence_privacy',
                'border_owned',
                'nobar_room',
                'nobar_msg',
                'nobar_msg_react',
                'sticker_global',
                'sticker_user',
                'sticker_saved',
                'comment_meta',
              ]);
              if (internalTypes.has(String(notif.type || ''))) return;
              if (!seenWsNotifIdsRef.current.has(notif.id)) {
                seenWsNotifIdsRef.current.add(notif.id);
                setNotifications((prev) =>
                  prev.some((n) => n.id === notif.id)
                    ? prev
                    : [
                        optimisticReadNotifIdsRef.current.has(notif.id)
                          ? { ...notif, is_read: true }
                          : notif,
                        ...prev,
                      ]
                );
              }
              if (
                notif.type !== 'giveaway_claim' &&
                !String(notif.title || '').startsWith('Klaim Bagi-Bagi') &&
                (notif.type === 'transfer' ||
                  notif.type === 'coin_drop' ||
                  notif.title === 'Terima Coin') &&
                !shownTransferNotifIdsRef.current.has(notif.id)
              ) {
                shownTransferNotifIdsRef.current.add(notif.id);
                showTransferToast({
                  id: notif.id,
                  kind: 'received',
                  text:
                    notif.message ||
                    notif.title ||
                    `Kamu menerima coin dari @${notif.from_player?.username || 'pengguna'}`,
                  fromPlayer: notif.from_player || null,
                });
              }
            } else if (parsed.event === 'gift:received' && parsed.payload) {
              const payload = parsed.payload;
              if (payload?.gift) {
                setActiveGiftCelebration({
                  id: payload.notification_id || `gift-ws-${Date.now()}`,
                  gift: payload.gift,
                  sender: payload.from_player || null,
                  recipientName: payload.recipient_username || currentUser.username,
                  note: payload.note || null,
                  combo: 1,
                });
                setActivitySyncVersion((v) => v + 1);
                loadNotificationsAndChats();
              }
            } else if (parsed.event === 'coin:transfer_received' && parsed.payload) {
              const payload = parsed.payload;
              if (typeof payload.new_coins === 'number') {
                setCurrentUser((prev) =>
                  prev && !prev.is_owner
                    ? { ...prev, coins: payload.new_coins, balance: payload.new_coins }
                    : prev
                );
              }
              const dedupKey = payload.notification_id || `ws-transfer-${wsSeqRef.current}`;
              if (!shownTransferNotifIdsRef.current.has(dedupKey)) {
                shownTransferNotifIdsRef.current.add(dedupKey);
                showTransferToast({
                  id: dedupKey,
                  kind: 'received',
                  text:
                    payload.message ||
                    payload.title ||
                    `Kamu menerima ${formatNumber(payload.amount)} coin dari @${
                      payload.from_player?.username || 'pengguna'
                    }`,
                  fromPlayer: payload.from_player || null,
                });
              }
            } else if (parsed.event === 'chat:streak_updated' && parsed.payload?.streak) {
              const st = parsed.payload.streak;
              if (st?.milestone_unlocked && Number(st.milestone_unlocked) >= 10) {
                triggerStreakMilestoneCelebration({
                  streak: st,
                  milestone: Number(st.milestone_unlocked),
                });
              }
            } else if (parsed.event === 'owner_panel:updated') {
              loadOwnerPanelState();
            } else if (parsed.event === 'message:new' && parsed.payload) {
              if (parsed.payload.sender_id !== currentUser.id) {
                loadNotificationsAndChats();
              }
            } else if (parsed.event === 'chat:read') {
              loadNotificationsAndChats();
            } else if (parsed.event === 'post:created' && parsed.payload) {
              if (parsed.payload.original_post_id) {
                setRepostCache((prev) =>
                  prev.some((p) => p.id === parsed.payload.id) ? prev : [parsed.payload, ...prev]
                );
              } else {
                setPosts((prev) => {
                  if (prev.some((p) => p.id === parsed.payload.id)) return prev;
                  return [parsed.payload, ...prev];
                });
              }
              setActivitySyncVersion((v) => v + 1);
            } else if (parsed.event === 'post:deleted' && parsed.payload?.id) {
              setPosts((prev) => prev.filter((p) => p.id !== parsed.payload.id));
              setRepostCache((prev) => prev.filter((p) => p.id !== parsed.payload.id));
              setActivitySyncVersion((v) => v + 1);
            } else if (parsed.event === 'post:updated' && parsed.payload?.id) {
              const patchPost = (p: Post) => ({
                ...p,
                ...(typeof parsed.payload.likes_count === 'number'
                  ? { likes_count: parsed.payload.likes_count }
                  : {}),
                ...(typeof parsed.payload.comments_count === 'number'
                  ? { comments_count: parsed.payload.comments_count }
                  : {}),
                ...(typeof parsed.payload.views_count === 'number'
                  ? { views_count: parsed.payload.views_count }
                  : {}),
                ...(typeof parsed.payload.is_pinned === 'boolean'
                  ? {
                      is_pinned: parsed.payload.is_pinned,
                      pinned_at: parsed.payload.pinned_at ?? null,
                      pinned_scope: parsed.payload.pinned_scope ?? null,
                    }
                  : {}),
              });
              setPosts((prev) => prev.map((p) => (p.id === parsed.payload.id ? patchPost(p) : p)));
              setRepostCache((prev) =>
                prev.map((p) => (p.id === parsed.payload.id ? patchPost(p) : p))
              );
              setFocusedPost((prev) =>
                prev && prev.id === parsed.payload.id ? patchPost(prev) : prev
              );
              setActivitySyncVersion((v) => v + 1);
            } else if (parsed.event === 'player:updated') {
              if (parsed.payload?.player) {
                patchAuthorAcrossFeed(parsed.payload.player);
              } else {
                loadFeedAndStories(true);
              }
              setActivitySyncVersion((v) => v + 1);
            } else if (parsed.event === 'story:updated') {
              loadFeedAndStories(true);
            }
          } catch {
            // ignore malformed ws message
          }
        };

        ws.onclose = () => {
          if (pingTimer) {
            clearInterval(pingTimer);
            pingTimer = null;
          }
          wsFailures += 1;
          if (!closedByCleanup) {
            const delayMs = Math.min(10000, 1500 * Math.max(1, wsFailures));
            reconnectTimer = setTimeout(connect, delayMs);
          }
        };
      } catch {
        // Ignore WebSocket errors in restricted WebViews
      }
    };

    const onPageHide = () => {
      closedByCleanup = true;
      wsRef.current?.close();
    };
    window.addEventListener('pagehide', onPageHide);

    connect();

    return () => {
      closedByCleanup = true;
      window.removeEventListener('pagehide', onPageHide);
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [currentUser?.id, currentUser?.is_guest, loadFeedAndStories, loadNotificationsAndChats, loadOwnerPanelState, showTransferToast]);

  const handleOpenProfile = (username: string, targetPlayerId?: string) => {
    const isExplicitOtherPlayer = Boolean(
      targetPlayerId && currentUser?.id && targetPlayerId !== currentUser.id
    );
    if (
      !isExplicitOtherPlayer &&
      currentUser &&
      username.toLowerCase() === currentUser.username.toLowerCase()
    ) {
      setViewingUsername(null);
      setActiveTab('profile');
    } else {
      setViewingUsername(username);
    }
  };

  const handleOwnerUnfollowed = useCallback(() => {
    setViewingUsername(null);
    setChatOpen(false);
    setNotifOpen(false);
    setCreateMode(null);
    setCommentsPost(null);
    setFocusedPost(null);
    setStoryViewerIndex(null);
    setTransferOpen(false);
    setTransferInitialRecipient(null);
    setOwnerPanelOpen(false);
    setActiveTab('feed');
    setCurrentUser((prev) => (prev && !prev.is_owner ? { ...prev, follows_owner: false } : prev));
  }, []);

  const handleCurrentUserUpdated = (updated: Player) => {
    const merged: Player = {
      ...updated,
      auth_mode: updated.auth_mode ?? currentUser?.auth_mode,
      auth_source: updated.auth_source ?? currentUser?.auth_source,
      has_telegram_username: updated.has_telegram_username ?? currentUser?.has_telegram_username,
      follows_owner: updated.follows_owner ?? currentUser?.follows_owner,
      joined_channel: updated.joined_channel ?? currentUser?.joined_channel,
      is_guest: updated.is_guest ?? currentUser?.is_guest,
    };
    setCurrentUser(merged);
    saveAccountBackupSnapshot(merged);
    persistProfileEditsLocally({
      player: merged,
      name: merged.name,
      avatar_url: merged.avatar_url,
      username: merged.username,
      bio: merged.bio || '',
    });
    if (!merged.is_guest) {
      setAllPlayers((prev) => prev.map((p) => (p.id === merged.id ? { ...p, ...merged } : p)));
      loadFeedAndStories();
    }
  };

  const requireTelegramToast = useCallback(() => {
    if (isTelegramMiniApp) {
      if (currentUser?.is_guest) {
        const check = extractTelegramAuth(true);
        if (check.tgUser?.id || check.initData) {
          bootstrap(true);
        }
      }
      return;
    }
    if (currentUser?.is_guest) {
      enterWebAuth();
      return;
    }
    showTransferToast({
      id: `tg-only-${Date.now()}`,
      kind: 'sent',
      text: 'Masuk terlebih dahulu untuk menggunakan fitur ini.',
    });
  }, [bootstrap, currentUser?.is_guest, enterWebAuth, extractTelegramAuth, isTelegramMiniApp, showTransferToast]);

  const handleToggleLike = async (post: Post) => {
    if (currentUser?.is_guest) {
      requireTelegramToast();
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
    if (currentUser?.is_guest) {
      requireTelegramToast();
      return;
    }
    const res = await api.createPost({
      original_post_id: origPost.id,
      repost_caption: repostCaption || undefined,
      media_type: 'text',
    });
    if (res.post) {
      setRepostCache((prev) => (prev.some((p) => p.id === res.post.id) ? prev : [res.post, ...prev]));
    }
    setActivitySyncVersion((v) => v + 1);
    showTransferToast({
      id: `repost-${Date.now()}`,
      kind: 'sent',
      text: 'Berhasil direpost! Tersimpan di tab Repost profil kamu.',
    });
  };

  const handleDeletePost = async (postId: string) => {
    if (currentUser?.is_guest) {
      requireTelegramToast();
      return;
    }
    await api.deletePost(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setRepostCache((prev) => prev.filter((p) => p.id !== postId));
  };

  const applyPostPinPatch = useCallback(
    (
      postId: string,
      pinPatch: { is_pinned: boolean; pinned_at: string | null; pinned_scope: 'feed' | 'profile' | null }
    ) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...pinPatch } : p)));
      setRepostCache((prev) => prev.map((p) => (p.id === postId ? { ...p, ...pinPatch } : p)));
      setFocusedPost((prev) => (prev && prev.id === postId ? { ...prev, ...pinPatch } : prev));
    },
    []
  );

  const handleTogglePin = async (post: Post, scope?: 'feed' | 'profile', unpin?: boolean) => {
    if (currentUser?.is_guest) {
      requireTelegramToast();
      return;
    }
    const res = await api.pinPost(post.id, scope, unpin);
    const pinPatch = {
      is_pinned: res.is_pinned,
      pinned_at: res.pinned_at,
      pinned_scope: res.pinned_scope,
    };
    applyPostPinPatch(post.id, pinPatch);
    setActivitySyncVersion((v) => v + 1);
    return res;
  };

  const handleBlockUser = async (target: Player) => {
    if (currentUser?.is_guest) {
      requireTelegramToast();
      return;
    }
    const res = await api.block(target.id);
    if (
      !currentUser?.is_owner &&
      (res.follows_owner === false || target.is_owner || target.telegram_id === 6189849073)
    ) {
      handleOwnerUnfollowed();
      return;
    }
    await loadFeedAndStories();
  };

  const markSingleNotificationRead = useCallback(async (notif: NotificationItem) => {
    if (notif.is_read) return;
    optimisticReadNotifIdsRef.current.add(notif.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
    );
    try {
      await api.markNotificationRead(notif.id);
    } catch {
      // Keep optimistic read state on transient failure; will sync on next open if needed
    }
  }, []);

  const handleSelectNotification = async (notif: NotificationItem) => {
    const markPromise = markSingleNotificationRead(notif);
    setNotifOpen(false);
    await markPromise;

    if (notif.type === 'story_reply' && notif.from_player) {
      setChatInitialPeer(notif.from_player);
      setChatOpen(true);
      return;
    }

    if (notif.post_id) {
      try {
        const res = await api.getPost(notif.post_id);
        if (res.post) {
          setFocusedPost(res.post);
          return;
        }
      } catch {
        // fallback to profile
      }
    }

    if (notif.from_player) {
      handleOpenProfile(notif.from_player.username);
    }
  };

  // ERROR STATE
  if (bootState === 'error') {
    return (
      <div className="min-h-dvh flex justify-center" style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}>
        <div
          className="w-full max-w-[480px] min-h-dvh sm:border-x flex flex-col items-center justify-center gap-3 px-6 text-center"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <BrandLogo size="md" />
          <p className="text-[13px] max-w-[320px]" style={{ color: 'var(--nz-text-muted)' }}>
            {bootError || 'Gagal memuat aplikasi. Periksa koneksi kamu.'}
          </p>
          <div className="mt-1 flex items-center justify-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                autoRetryCountRef.current = 0;
                bootstrap();
              }}
              className="h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Coba Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 border hover:opacity-90"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text)',
              }}
            >
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // WEB BROWSER LOGIN / REGISTRATION (NON-EMAIL)
  if (bootState === 'web_auth') {
    return (
      <Suspense
        fallback={
          <div className="min-h-dvh flex items-center justify-center text-[13px]" style={{ background: 'var(--nz-bg)', color: 'var(--nz-text-muted)' }}>
            Memuat halaman masuk...
          </div>
        }
      >
        <WebAuthScreen
          onAuthSuccess={handleWebAuthSuccess}
          onBrowseGuest={enterGuestPreview}
        />
      </Suspense>
    );
  }

  // TELEGRAM LOGIN REQUIRED OR STATIC HOST NOTICE
  if (bootState === 'telegram_required' || bootState === 'static_host') {
    const isStatic = bootState === 'static_host';
    return (
      <div className="min-h-dvh flex justify-center" style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}>
        <div
          className="w-full max-w-[480px] min-h-dvh sm:border-x flex flex-col"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <header
            className="h-[48px] px-4 border-b flex items-center justify-between"
            style={{ background: 'var(--nz-header-bg)', borderColor: 'var(--nz-border)' }}
          >
            <BrandLogo size="sm" />
          </header>
          <main className="flex-1 flex items-center justify-center p-6">
            <div
              className="w-full border rounded-[16px] p-5 flex flex-col items-center text-center gap-3"
              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
            >
              <div
                className="w-11 h-11 rounded-full border flex items-center justify-center"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-accent-text)',
                }}
              >
                {isStatic ? (
                  <Database className="w-5 h-5" strokeWidth={1.75} />
                ) : (
                  <Send className="w-5 h-5" strokeWidth={1.75} />
                )}
              </div>
              <h1 className="font-display text-[16px] font-bold tracking-[-0.4px]">
                {isStatic ? 'Server API Belum Terhubung' : 'Akses Khusus Pengguna Telegram'}
              </h1>
              <p className="text-[13px] leading-[1.55] max-w-[330px]" style={{ color: 'var(--nz-text-muted)' }}>
                {isStatic
                  ? 'URL Mini App saat ini mengarah ke hosting statis tanpa server API & Supabase. Gunakan URL server Node/Cloud Run yang aktif agar semua postingan & profil Telegram sinkron untuk semua pengguna.'
                  : 'Akun tamu atau anonim tidak diizinkan. Buka NONGKRONG ZONE langsung lewat tombol Mini App di Bot Telegram menggunakan akun Telegram kamu.'}
              </p>
              <div className="mt-1 flex items-center justify-center gap-2 flex-wrap">
                {!isTelegramMiniApp && !isStatic && (
                  <button
                    type="button"
                    onClick={() => enterGuestPreview()}
                    className="h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <span>Lihat sebagai Guest</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => bootstrap(false)}
                  className="h-9 px-4 rounded-full border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  style={
                    !isTelegramMiniApp && !isStatic
                      ? {
                          background: 'var(--nz-elevated)',
                          borderColor: 'var(--nz-border)',
                          color: 'var(--nz-text)',
                        }
                      : { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  }
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Coba Lagi</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="h-9 px-4 rounded-full border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                >
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // UNCONFIGURED SUPABASE SECRETS NOTICE
  if (bootState === 'unconfigured' || !currentUser) {
    return (
      <div className="min-h-dvh flex justify-center" style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}>
        <div
          className="w-full max-w-[480px] min-h-dvh sm:border-x flex flex-col"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <header
            className="h-[48px] px-4 border-b flex items-center justify-between"
            style={{ background: 'var(--nz-header-bg)', borderColor: 'var(--nz-border)' }}
          >
            <BrandLogo size="sm" />
          </header>
          <main className="flex-1 flex items-center justify-center p-6">
            <div
              className="w-full border rounded-[14px] p-5 flex flex-col gap-3"
              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
            >
              <div className="flex items-center gap-2.5" style={{ color: 'var(--nz-text)' }}>
                <Database className="w-5 h-5" style={{ color: 'var(--nz-accent)' }} strokeWidth={1.5} />
                <h1 className="font-display text-[16px] font-bold tracking-[-0.5px]">
                  Koneksi Supabase Diperlukan
                </h1>
              </div>
              <p className="text-[13px] leading-[1.5]" style={{ color: 'var(--nz-text-muted)' }}>
                Tambahkan variabel{' '}
                <span className="font-medium" style={{ color: 'var(--nz-text)' }}>
                  {missingEnv.join(' & ') || 'SUPABASE_URL & SUPABASE_ANON_KEY'}
                </span>{' '}
                pada panel Secrets di Settings agar aplikasi terhubung ke database Supabase kamu.
              </p>
              <button
                type="button"
                onClick={() => bootstrap(false)}
                className="mt-1 h-9 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 self-start hover:opacity-90"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Coba Lagi</span>
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const isCurrentUserOwner = Boolean(
    currentUser &&
      (currentUser.is_owner ||
        currentUser.role === 'owner' ||
        currentUser.telegram_id === 6189849073)
  );

  const isWebAuthUser = Boolean(!isTelegramMiniApp || currentUser.auth_mode === 'web');

  const mustFollowOwner = Boolean(
    sessionAuthVerified &&
      currentUser &&
      !currentUser.is_guest &&
      !isCurrentUserOwner &&
      (currentUser.follows_owner !== true || (!isWebAuthUser && currentUser.joined_channel !== true))
  );

  return (
    <BordersProvider playerId={currentUser.id}>
    {mustFollowOwner ? (
      <Suspense
        fallback={
          <div className="min-h-dvh flex items-center justify-center text-[13px]" style={{ background: 'var(--nz-bg)', color: 'var(--nz-text-muted)' }}>
            Memuat verifikasi akun...
          </div>
        }
      >
        <FollowOwnerGate
          currentUser={currentUser}
          ownerPlayer={ownerPlayer}
          isWebBrowser={isWebAuthUser}
          onFollowedOwner={(resolvedOwner) => {
            setOwnerPlayer(resolvedOwner);
            setCurrentUser((prev) =>
              prev
                ? {
                    ...prev,
                    follows_owner: true,
                    joined_channel: true,
                    following_count: prev.follows_owner
                      ? prev.following_count || 0
                      : (prev.following_count || 0) + 1,
                  }
                : prev
            );
            Promise.allSettled([loadFeedAndStories(false, true, true), loadNotificationsAndChats()]).catch(() => {});
          }}
        />
      </Suspense>
    ) : (
    <div
      className={`${
        activeTab === 'nobar' && !viewingUsername && nobarInRoom ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      } flex justify-center`}
      style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}
    >
      <div
        className={`w-full max-w-[480px] ${
          activeTab === 'nobar' && !viewingUsername && nobarInRoom
            ? 'h-dvh overflow-hidden'
            : 'min-h-dvh'
        } sm:border-x sm:shadow-[0_0_64px_-24px_rgba(0,0,0,0.75)] flex flex-col relative`}
        style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)' }}
      >
        {/* Sleek Frosted 54px Luxury Header */}
        {!(activeTab === 'nobar' && !viewingUsername && nobarInRoom) && (
        <header
          className="sticky top-0 z-30 h-[54px] px-4 border-b flex items-center justify-between nz-glass-bar"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 65%, transparent)' }}
        >
          <button
            type="button"
            onClick={() => {
              setViewingUsername(null);
              setActiveTab('feed');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 nz-press"
            aria-label="NONGKRONG ZONE Beranda"
          >
            <BrandLogo size="sm" />
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setViewingUsername(null);
                setActiveTab('explore');
              }}
              className="relative w-10 h-10 rounded-full flex items-center justify-center transition-colors nz-press"
              style={
                !viewingUsername && activeTab === 'explore'
                  ? { background: 'color-mix(in srgb, var(--nz-accent) 16%, transparent)' }
                  : undefined
              }
              aria-label="Jelajah & Cari"
            >
              <Search3DIcon size={20} active={!viewingUsername && activeTab === 'explore'} />
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentUser?.is_guest) {
                  requireTelegramToast();
                  return;
                }
                loadNotificationsAndChats();
                setNotifOpen(true);
              }}
              className="relative w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors nz-press"
              aria-label="Notifikasi"
            >
              <Bell3DIcon size={20} active={unreadNotifs > 0} />
              {unreadNotifs > 0 && (
                <span
                  className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm ring-2"
                  style={{
                    background: 'var(--nz-btn-bg)',
                    color: 'var(--nz-btn-text)',
                    ['--tw-ring-color' as string]: 'var(--nz-bg-solid)',
                  }}
                >
                  {unreadNotifs > 99 ? '99+' : unreadNotifs}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentUser?.is_guest) {
                  requireTelegramToast();
                  return;
                }
                setChatInitialPeer(null);
                setChatOpen(true);
              }}
              className="relative w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors nz-press"
              aria-label="Obrolan"
            >
              <Chat3DIcon size={20} active={unreadChats > 0} />
              {unreadChats > 0 && (
                <span
                  className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm ring-2"
                  style={{
                    background: 'var(--nz-btn-bg)',
                    color: 'var(--nz-btn-text)',
                    ['--tw-ring-color' as string]: 'var(--nz-bg-solid)',
                  }}
                >
                  {unreadChats > 99 ? '99+' : unreadChats}
                </span>
              )}
            </button>
          </div>
        </header>
        )}

        {/* Main Scroll Content */}
        <main
          className={`flex-1 ${
            activeTab === 'nobar' && !viewingUsername && nobarInRoom
              ? 'min-h-0 flex flex-col overflow-hidden'
              : ''
          }`}
        >
          {viewingUsername ? (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat profil...
                </div>
              }
            >
              <ProfileView
                username={viewingUsername}
                currentUser={currentUser}
                initialPosts={profileSeedPosts}
                knownPlayers={allPlayers}
                onBack={() => setViewingUsername(null)}
                onOpenProfile={handleOpenProfile}
                onOpenChatWith={(peer) => {
                  setChatInitialPeer(peer);
                  setChatOpen(true);
                }}
                onCurrentUserUpdated={handleCurrentUserUpdated}
                onOwnerUnfollowed={handleOwnerUnfollowed}
                onOpenComments={setCommentsPost}
                onOpenStore={(subTab = 'border') => {
                  setViewingUsername(null);
                  setStoreSubTab(subTab);
                  setActiveTab('store');
                }}
                onGiftCelebration={({ gift, sender, recipientName, note }) => {
                  setActiveGiftCelebration({
                    id: `gift-profile-${Date.now()}`,
                    gift,
                    sender,
                    recipientName,
                    note: note || null,
                    combo: 1,
                  });
                }}
                onOpenTransferCoin={openTransferModal}
                onRequireTelegram={requireTelegramToast}
                onPostCreatedOrReposted={(newPost) => {
                  if (newPost?.original_post_id) {
                    setRepostCache((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
                  } else if (newPost) {
                    setPosts((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
                  }
                  setActivitySyncVersion((v) => v + 1);
                }}
                onPostDeleted={(postId) => {
                  setPosts((prev) => prev.filter((p) => p.id !== postId));
                  setRepostCache((prev) => prev.filter((p) => p.id !== postId));
                }}
                onPostPinned={applyPostPinPatch}
                syncVersion={activitySyncVersion}
              />
            </Suspense>
          ) : activeTab === 'feed' ? (
            <div className="pb-20">
              {/* Silk Luxury Saldo & Transfer Card */}
              <div className="mx-3 mt-2.5 px-4 py-2.5 rounded-[20px] nz-wallet-strip flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[11px] font-medium truncate" style={{ color: 'var(--nz-text-muted)' }}>
                      {currentUser.is_guest
                        ? 'Saldo Kamu'
                        : `Hai, ${currentUser.name?.split(' ')[0] || `@${currentUser.username}`}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <CoinDisplay
                        coins={currentUser.balance ?? currentUser.coins}
                        isOwner={isCurrentUserOwner}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isCurrentUserOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        loadOwnerPanelState();
                        setOwnerPanelOpen(true);
                      }}
                      className="h-9 px-3 rounded-full border text-[11.5px] font-bold inline-flex items-center gap-1.5 nz-press"
                      style={{
                        background: 'linear-gradient(180deg, rgba(212,175,55,0.2), rgba(180,83,9,0.22))',
                        borderColor: 'rgba(212,175,55,0.55)',
                        color: '#FFD60A',
                      }}
                    >
                      <Crown className="w-3.5 h-3.5 text-[#FFD60A]" strokeWidth={2.2} />
                      <span>Owner</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openTransferModal(null)}
                    className="h-9 px-3.5 rounded-full nz-btn-3d text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span>Transfer</span>
                  </button>
                </div>
              </div>

              {/* Browser Guest Banner (allows direct login on Web) */}
              {!isTelegramMiniApp && currentUser.is_guest && !chromeBannerDismissed && (
                <div
                  className="mx-3 mt-1.5 mb-1 px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2.5"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: 'var(--nz-accent)',
                    color: 'var(--nz-text)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Send className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-accent-text)' }} strokeWidth={2} />
                    <p className="text-[12px] font-medium leading-snug">
                      Mode Tamu — Masuk dengan akun Telegram atau buat akun web untuk fitur lengkap.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={enterWebAuth}
                      className="h-7 px-3 rounded-full text-[11px] font-bold"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => setChromeBannerDismissed(true)}
                      className="p-1 shrink-0 hover:opacity-80"
                      style={{ color: 'var(--nz-text-muted)' }}
                      aria-label="Tutup banner"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Owner Broadcasts & WIB Bagi-Bagi Coin */}
              <HomeOwnerBanners
                broadcasts={activeBroadcasts}
                giveaways={giveaways}
                isOwner={isCurrentUserOwner}
                onOpenOwnerPanel={() => {
                  loadOwnerPanelState();
                  setOwnerPanelOpen(true);
                }}
                onClaimGiveaway={async (giveawayId) => {
                  if (currentUser?.is_guest) {
                    requireTelegramToast();
                    return;
                  }
                  const res = await api.claimGiveaway(giveawayId);
                  setGiveaways((prev) =>
                    prev.map((g) => {
                      if (g.id !== giveawayId) return g;
                      const nextCount = Number(res.claimedCount ?? g.claimed_count + 1);
                      return {
                        ...g,
                        claimed_count: nextCount,
                        claimed_by_me: true,
                        ...(res.rewardType === 'border' ? { already_owned: true } : {}),
                        status: nextCount >= g.max_winners ? 'ended' : g.status,
                      };
                    })
                  );
                  if (res.rewardType === 'border') {
                    showTransferToast({
                      id: `claim-border-${giveawayId}-${Date.now()}`,
                      kind: 'received',
                      text: `Selamat! Kamu dapat border "${res.border?.name || 'Baru'}" dari Bagi-Bagi Border!`,
                    });
                  } else if (res.rewardType === 'gift') {
                    if (res.gift) {
                      setActiveGiftCelebration({
                        id: `claim-gift-${giveawayId}-${Date.now()}`,
                        gift: res.gift,
                        sender:
                          ownerPlayer ||
                          allPlayers.find((p) => p.is_owner || p.telegram_id === 6189849073) ||
                          null,
                        recipientName: currentUser.username,
                        note: 'Hadiah Bagi-Bagi Gift dari Owner',
                        combo: 1,
                      });
                    }
                    showTransferToast({
                      id: `claim-gift-toast-${giveawayId}-${Date.now()}`,
                      kind: 'received',
                      text: `Selamat! Kamu dapat gift "${res.gift?.name || 'Baru'}" dari Bagi-Bagi Gift!`,
                    });
                  } else {
                    setCurrentUser((prev) =>
                      prev && !prev.is_owner
                        ? { ...prev, coins: res.newCoins, balance: res.newCoins }
                        : prev
                    );
                    showTransferToast({
                      id: `claim-${giveawayId}-${Date.now()}`,
                      kind: 'received',
                      text: `Selamat! Kamu dapat +${formatNumber(res.amount)} coin dari Bagi-Bagi Coin!`,
                    });
                  }
                  broadcastOwnerPanelUpdate();
                  void Promise.allSettled([loadOwnerPanelState(), loadNotificationsAndChats()]);
                }}
              />

              <StoryBar
                currentUser={currentUser}
                storyGroups={storyGroups}
                onOpenStoryGroup={(idx) => setStoryViewerIndex(idx)}
                onCreateStory={() => {
                  if (currentUser?.is_guest) {
                    requireTelegramToast();
                    return;
                  }
                  setCreateMode('story');
                }}
              />

              {(!initialFeedReady || loadingFeed) && homePosts.length === 0 ? (
                <div className="px-3 py-2 flex flex-col gap-3">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-[22px] nz-surface-card animate-pulse"
                    >
                      <div className="flex items-center gap-2.5 mb-3">
                        <div className="w-10 h-10 rounded-full" style={{ background: 'var(--nz-elevated)' }} />
                        <div className="flex-1 flex flex-col gap-1.5">
                          <div className="h-3 w-32 rounded-full" style={{ background: 'var(--nz-elevated)' }} />
                          <div className="h-2.5 w-20 rounded-full" style={{ background: 'var(--nz-elevated)', opacity: 0.7 }} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-11/12 rounded-full" style={{ background: 'var(--nz-elevated)' }} />
                        <div className="h-3 w-3/4 rounded-full" style={{ background: 'var(--nz-elevated)', opacity: 0.85 }} />
                      </div>
                      {idx === 0 && (
                        <div className="mt-3 h-48 w-full rounded-[16px]" style={{ background: 'var(--nz-elevated)', opacity: 0.65 }} />
                      )}
                    </div>
                  ))}
                </div>
              ) : homePosts.length === 0 ? (
                <div
                  className="mx-3 mt-3 py-14 px-6 rounded-[24px] nz-surface-card flex flex-col items-center justify-center gap-2.5 text-center"
                  style={{ color: 'var(--nz-text-muted)' }}
                >
                  <CuteEmptyFeed size={76} />
                  <div className="font-display text-[14.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Beranda masih sepi nih
                  </div>
                  <p className="text-[12.5px] max-w-[240px]">
                    Yuk bagikan cerita atau postingan pertamamu biar suasana makin ramai!
                  </p>
                </div>
              ) : (
                homePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    onOpenProfile={handleOpenProfile}
                    onToggleLike={handleToggleLike}
                    onOpenComments={setCommentsPost}
                    onRepost={handleRepost}
                    onDeletePost={handleDeletePost}
                    onBlockUser={handleBlockUser}
                    onTogglePin={async (p, scope, unpin) => {
                      await handleTogglePin(p, scope, unpin);
                    }}
                  />
                ))
              )}
            </div>
          ) : activeTab === 'nobar' && currentUser ? (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Menyiapkan bioskop nobar...
                </div>
              }
            >
              <NobarView
                currentUser={currentUser}
                allPlayers={allPlayers}
                sendWsEvent={sendWsEvent}
                onOpenProfile={handleOpenProfile}
                onRequireTelegram={requireTelegramToast}
                onGiftCelebration={(cel) => setActiveGiftCelebration(cel)}
                onCurrentUserCoinsChange={(coins) =>
                  setCurrentUser((prev) =>
                    prev && !prev.is_owner ? { ...prev, coins, balance: coins } : prev
                  )
                }
                onActiveRoomChange={setNobarInRoom}
                onBack={() => {
                  setNobarInRoom(false);
                  setViewingUsername(null);
                  setActiveTab('feed');
                }}
              />
            </Suspense>
          ) : activeTab === 'game' ? (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat arena game...
                </div>
              }
            >
              <ComingSoonView
                mode="game"
                onBack={() => {
                  setViewingUsername(null);
                  setActiveTab('feed');
                }}
              />
            </Suspense>
          ) : activeTab === 'explore' ? (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat jelajah...
                </div>
              }
            >
              <ExploreView
                currentUser={currentUser}
                onOpenProfile={handleOpenProfile}
                onOpenComments={setCommentsPost}
                onRequireTelegram={requireTelegramToast}
                onTogglePin={handleTogglePin}
                onReposted={(repost) => {
                  if (repost) {
                    setRepostCache((prev) => (prev.some((p) => p.id === repost.id) ? prev : [repost, ...prev]));
                  }
                  setActivitySyncVersion((v) => v + 1);
                  showTransferToast({
                    id: `repost-explore-${Date.now()}`,
                    kind: 'sent',
                    text: 'Berhasil direpost! Tersimpan di tab Repost profil kamu.',
                  });
                }}
              />
            </Suspense>
          ) : activeTab === 'store' ? (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat store...
                </div>
              }
            >
              <StoreView
                currentUser={currentUser}
                allPlayers={allPlayers}
                ownerPlayer={ownerPlayer}
                initialSubTab={storeSubTab}
                onPlayerUpdated={(updated) => {
                  setCurrentUser(updated);
                  loadFeedAndStories(true);
                }}
                onRequireTelegram={requireTelegramToast}
                onOpenChatWithOwner={(prefillText) => {
                  const targetOwner =
                    ownerPlayer ||
                    allPlayers.find((p) => p.is_owner || p.telegram_id === 6189849073) ||
                    null;
                  if (!targetOwner) {
                    requireTelegramToast();
                    return;
                  }
                  setChatInitialPeer(targetOwner);
                  setChatInitialDraft(prefillText || null);
                  setChatOpen(true);
                }}
                onOpenChatWithPeer={(peer, prefillText) => {
                  if (currentUser?.is_guest) {
                    requireTelegramToast();
                    return;
                  }
                  setChatInitialPeer(peer);
                  setChatInitialDraft(prefillText || null);
                  setChatOpen(true);
                }}
                onGiftCelebration={({ gift, sender, recipientName, note }) => {
                  setActiveGiftCelebration({
                    id: `gift-store-${Date.now()}`,
                    gift,
                    sender,
                    recipientName,
                    note: note || null,
                    combo: 1,
                  });
                }}
              />
            </Suspense>
          ) : (
            <Suspense
              fallback={
                <div className="py-16 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat profil...
                </div>
              }
            >
              <ProfileView
                username={currentUser.username}
                currentUser={currentUser}
                initialPosts={profileSeedPosts}
                knownPlayers={allPlayers}
                onOpenProfile={handleOpenProfile}
                onOpenChatWith={(peer) => {
                  setChatInitialPeer(peer);
                  setChatOpen(true);
                }}
                onCurrentUserUpdated={handleCurrentUserUpdated}
                onOwnerUnfollowed={handleOwnerUnfollowed}
                onOpenComments={setCommentsPost}
                onOpenStore={(subTab = 'border') => {
                  setViewingUsername(null);
                  setStoreSubTab(subTab);
                  setActiveTab('store');
                }}
                onGiftCelebration={({ gift, sender, recipientName, note }) => {
                  setActiveGiftCelebration({
                    id: `gift-profile-${Date.now()}`,
                    gift,
                    sender,
                    recipientName,
                    note: note || null,
                    combo: 1,
                  });
                }}
                onOpenTransferCoin={openTransferModal}
                onOpenOwnerPanel={() => {
                  loadOwnerPanelState();
                  setOwnerPanelOpen(true);
                }}
                onLogout={handleLogout}
                onRequireTelegram={requireTelegramToast}
                onPostCreatedOrReposted={(newPost) => {
                  if (newPost?.original_post_id) {
                    setRepostCache((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
                  } else if (newPost) {
                    setPosts((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
                  }
                  setActivitySyncVersion((v) => v + 1);
                }}
                onPostDeleted={(postId) => {
                  setPosts((prev) => prev.filter((p) => p.id !== postId));
                  setRepostCache((prev) => prev.filter((p) => p.id !== postId));
                }}
                onPostPinned={applyPostPinPatch}
                syncVersion={activitySyncVersion}
              />
            </Suspense>
          )}
        </main>

        {/* Sleek Minimal Frosted Bottom Navigation Dock */}
        {!(activeTab === 'nobar' && !viewingUsername && nobarInRoom) && (
        <nav
          className="sticky bottom-0 z-30 border-t pb-safe nz-glass-bar"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 65%, transparent)' }}
        >
          <div className="grid grid-cols-6 h-[60px] items-center px-1.5">
            {(
              [
                { id: 'feed', label: 'Home', Icon3D: Home3DIcon },
                { id: 'nobar', label: 'Nobar', Icon3D: Nobar3DIcon },
              ] as const
            ).map((tab) => {
              const Icon3D = tab.Icon3D;
              const active = !viewingUsername && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setViewingUsername(null);
                    setActiveTab(tab.id);
                  }}
                  className="relative h-full flex flex-col items-center justify-center gap-0.5 nz-press whitespace-nowrap"
                  style={{ color: active ? 'var(--nz-accent-text)' : 'var(--nz-text-muted)' }}
                  aria-label={tab.label}
                >
                  <span
                    className="px-3 py-1 rounded-full flex items-center justify-center transition-all"
                    style={
                      active
                        ? { background: 'color-mix(in srgb, var(--nz-accent) 14%, transparent)' }
                        : undefined
                    }
                  >
                    <Icon3D size={20} active={active} />
                  </span>
                  <span className={`text-[10px] leading-none ${active ? 'font-bold' : 'font-medium opacity-80'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                if (currentUser?.is_guest) {
                  requireTelegramToast();
                  return;
                }
                setCreateMode('post');
              }}
              className="h-full flex flex-col items-center justify-center gap-0.5 whitespace-nowrap nz-press"
              style={{ color: 'var(--nz-text)' }}
              aria-label="Post"
            >
              <span
                className="w-10 h-8 rounded-[12px] nz-btn-3d flex items-center justify-center"
                style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
              >
                <PlusSquare className="w-[18px] h-[18px]" strokeWidth={2.25} />
              </span>
              <span className="text-[10px] font-bold leading-none">Post</span>
            </button>

            {(
              [
                { id: 'game', label: 'Game', Icon3D: Game3DIcon },
                { id: 'store', label: 'Store', Icon3D: Store3DIcon },
                { id: 'profile', label: 'Profil', Icon3D: Profile3DIcon },
              ] as const
            ).map((tab) => {
              const Icon3D = tab.Icon3D;
              const active = !viewingUsername && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setViewingUsername(null);
                    setActiveTab(tab.id);
                  }}
                  className="relative h-full flex flex-col items-center justify-center gap-0.5 nz-press whitespace-nowrap"
                  style={{ color: active ? 'var(--nz-accent-text)' : 'var(--nz-text-muted)' }}
                  aria-label={tab.label}
                >
                  <span
                    className="px-3 py-1 rounded-full flex items-center justify-center transition-all"
                    style={
                      active
                        ? { background: 'color-mix(in srgb, var(--nz-accent) 14%, transparent)' }
                        : undefined
                    }
                  >
                    <Icon3D size={20} active={active} />
                  </span>
                  <span className={`text-[10px] leading-none ${active ? 'font-bold' : 'font-medium opacity-80'}`}>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
        )}

        {/* Story Viewer Modal */}
        {storyViewerIndex !== null && storyGroups[storyViewerIndex] && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center text-[13px] text-white/80">Memuat story...</div>}>
            <StoryViewer
              storyGroups={storyGroups}
              initialGroupIndex={storyViewerIndex}
              currentUser={currentUser}
              onClose={() => {
                setStoryViewerIndex(null);
                loadFeedAndStories();
              }}
              onStoryDeleted={loadFeedAndStories}
              onStoryViewed={(storyId) => {
                setStoryGroups((prev) =>
                  prev.map((g) => {
                    const hasTarget = g.stories.some((s) => s.id === storyId);
                    if (!hasTarget) return g;
                    const nextStories = g.stories.map((s) =>
                      s.id === storyId ? { ...s, viewed_by_me: true } : s
                    );
                    return {
                      ...g,
                      stories: nextStories,
                      has_unseen: nextStories.some((s) => !s.viewed_by_me),
                    };
                  })
                );
              }}
              onOpenProfile={handleOpenProfile}
              onOpenDmChat={(peer) => {
                setChatInitialPeer(peer);
                setChatOpen(true);
              }}
            />
          </Suspense>
        )}

        {/* Comments Bottom Sheet */}
        {commentsPost && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center text-[13px] text-white/80">Memuat komentar...</div>}>
            <CommentsSheet
              post={commentsPost}
              currentUser={currentUser}
              onClose={() => setCommentsPost(null)}
              onOpenProfile={handleOpenProfile}
              onRequireTelegram={requireTelegramToast}
              onCommentsCountChange={(postId, count) => {
                setPosts((prev) =>
                  prev.map((p) => (p.id === postId ? { ...p, comments_count: count } : p))
                );
                setRepostCache((prev) =>
                  prev.map((p) => (p.id === postId ? { ...p, comments_count: count } : p))
                );
                setCommentsPost((prev) =>
                  prev && prev.id === postId ? { ...prev, comments_count: count } : prev
                );
                setFocusedPost((prev) =>
                  prev && prev.id === postId ? { ...prev, comments_count: count } : prev
                );
              }}
            />
          </Suspense>
        )}

        {/* Create Post / Story Modal */}
        {createMode && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center text-[13px] text-white/80">Menyiapkan editor...</div>}>
            <CreateModal
              initialMode={createMode}
              currentUser={currentUser}
              allPlayers={allPlayers}
              onClose={() => setCreateMode(null)}
              onCreatedPost={(createdPost) => {
                if (createdPost && !createdPost.original_post_id) {
                  setPosts((prev) =>
                    prev.some((p) => p.id === createdPost.id) ? prev : [createdPost, ...prev]
                  );
                  setActivitySyncVersion((v) => v + 1);
                }
                loadFeedAndStories(true);
              }}
              onCreatedStory={() => loadFeedAndStories(true)}
            />
          </Suspense>
        )}

        {/* Chat Overlay */}
        {chatOpen && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center text-[13px] text-white/80">Membuka obrolan...</div>}>
            <ChatView
              currentUser={currentUser}
              allPlayers={allPlayers}
              initialDmPeer={chatInitialPeer}
              initialDraftText={chatInitialDraft}
              wsEvents={wsEvent}
              sendWsEvent={sendWsEvent}
              onClose={() => {
                setChatOpen(false);
                setChatInitialPeer(null);
                setChatInitialDraft(null);
                loadNotificationsAndChats();
              }}
              onOpenProfile={handleOpenProfile}
            />
          </Suspense>
        )}

        {/* Notifications Overlay */}
        {notifOpen && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center text-[13px] text-white/80">Memuat notifikasi...</div>}>
            <NotificationsView
              notifications={notifications}
              onClose={() => setNotifOpen(false)}
              onMarkAllRead={async () => {
                optimisticReadAllAtRef.current = Date.now();
                setNotifications((prev) => {
                  prev.forEach((n) => optimisticReadNotifIdsRef.current.add(n.id));
                  return prev.map((n) => ({ ...n, is_read: true }));
                });
                await api.markAllNotificationsRead();
              }}
              onMarkOneRead={(notif) => {
                markSingleNotificationRead(notif).catch(() => {});
              }}
              onSelectNotification={handleSelectNotification}
            />
          </Suspense>
        )}

        {/* Focused Post Modal (from notification click) */}
        {focusedPost && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4">
            <div
              className="w-full max-w-[480px] max-h-[90dvh] rounded-[28px] nz-surface-card flex flex-col overflow-hidden nz-modal-enter"
              style={{ color: 'var(--nz-text)' }}
            >
              <div
                className="h-13 px-5 border-b flex items-center justify-between shrink-0"
                style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 65%, transparent)' }}
              >
                <span className="font-display text-[15px] font-bold tracking-tight" style={{ color: 'var(--nz-text)' }}>
                  Postingan
                </span>
                <button
                  type="button"
                  onClick={() => setFocusedPost(null)}
                  className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center"
                  style={{ color: 'var(--nz-text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-1">
                <PostCard
                  variant="embedded"
                  post={focusedPost}
                  currentUser={currentUser}
                  onOpenProfile={(u) => {
                    setFocusedPost(null);
                    handleOpenProfile(u);
                  }}
                  onToggleLike={async (p) => {
                    const res = await api.togglePostLike(p.id);
                    setFocusedPost((prev) =>
                      prev ? { ...prev, liked_by_me: res.liked, likes_count: res.likes_count } : null
                    );
                    setPosts((prev) =>
                      prev.map((item) =>
                        item.id === p.id
                          ? { ...item, liked_by_me: res.liked, likes_count: res.likes_count }
                          : item
                      )
                    );
                  }}
                  onOpenComments={(p) => {
                    setFocusedPost(null);
                    setCommentsPost(p);
                  }}
                  onRepost={handleRepost}
                  onTogglePin={async (p) => {
                    await handleTogglePin(p);
                  }}
                  onDeletePost={async (id) => {
                    await handleDeletePost(id);
                    setFocusedPost(null);
                  }}
                  onBlockUser={async (target) => {
                    await handleBlockUser(target);
                    setFocusedPost(null);
                  }}
                />
              </div>
            </div>
          </div>
        )}
        {/* Transfer Coin Modal */}
        {transferOpen && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center text-[13px] text-white/80">Memuat transfer...</div>}>
            <TransferCoinModal
              currentUser={currentUser}
              allPlayers={allPlayers}
              initialRecipient={transferInitialRecipient}
              onClose={() => {
                setTransferOpen(false);
                setTransferInitialRecipient(null);
              }}
              onTransferSuccess={({ senderCoins, recipient, amount }) => {
                const isSenderOwner = Boolean(
                  currentUser.is_owner ||
                    currentUser.role === 'owner' ||
                    currentUser.telegram_id === 6189849073
                );
                if (!isSenderOwner) {
                  setCurrentUser((prev) => (prev ? { ...prev, coins: senderCoins } : prev));
                }
                setAllPlayers((prev) =>
                  prev.map((p) => (p.id === recipient.id ? { ...p, coins: recipient.coins } : p))
                );
                setTransferOpen(false);
                setTransferInitialRecipient(null);
                showTransferToast({
                  id: `sent-${Date.now()}`,
                  kind: 'sent',
                  text: `Berhasil kirim ${formatNumber(amount)} coin ke @${recipient.username}`,
                });
              }}
            />
          </Suspense>
        )}

        {/* Owner Panel Modal (Broadcast & Bagi-Bagi Coin WIB) */}
        {ownerPanelOpen && isCurrentUserOwner && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center text-[13px] text-white/80">Memuat Panel Owner...</div>}>
            <OwnerPanelModal
              broadcasts={ownerAllBroadcasts}
              giveaways={giveaways}
              stats={ownerStats}
              onClose={() => setOwnerPanelOpen(false)}
              onStateChanged={async () => {
                await loadOwnerPanelState();
                broadcastOwnerPanelUpdate();
              }}
              onViewProfile={(username) => {
                setOwnerPanelOpen(false);
                handleOpenProfile(username);
              }}
              onTransferToUser={(player) => {
                setOwnerPanelOpen(false);
                openTransferModal(player);
              }}
            />
          </Suspense>
        )}

        {/* Real-time Coin Transfer Toast Popup */}
        {transferToast && (
          <div className="fixed top-[58px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-[456px] pointer-events-auto">
            <div
              className="px-4 py-2.5 rounded-full nz-glass-bar border flex items-center gap-3 shadow-2xl"
              style={{
                borderColor: 'color-mix(in srgb, var(--nz-accent) 45%, var(--nz-border))',
                color: 'var(--nz-text)',
              }}
            >
              {transferToast.fromPlayer ? (
                <Avatar player={transferToast.fromPlayer} size={32} />
              ) : (
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  <Send className="w-4 h-4" strokeWidth={2} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[12.5px] font-semibold leading-snug truncate">
                  <AppleEmojiText text={transferToast.text} size={15} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferToast(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 hover:opacity-80"
                style={{ color: 'var(--nz-text-muted)' }}
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        {/* TikTok-Live Gift Celebration Overlay */}
        <GiftCelebrationOverlay
          celebration={activeGiftCelebration}
          onDone={() => setActiveGiftCelebration(null)}
        />
        {/* TikTok-Style 10-Streak Achievement Overlay */}
        <StreakMilestoneOverlay
          celebration={activeStreakMilestone}
          onDone={() => setActiveStreakMilestone(null)}
        />
      </div>
    </div>
    )}
    </BordersProvider>
  );
}

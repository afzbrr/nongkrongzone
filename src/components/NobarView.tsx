import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clapperboard,
  Coins,
  Copy,
  Film,
  Gift,
  Globe,
  Link2,
  Lock,
  Maximize2,
  MessageCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Reply,
  RotateCcw,
  RotateCw,
  Send,
  Smile,
  Sparkles,
  Sticker,
  Trash2,
  Tv,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  GiftItem,
  NobarChatMessage,
  NobarRoom,
  NobarSupportAlert,
  NobarVisibility,
  Player,
  StickerItem,
} from '../types';
import { api } from '../services/api';
import { GIFT_CATALOG } from '../data/storeCatalog';
import { formatNumber, sanitizeMediaUrl } from '../utils/format';
import { AppleEmoji, AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { OwnerBadge } from './PlayerBadges';
import { SendGiftModal } from './SendGiftModal';
import { StickerPicker, StickerPreviewSheet } from './StickerPicker';
import { SwipeToReplyRow } from './SwipeToReplyRow';
import { TransferCoinModal } from './TransferCoinModal';
import type { ActiveGiftCelebration } from './GiftCelebrationOverlay';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface NobarViewProps {
  currentUser: Player;
  allPlayers: Player[];
  sendWsEvent: (event: string, payload: unknown) => void;
  onOpenProfile: (username: string) => void;
  onRequireTelegram: () => void;
  onGiftCelebration: (celebration: ActiveGiftCelebration) => void;
  onCurrentUserCoinsChange: (coins: number) => void;
  onActiveRoomChange?: (inRoom: boolean) => void;
  onBack: () => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

let ytApiPromise: Promise<any> | null = null;
function loadYouTubeIframeApi(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // ignore
        }
      }
      resolve(window.YT);
    };

    const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Gagal memuat pemutar YouTube'));
      };
      document.head.appendChild(tag);
    } else {
      const checkTimer = setInterval(() => {
        if (window.YT && window.YT.Player) {
          clearInterval(checkTimer);
          resolve(window.YT);
        }
      }, 100);
      setTimeout(() => {
        clearInterval(checkTimer);
        if (window.YT && window.YT.Player) resolve(window.YT);
      }, 8000);
    }
  });
  return ytApiPromise;
}

function parseYouTubeUrlClient(rawUrl: string): { videoId: string; canonicalUrl: string } | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 500) return null;
  let candidate = trimmed;
  if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase();
  const allowedHosts = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
    'www.youtu.be',
  ]);
  if (!allowedHosts.has(host)) return null;

  const idRegex = /^[a-zA-Z0-9_-]{11}$/;
  let videoId = '';
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (idRegex.test(seg)) videoId = seg;
  } else {
    const vParam = parsed.searchParams.get('v') || '';
    if (idRegex.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        ['shorts', 'live', 'embed', 'v'].includes(parts[0].toLowerCase()) &&
        idRegex.test(parts[1])
      ) {
        videoId = parts[1];
      }
    }
  }
  if (!videoId) return null;
  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

function formatDurationSec(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

function formatWibClock(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(d)
      .replace(/\./g, ':') + ' WIB'
  );
}

export const NobarView: React.FC<NobarViewProps> = ({
  currentUser,
  allPlayers,
  sendWsEvent,
  onOpenProfile,
  onRequireTelegram,
  onGiftCelebration,
  onCurrentUserCoinsChange,
  onActiveRoomChange,
  onBack,
}) => {
  // Lobby state
  const [publicRooms, setPublicRooms] = useState<NobarRoom[]>([]);
  const [loadingLobby, setLoadingLobby] = useState(true);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);

  // Create room modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createTitle, setCreateTitle] = useState('');
  const [createYtUrl, setCreateYtUrl] = useState('');
  const [createVisibility, setCreateVisibility] = useState<NobarVisibility>('public');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Active room state
  const [activeRoom, setActiveRoom] = useState<NobarRoom | null>(null);
  const [messages, setMessages] = useState<NobarChatMessage[]>([]);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [roomClosedNotice, setRoomClosedNotice] = useState<string | null>(null);

  // Change video modal (Host)
  const [changeVideoOpen, setChangeVideoOpen] = useState(false);
  const [changeYtUrl, setChangeYtUrl] = useState('');
  const [changingVideo, setChangingVideo] = useState(false);
  const [changeVideoError, setChangeVideoError] = useState<string | null>(null);

  // Gift / Coin modals to host
  const [sendGiftOpen, setSendGiftOpen] = useState(false);
  const [transferCoinOpen, setTransferCoinOpen] = useState(false);
  const [supportBanner, setSupportBanner] = useState<NobarSupportAlert | null>(null);
  const supportBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chat state
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [replyTo, setReplyTo] = useState<NobarChatMessage | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [composerStickerOpen, setComposerStickerOpen] = useState(false);
  const [previewStickerMsg, setPreviewStickerMsg] = useState<NobarChatMessage | null>(null);
  const [reactPickerMsgId, setReactPickerMsgId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const lastTypingEmitRef = useRef<number>(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.visualViewport?.height || window.innerHeight : 760
  );

  const triggerNobarReply = (msg: NobarChatMessage) => {
    setReplyTo(msg);
    setReactPickerMsgId(null);
    setComposerEmojiOpen(false);
    setComposerStickerOpen(false);
    setTimeout(() => {
      chatInputRef.current?.focus();
    }, 60);
  };

  // YouTube Player & Sync state
  const theaterContainerRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef<boolean>(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const clockOffsetMsRef = useRef<number>(0);
  const isApplyingRemoteSyncRef = useRef<number>(0);
  const lastSyncRoomRef = useRef<NobarRoom | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [needsUnmuteTap, setNeedsUnmuteTap] = useState(false);
  const [needsViewerTapToPlay, setNeedsViewerTapToPlay] = useState(false);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);

  const supabaseClientRef = useRef<any>(null);
  const realtimeChannelRef = useRef<any>(null);
  const seenSupportIdsRef = useRef<Set<string>>(new Set());
  const presenceViewersRef = useRef<Player[]>([]);
  const lastHostTickPosRef = useRef<{ ts: number; pos: number } | null>(null);
  const autoplayFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapToPlayCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeRoomId = activeRoom?.id || null;
  const isHost = Boolean(activeRoom && activeRoom.host_player_id === currentUser.id);
  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;

  useEffect(() => {
    onActiveRoomChange?.(Boolean(activeRoomId));
    return () => {
      onActiveRoomChange?.(false);
    };
  }, [activeRoomId, onActiveRoomChange]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncVp = () => {
      const nextH = window.visualViewport?.height || window.innerHeight;
      if (Number.isFinite(nextH) && nextH > 200) {
        setViewportHeight(Math.round(nextH));
      }
    };
    syncVp();
    window.addEventListener('resize', syncVp);
    window.visualViewport?.addEventListener('resize', syncVp);
    return () => {
      window.removeEventListener('resize', syncVp);
      window.visualViewport?.removeEventListener('resize', syncVp);
    };
  }, []);

  const hostPlayer = useMemo<Player | null>(() => {
    if (!activeRoom) return null;
    return (
      activeRoom.host ||
      allPlayers.find((p) => p.id === activeRoom.host_player_id) || {
        id: activeRoom.host_player_id,
        telegram_id: null,
        name: 'Host',
        username: 'host',
        avatar_url: null,
        bio: null,
        coins: 0,
        is_owner: false,
        is_banned: false,
        border_id: null,
        created_at: activeRoom.created_at,
      }
    );
  }, [activeRoom, allPlayers]);

  const modalPlayers = useMemo<Player[]>(() => {
    const map = new Map<string, Player>();
    for (const v of activeRoom?.viewers || []) {
      if (v?.id) map.set(v.id, v);
    }
    if (hostPlayer?.id) {
      map.set(hostPlayer.id, hostPlayer);
    }
    for (const p of allPlayers) {
      if (p?.id && !map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [activeRoom?.viewers, allPlayers, hostPlayer]);

  const openNobarGiftModal = () => {
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    setSendGiftOpen(true);
  };

  const openNobarCoinModal = () => {
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    setTransferCoinOpen(true);
  };

  const parsedCreateYt = useMemo(() => parseYouTubeUrlClient(createYtUrl), [createYtUrl]);
  const parsedChangeYt = useMemo(() => parseYouTubeUrlClient(changeYtUrl), [changeYtUrl]);

  const updateClockOffset = useCallback((serverNowMs?: number | null) => {
    if (typeof serverNowMs === 'number' && Number.isFinite(serverNowMs)) {
      const sampleOffset = serverNowMs - Date.now();
      clockOffsetMsRef.current =
        clockOffsetMsRef.current === 0
          ? sampleOffset
          : Math.round(clockOffsetMsRef.current * 0.4 + sampleOffset * 0.6);
    }
  }, []);

  const getServerTargetPosition = useCallback((room: NobarRoom): number => {
    const serverNow = Date.now() + clockOffsetMsRef.current;
    const base = Number.isFinite(room.anchor_position_sec) ? room.anchor_position_sec : 0;
    if (room.playback_state !== 'playing') return Math.max(0, base);
    const elapsedSec = Math.max(0, (serverNow - room.anchor_server_ms) / 1000);
    const rate = Number.isFinite(room.playback_rate) && room.playback_rate > 0 ? room.playback_rate : 1;
    return Math.max(0, base + elapsedSec * rate);
  }, []);

  const broadcastRoomRealtime = useCallback((event: string, payload: unknown) => {
    const ch = realtimeChannelRef.current;
    if (!ch) return;
    try {
      void ch.send({ type: 'broadcast', event, payload });
    } catch {
      // ignore realtime broadcast errors
    }
  }, []);

  const mergeViewersWithPresence = useCallback(
    (serverViewers?: Player[], serverCount?: number) => {
      const map = new Map<string, Player>();
      for (const v of serverViewers || []) {
        if (v?.id) map.set(v.id, v);
      }
      for (const pv of presenceViewersRef.current) {
        if (pv?.id && !map.has(pv.id)) map.set(pv.id, pv);
      }
      const viewers = Array.from(map.values());
      const viewer_count = Math.max(serverCount || 0, viewers.length, 1);
      return { viewers, viewer_count };
    },
    []
  );

  const triggerSupportCelebration = useCallback(
    (alert: NobarSupportAlert) => {
      if (!alert?.id) return;
      if (seenSupportIdsRef.current.has(alert.id)) return;
      seenSupportIdsRef.current.add(alert.id);
      if (seenSupportIdsRef.current.size > 150) {
        const first = seenSupportIdsRef.current.values().next().value;
        if (first) seenSupportIdsRef.current.delete(first);
      }

      if (supportBannerTimerRef.current) clearTimeout(supportBannerTimerRef.current);
      setSupportBanner(alert);
      supportBannerTimerRef.current = setTimeout(() => {
        setSupportBanner(null);
      }, 4200);

      if (alert.kind === 'gift' && alert.gift) {
        onGiftCelebration({
          id: `nobar-gift-${alert.id}`,
          gift: alert.gift as GiftItem,
          sender: alert.sender,
          recipientName: alert.recipient?.username,
          note: alert.note || null,
          combo: 1,
        });
      }

      // Sync recipient coins immediately across devices
      if (
        alert.recipient &&
        (alert.recipient.id === currentUser.id ||
          alert.recipient.username === currentUser.username) &&
        !currentUser.is_owner
      ) {
        api
          .getPlayers(currentUser.username)
          .then((res) => {
            const matched = (res.players || []).find((p) => p.id === currentUser.id);
            if (matched) {
              const nextCoins = Number(matched.balance ?? matched.coins);
              if (Number.isFinite(nextCoins)) {
                onCurrentUserCoinsChange(nextCoins);
              }
            }
          })
          .catch(() => {});
      }
    },
    [currentUser.id, currentUser.is_owner, currentUser.username, onCurrentUserCoinsChange, onGiftCelebration]
  );

  const applyRoomStateToPlayer = useCallback(
    (room: NobarRoom, forceSeek = false) => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;

      if (autoplayFallbackTimerRef.current) {
        clearTimeout(autoplayFallbackTimerRef.current);
        autoplayFallbackTimerRef.current = null;
      }
      if (tapToPlayCheckTimerRef.current) {
        clearTimeout(tapToPlayCheckTimerRef.current);
        tapToPlayCheckTimerRef.current = null;
      }

      isApplyingRemoteSyncRef.current = Date.now() + 1200;

      if (loadedVideoIdRef.current !== room.video_id) {
        loadedVideoIdRef.current = room.video_id;
        const target = getServerTargetPosition(room);
        if (room.playback_state === 'playing') {
          player.loadVideoById({ videoId: room.video_id, startSeconds: target });
        } else {
          setNeedsViewerTapToPlay(false);
          player.cueVideoById({ videoId: room.video_id, startSeconds: target });
        }
        return;
      }

      try {
        const rates: number[] = player.getAvailablePlaybackRates?.() || [];
        if (
          room.playback_rate &&
          (rates.length === 0 || rates.includes(room.playback_rate)) &&
          player.getPlaybackRate?.() !== room.playback_rate
        ) {
          player.setPlaybackRate(room.playback_rate);
        }
      } catch {
        // ignore rate errors
      }

      const targetPos = getServerTargetPosition(room);
      const currentPos = Number(player.getCurrentTime?.() || 0);
      const drift = Math.abs(targetPos - currentPos);
      if (forceSeek || drift > (room.playback_state === 'paused' ? 0.65 : 1.35)) {
        player.seekTo(targetPos, true);
        setLocalTimeSec(targetPos);
      }

      const ytState = player.getPlayerState?.();
      const YTState = window.YT?.PlayerState;
      if (room.playback_state === 'playing') {
        if (YTState && ytState !== YTState.PLAYING && ytState !== YTState.BUFFERING) {
          player.playVideo();
          // Mobile WebView autoplay policy fallback if unmuted play was blocked
          autoplayFallbackTimerRef.current = setTimeout(() => {
            try {
              const p = ytPlayerRef.current;
              const st = p?.getPlayerState?.();
              if (
                p &&
                lastSyncRoomRef.current?.playback_state === 'playing' &&
                YTState &&
                st !== YTState.PLAYING &&
                st !== YTState.BUFFERING
              ) {
                isApplyingRemoteSyncRef.current = Date.now() + 1000;
                p.mute();
                setIsMuted(true);
                setNeedsUnmuteTap(true);
                p.playVideo();
              }
            } catch {
              // ignore
            }
          }, 480);

          tapToPlayCheckTimerRef.current = setTimeout(() => {
            try {
              const p = ytPlayerRef.current;
              const st = p?.getPlayerState?.();
              if (
                p &&
                !isHostRef.current &&
                lastSyncRoomRef.current?.playback_state === 'playing' &&
                YTState &&
                st !== YTState.PLAYING &&
                st !== YTState.BUFFERING
              ) {
                setNeedsViewerTapToPlay(true);
              }
            } catch {
              // ignore
            }
          }, 1300);
        } else {
          setNeedsViewerTapToPlay(false);
        }
      } else {
        setNeedsViewerTapToPlay(false);
        if (YTState && (ytState === YTState.PLAYING || ytState === YTState.BUFFERING)) {
          player.pauseVideo();
        }
      }
    },
    [getServerTargetPosition]
  );

  // Load public lobby rooms + keep refreshed every 5s when browsing lobby
  const loadLobbyRooms = useCallback(async (silent = false) => {
    if (!silent) setLoadingLobby(true);
    if (!silent) setLobbyError(null);
    try {
      const res = await api.getNobarRooms();
      updateClockOffset(res.server_now_ms);
      setPublicRooms(res.rooms || []);
    } catch (err: any) {
      if (!silent) setLobbyError(err?.message || 'Gagal memuat daftar room nobar');
    } finally {
      if (!silent) setLoadingLobby(false);
    }
  }, [updateClockOffset]);

  useEffect(() => {
    if (!activeRoomId) {
      loadLobbyRooms(false);
      const lobbyPoll = setInterval(() => {
        loadLobbyRooms(true);
      }, 5000);
      return () => clearInterval(lobbyPoll);
    }
  }, [activeRoomId, loadLobbyRooms]);

  // Enter room helper
  const enterRoom = useCallback(
    (room: NobarRoom, initialMessages: NobarChatMessage[], serverNowMs?: number) => {
      updateClockOffset(serverNowMs);
      seenSupportIdsRef.current.clear();
      for (const m of initialMessages || []) {
        if (m.kind === 'gift' || m.kind === 'coin') {
          seenSupportIdsRef.current.add(m.id);
        }
      }
      lastSyncRoomRef.current = room;
      lastHostTickPosRef.current = null;
      setActiveRoom(room);
      setMessages(initialMessages || []);
      setRoomClosedNotice(null);
      setReplyTo(null);
      setReactPickerMsgId(null);
      setNeedsUnmuteTap(false);
      setNeedsViewerTapToPlay(false);
      setLocalTimeSec(room.current_position_sec ?? room.anchor_position_sec ?? 0);
    },
    [updateClockOffset]
  );

  // Subscribe over WebSocket (and re-subscribe whenever WS connects/reconnects) + periodic clock sync ping
  useEffect(() => {
    if (!activeRoomId) return;
    const emitSub = () => {
      sendWsEvent('nobar:subscribe', { room_id: activeRoomId });
      sendWsEvent('ping', { client_ts: Date.now() });
    };
    emitSub();
    window.addEventListener('nz-ws-open', emitSub);

    const clockSyncTimer = setInterval(() => {
      sendWsEvent('ping', { client_ts: Date.now() });
    }, 10000);

    return () => {
      window.removeEventListener('nz-ws-open', emitSub);
      clearInterval(clockSyncTimer);
      sendWsEvent('nobar:unsubscribe', { room_id: activeRoomId });
    };
  }, [activeRoomId, sendWsEvent]);

  // Direct Supabase Realtime Channel (Broadcast + Presence) per active Nobar room
  useEffect(() => {
    if (!activeRoomId) {
      presenceViewersRef.current = [];
      return;
    }
    let cancelled = false;
    let roomChannel: any = null;

    (async () => {
      try {
        const cfg = await api.getRealtimeConfig();
        if (cancelled || !cfg.enabled || !cfg.url || !cfg.anonKey) return;
        let sbClient = supabaseClientRef.current;
        if (!sbClient) {
          const { createClient } = await import('@supabase/supabase-js');
          if (cancelled) return;
          sbClient = createClient(cfg.url, cfg.anonKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          supabaseClientRef.current = sbClient;
        }

        const ch = sbClient.channel(`nobar-room-${activeRoomId}`, {
          config: {
            broadcast: { self: false },
            presence: { key: currentUser.id },
          },
        });
        roomChannel = ch;
        realtimeChannelRef.current = ch;

        ch.on('broadcast', { event: 'nobar:sync' }, ({ payload }: { payload: any }) => {
          if (cancelled || !payload?.room || payload.room.id !== activeRoomId) return;
          updateClockOffset(payload.server_now_ms);
          const syncedRoom = payload.room as NobarRoom;
          lastSyncRoomRef.current = syncedRoom;
          setActiveRoom((prev) => {
            if (!prev) return syncedRoom;
            const { viewers, viewer_count } = mergeViewersWithPresence(
              syncedRoom.viewers || prev.viewers,
              syncedRoom.viewer_count || prev.viewer_count
            );
            return { ...prev, ...syncedRoom, viewers, viewer_count };
          });
          const shouldForceSeek =
            payload.action === 'seek' ||
            payload.action === 'subscribe' ||
            payload.action === 'change_video' ||
            payload.actor_id !== currentUser.id;
          applyRoomStateToPlayer(syncedRoom, shouldForceSeek);
        })
          .on('broadcast', { event: 'nobar:message:new' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId || !payload?.message) return;
            const incoming = payload.message as NobarChatMessage;
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );
          })
          .on('broadcast', { event: 'nobar:message:updated' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId || !payload?.message) return;
            const updated = payload.message as NobarChatMessage;
            setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          })
          .on('broadcast', { event: 'nobar:message:deleted' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId || !payload?.message_id) return;
            setMessages((prev) => prev.filter((m) => m.id !== payload.message_id));
          })
          .on('broadcast', { event: 'nobar:typing' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId) return;
            const senderId = String(payload.sender_id || '');
            if (!senderId || senderId === currentUser.id) return;
            const senderName = String(payload.sender_name || 'Penonton');
            const oldTimer = typingTimersRef.current.get(senderId);
            if (oldTimer) clearTimeout(oldTimer);
            if (payload.is_typing) {
              setTypingUsers((prev) => {
                const next = new Map(prev);
                next.set(senderId, senderName);
                return next;
              });
              const t = setTimeout(() => {
                setTypingUsers((prev) => {
                  const next = new Map(prev);
                  next.delete(senderId);
                  return next;
                });
              }, 3200);
              typingTimersRef.current.set(senderId, t);
            } else {
              setTypingUsers((prev) => {
                const next = new Map(prev);
                next.delete(senderId);
                return next;
              });
            }
          })
          .on('broadcast', { event: 'nobar:support_alert' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId) return;
            triggerSupportCelebration(payload as NobarSupportAlert);
          })
          .on('broadcast', { event: 'nobar:closed' }, ({ payload }: { payload: any }) => {
            if (cancelled || payload?.room_id !== activeRoomId) return;
            setRoomClosedNotice('Room Nobar ini telah ditutup oleh host.');
            setTimeout(() => {
              setActiveRoom(null);
              setMessages([]);
              loadLobbyRooms(false);
            }, 1800);
          })
          .on('presence', { event: 'sync' }, () => {
            if (cancelled) return;
            const state = ch.presenceState() as Record<string, any[]>;
            const list: Player[] = [];
            for (const entries of Object.values(state || {})) {
              const first = Array.isArray(entries) ? entries[0] : null;
              if (first?.id) {
                list.push({
                  id: String(first.id),
                  telegram_id: null,
                  name: String(first.name || 'Penonton'),
                  username: String(first.username || 'user'),
                  avatar_url: first.avatar_url || null,
                  bio: null,
                  coins: 0,
                  is_owner: Boolean(first.is_owner),
                  is_banned: false,
                  border_id: first.border_id || null,
                  created_at: new Date().toISOString(),
                });
              }
            }
            presenceViewersRef.current = list;
            setActiveRoom((prev) => {
              if (!prev) return prev;
              const { viewers, viewer_count } = mergeViewersWithPresence(prev.viewers, prev.viewer_count);
              return { ...prev, viewers, viewer_count };
            });
          });

        ch.subscribe(async (status: string) => {
          if (status === 'SUBSCRIBED' && !cancelled) {
            try {
              await ch.track({
                id: currentUser.id,
                name: currentUser.name,
                username: currentUser.username,
                avatar_url: currentUser.avatar_url,
                border_id: currentUser.border_id,
                is_owner: currentUser.is_owner,
              });
            } catch {
              // ignore presence track error
            }
          }
        });
      } catch {
        // Non-fatal; WS + HTTP polling remain active
      }
    })();

    return () => {
      cancelled = true;
      presenceViewersRef.current = [];
      if (realtimeChannelRef.current === roomChannel) {
        realtimeChannelRef.current = null;
      }
      if (roomChannel && supabaseClientRef.current) {
        try {
          supabaseClientRef.current.removeChannel(roomChannel);
        } catch {
          // ignore
        }
      }
    };
  }, [
    activeRoomId,
    applyRoomStateToPlayer,
    currentUser.avatar_url,
    currentUser.border_id,
    currentUser.id,
    currentUser.is_owner,
    currentUser.name,
    currentUser.username,
    loadLobbyRooms,
    mergeViewersWithPresence,
    triggerSupportCelebration,
    updateClockOffset,
  ]);

  // Guaranteed HTTP Fallback Sync Loop (every 2s) so chat, viewers, playback, & gifts ALWAYS sync across phones/instances
  useEffect(() => {
    if (!activeRoomId) return;
    let stopped = false;

    const pollRoom = async () => {
      if (stopped) return;
      try {
        const res = await api.getNobarRoom(activeRoomId, true);
        if (stopped || !res?.room) return;
        updateClockOffset(res.server_now_ms);

        const prevRoom = lastSyncRoomRef.current;
        const serverRoom = res.room;
        const { viewers, viewer_count } = mergeViewersWithPresence(
          serverRoom.viewers,
          serverRoom.viewer_count
        );

        const mergedRoom: NobarRoom = {
          ...serverRoom,
          viewers,
          viewer_count,
        };

        const stateChanged =
          !prevRoom ||
          prevRoom.video_id !== mergedRoom.video_id ||
          prevRoom.playback_state !== mergedRoom.playback_state ||
          prevRoom.playback_rate !== mergedRoom.playback_rate;

        const prevExpected = prevRoom ? getServerTargetPosition(prevRoom) : 0;
        const serverExpected = getServerTargetPosition(mergedRoom);
        const posShifted = Math.abs(serverExpected - prevExpected) > 1.85;

        // Only update playback state from HTTP poll if server updated_at is >= local or state differs for viewer
        const prevUpd = prevRoom ? new Date(prevRoom.updated_at || 0).getTime() : 0;
        const srvUpd = new Date(mergedRoom.updated_at || 0).getTime();
        if (!isHostRef.current || srvUpd >= prevUpd) {
          lastSyncRoomRef.current = mergedRoom;
          setActiveRoom((prev) =>
            prev ? { ...prev, ...mergedRoom, viewers, viewer_count } : mergedRoom
          );
          if (!isHostRef.current && (stateChanged || posShifted)) {
            applyRoomStateToPlayer(mergedRoom, stateChanged || posShifted);
          }
        } else {
          // Host still updates viewer count/list & visibility from poll
          setActiveRoom((prev) => (prev ? { ...prev, viewers, viewer_count } : prev));
        }

        // Sync messages (adds remote chat, updates reactions, propagates deletes)
        const serverMsgs = res.messages || [];
        setMessages((prev) => {
          const serverIds = new Set(serverMsgs.map((m) => m.id));
          const now = Date.now();
          const keptRecentLocal = prev.filter(
            (m) =>
              !serverIds.has(m.id) &&
              now - new Date(m.created_at || 0).getTime() < 4000
          );
          const next = [...serverMsgs, ...keptRecentLocal];
          next.sort(
            (a, b) =>
              new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
          );
          return next;
        });

        // Trigger support banner/celebration for fresh gift/coin messages missed by WS/Broadcast
        const nowMs = Date.now();
        for (const m of serverMsgs) {
          if (
            (m.kind === 'gift' || m.kind === 'coin') &&
            !seenSupportIdsRef.current.has(m.id) &&
            nowMs - new Date(m.created_at || 0).getTime() < 12000
          ) {
            const giftObj = m.gift_id
              ? GIFT_CATALOG.find((g) => g.id === m.gift_id) || undefined
              : undefined;
            const recPlayer = m.recipient_username
              ? allPlayers.find((p) => p.username === m.recipient_username)
              : undefined;
            if (m.sender) {
              triggerSupportCelebration({
                id: m.id,
                room_id: activeRoomId,
                kind: m.kind,
                sender: m.sender,
                recipient: recPlayer || {
                  id: '',
                  telegram_id: null,
                  name: m.recipient_username || 'Host',
                  username: m.recipient_username || 'host',
                  avatar_url: null,
                  bio: null,
                  coins: 0,
                  is_owner: false,
                  is_banned: false,
                  border_id: null,
                  created_at: m.created_at,
                },
                gift: giftObj,
                coin_amount: m.coin_amount ?? undefined,
                created_at: m.created_at,
              });
            }
          }
        }
      } catch (err: any) {
        if (err?.status === 404) {
          setRoomClosedNotice('Room Nobar ini telah ditutup oleh host.');
          setTimeout(() => {
            setActiveRoom(null);
            setMessages([]);
            loadLobbyRooms(false);
          }, 1500);
        }
      }
    };

    const pollTimer = setInterval(pollRoom, 2000);
    return () => {
      stopped = true;
      clearInterval(pollTimer);
    };
  }, [
    activeRoomId,
    allPlayers,
    applyRoomStateToPlayer,
    getServerTargetPosition,
    loadLobbyRooms,
    mergeViewersWithPresence,
    triggerSupportCelebration,
    updateClockOffset,
  ]);

  // Leave cleanly on component unmount if inside room
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeRoomId;
  useEffect(() => {
    return () => {
      if (activeRoomIdRef.current) {
        api.leaveNobarRoom(activeRoomIdRef.current).catch(() => {});
      }
    };
  }, []);

  // Listen to guaranteed zero-drop CustomEvent 'nz-ws-event'
  useEffect(() => {
    const onWsCustomEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ event: string; payload: any }>).detail;
      if (!detail || !detail.event) return;
      const { event, payload } = detail;

      if (event === 'pong' && payload) {
        if (typeof payload.server_now_ms === 'number') {
          const rtt =
            typeof payload.client_ts === 'number'
              ? Math.max(0, Date.now() - payload.client_ts)
              : 0;
          updateClockOffset(payload.server_now_ms + Math.round(rtt / 2));
        }
        return;
      }

      if (event === 'nobar:lobby_updated') {
        if (!activeRoomIdRef.current) {
          loadLobbyRooms(true);
        }
        return;
      }

      if (!activeRoomIdRef.current) return;
      const roomId = activeRoomIdRef.current;

      if (event === 'nobar:sync' && payload?.room?.id === roomId) {
        updateClockOffset(payload.server_now_ms);
        const syncedRoom = payload.room as NobarRoom;
        lastSyncRoomRef.current = syncedRoom;
        setActiveRoom((prev) => {
          if (!prev) return syncedRoom;
          const { viewers, viewer_count } = mergeViewersWithPresence(
            syncedRoom.viewers || prev.viewers,
            syncedRoom.viewer_count || prev.viewer_count
          );
          return { ...prev, ...syncedRoom, viewers, viewer_count };
        });
        const shouldForceSeek =
          payload.action === 'seek' ||
          payload.action === 'subscribe' ||
          payload.action === 'change_video' ||
          payload.actor_id !== currentUser.id;
        applyRoomStateToPlayer(syncedRoom, shouldForceSeek);
      } else if (event === 'nobar:viewer_update' && payload?.room_id === roomId) {
        setActiveRoom((prev) => {
          if (!prev) return prev;
          const { viewers, viewer_count } = mergeViewersWithPresence(
            payload.viewers ?? prev.viewers,
            payload.viewer_count ?? prev.viewer_count
          );
          return { ...prev, viewer_count, viewers };
        });
      } else if (event === 'nobar:closed' && payload?.room_id === roomId) {
        setRoomClosedNotice('Room Nobar ini telah ditutup oleh host.');
        setTimeout(() => {
          setActiveRoom(null);
          setMessages([]);
          loadLobbyRooms(false);
        }, 1800);
      } else if (event === 'nobar:message:new' && payload?.room_id === roomId && payload.message) {
        const incoming = payload.message as NobarChatMessage;
        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
        if (incoming.player_id) {
          setTypingUsers((prev) => {
            if (!prev.has(incoming.player_id)) return prev;
            const next = new Map(prev);
            next.delete(incoming.player_id);
            return next;
          });
        }
      } else if (event === 'nobar:message:updated' && payload?.room_id === roomId && payload.message) {
        const updated = payload.message as NobarChatMessage;
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      } else if (
        event === 'nobar:message:deleted' &&
        payload?.room_id === roomId &&
        payload.message_id
      ) {
        setMessages((prev) => prev.filter((m) => m.id !== payload.message_id));
      } else if (event === 'nobar:typing' && payload?.room_id === roomId) {
        const senderId = String(payload.sender_id || '');
        if (!senderId || senderId === currentUser.id) return;
        const senderName = String(payload.sender_name || 'Penonton');
        const oldTimer = typingTimersRef.current.get(senderId);
        if (oldTimer) clearTimeout(oldTimer);
        if (payload.is_typing) {
          setTypingUsers((prev) => {
            const next = new Map(prev);
            next.set(senderId, senderName);
            return next;
          });
          const t = setTimeout(() => {
            setTypingUsers((prev) => {
              const next = new Map(prev);
              next.delete(senderId);
              return next;
            });
          }, 3200);
          typingTimersRef.current.set(senderId, t);
        } else {
          setTypingUsers((prev) => {
            const next = new Map(prev);
            next.delete(senderId);
            return next;
          });
        }
      } else if (event === 'nobar:support_alert' && payload?.room_id === roomId) {
        triggerSupportCelebration(payload as NobarSupportAlert);
      }
    };

    window.addEventListener('nz-ws-event', onWsCustomEvent);
    return () => window.removeEventListener('nz-ws-event', onWsCustomEvent);
  }, [
    applyRoomStateToPlayer,
    currentUser.id,
    loadLobbyRooms,
    mergeViewersWithPresence,
    triggerSupportCelebration,
    updateClockOffset,
  ]);

  // Host Control Actions (WS + Supabase Realtime Broadcast + HTTP so it syncs across any phone/instance)
  const dispatchHostControl = useCallback(
    async (payload: {
      action: 'play' | 'pause' | 'seek' | 'rate' | 'change_video' | 'visibility';
      position_sec?: number;
      playback_state?: 'playing' | 'paused';
      playback_rate?: number;
      youtube_url?: string;
      visibility?: NobarVisibility;
    }) => {
      const currentRoom = lastSyncRoomRef.current || activeRoom;
      if (!currentRoom || !isHostRef.current) return;
      const player = ytPlayerRef.current;

      // Apply immediately on host player for instant crisp feedback
      if (player && ytReadyRef.current) {
        isApplyingRemoteSyncRef.current = Date.now() + 1200;
        if (payload.action === 'play') {
          if (typeof payload.position_sec === 'number') {
            player.seekTo(payload.position_sec, true);
          }
          player.playVideo();
        } else if (payload.action === 'pause') {
          if (typeof payload.position_sec === 'number') {
            player.seekTo(payload.position_sec, true);
          }
          player.pauseVideo();
        } else if (payload.action === 'seek' && typeof payload.position_sec === 'number') {
          player.seekTo(payload.position_sec, true);
          setLocalTimeSec(payload.position_sec);
        } else if (payload.action === 'rate' && payload.playback_rate) {
          player.setPlaybackRate(payload.playback_rate);
        }
      }

      // Compute optimistic synced state immediately for zero-latency broadcast
      const nowServerMs = Date.now() + clockOffsetMsRef.current;
      const curComputed = getServerTargetPosition(currentRoom);
      const optimisticRoom: NobarRoom = {
        ...currentRoom,
        anchor_position_sec:
          typeof payload.position_sec === 'number' ? payload.position_sec : curComputed,
        anchor_server_ms: nowServerMs,
        playback_state:
          payload.action === 'play'
            ? 'playing'
            : payload.action === 'pause'
            ? 'paused'
            : payload.playback_state || currentRoom.playback_state,
        playback_rate: payload.playback_rate || currentRoom.playback_rate,
        visibility: payload.visibility || currentRoom.visibility,
        updated_at: new Date().toISOString(),
      };
      lastSyncRoomRef.current = optimisticRoom;
      setActiveRoom((prev) => (prev ? { ...prev, ...optimisticRoom } : optimisticRoom));

      sendWsEvent('nobar:control', { room_id: currentRoom.id, ...payload });
      broadcastRoomRealtime('nobar:sync', {
        room: optimisticRoom,
        server_now_ms: nowServerMs,
        actor_id: currentUser.id,
        action: payload.action,
      });

      try {
        const res = await api.controlNobarRoom(currentRoom.id, payload);
        updateClockOffset(res.server_now_ms);
        const { viewers, viewer_count } = mergeViewersWithPresence(
          res.room.viewers,
          res.room.viewer_count
        );
        const authRoom = { ...res.room, viewers, viewer_count };
        lastSyncRoomRef.current = authRoom;
        setActiveRoom((prev) => (prev ? { ...prev, ...authRoom } : authRoom));
        broadcastRoomRealtime('nobar:sync', {
          room: authRoom,
          server_now_ms: res.server_now_ms,
          actor_id: currentUser.id,
          action: payload.action,
        });
      } catch {
        // WS & Realtime broadcast already sent
      }
    },
    [
      activeRoom,
      broadcastRoomRealtime,
      currentUser.id,
      getServerTargetPosition,
      mergeViewersWithPresence,
      sendWsEvent,
      updateClockOffset,
    ]
  );

  const dispatchHostControlRef = useRef(dispatchHostControl);
  dispatchHostControlRef.current = dispatchHostControl;

  // Initialize / teardown YouTube Player when entering or exiting a room
  useEffect(() => {
    if (!activeRoomId) {
      if (autoplayFallbackTimerRef.current) clearTimeout(autoplayFallbackTimerRef.current);
      if (tapToPlayCheckTimerRef.current) clearTimeout(tapToPlayCheckTimerRef.current);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      ytReadyRef.current = false;
      loadedVideoIdRef.current = null;
      setPlayerReady(false);
      setPlayerError(null);
      return;
    }

    let cancelled = false;
    setPlayerError(null);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytMountRef.current) return;
        const room = lastSyncRoomRef.current;
        if (!room) return;

        ytMountRef.current.innerHTML = '';
        const innerDiv = document.createElement('div');
        innerDiv.style.width = '100%';
        innerDiv.style.height = '100%';
        ytMountRef.current.appendChild(innerDiv);

        loadedVideoIdRef.current = room.video_id;
        ytReadyRef.current = false;

        const player = new YT.Player(innerDiv, {
          videoId: room.video_id,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: room.playback_state === 'playing' ? 1 : 0,
            controls: isHostRef.current ? 1 : 0,
            disablekb: isHostRef.current ? 0 : 1,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            fs: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              ytReadyRef.current = true;
              setPlayerReady(true);
              const d = Number(player.getDuration?.() || 0);
              if (d > 0) setDurationSec(d);
              if (lastSyncRoomRef.current) {
                applyRoomStateToPlayer(lastSyncRoomRef.current, true);
              }
            },
            onStateChange: (ev: any) => {
              if (cancelled || !lastSyncRoomRef.current) return;
              const st = ev?.data;
              const YTState = window.YT?.PlayerState;
              const d = Number(player.getDuration?.() || 0);
              if (d > 0) setDurationSec(d);

              if (YTState && st === YTState.PLAYING) {
                setNeedsViewerTapToPlay(false);
              }

              // Prevent infinite loop when applying remote sync
              if (Date.now() < isApplyingRemoteSyncRef.current) return;

              if (isHostRef.current && YTState) {
                const currentTime = Number(player.getCurrentTime?.() || 0);
                if (st === YTState.PLAYING) {
                  void dispatchHostControlRef.current({
                    action: 'play',
                    position_sec: currentTime,
                  });
                } else if (st === YTState.PAUSED) {
                  void dispatchHostControlRef.current({
                    action: 'pause',
                    position_sec: currentTime,
                  });
                }
              } else if (!isHostRef.current && YTState) {
                // Enforce host playback state on viewers
                if (
                  lastSyncRoomRef.current.playback_state === 'paused' &&
                  st === YTState.PLAYING
                ) {
                  isApplyingRemoteSyncRef.current = Date.now() + 900;
                  player.pauseVideo();
                } else if (
                  lastSyncRoomRef.current.playback_state === 'playing' &&
                  st === YTState.PAUSED
                ) {
                  isApplyingRemoteSyncRef.current = Date.now() + 900;
                  player.playVideo();
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setPlayerError('Video YouTube ini tidak bisa diputar di embed (dibatasi pemilik video).');
              }
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch((err) => {
        if (!cancelled) {
          setPlayerError(err?.message || 'Pemutar YouTube gagal dimuat');
        }
      });

    return () => {
      cancelled = true;
      if (autoplayFallbackTimerRef.current) clearTimeout(autoplayFallbackTimerRef.current);
      if (tapToPlayCheckTimerRef.current) clearTimeout(tapToPlayCheckTimerRef.current);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      ytReadyRef.current = false;
    };
  }, [activeRoomId, applyRoomStateToPlayer]);

  // Periodic UI progress update + Host native scrub detection & heartbeat + Viewer drift correction
  useEffect(() => {
    if (!activeRoomId) return;
    let tickCount = 0;

    const timer = setInterval(() => {
      tickCount += 1;
      const p = ytPlayerRef.current;
      const room = lastSyncRoomRef.current;
      if (!p || !ytReadyRef.current || !room) return;

      const cur = Number(p.getCurrentTime?.() || 0);
      const dur = Number(p.getDuration?.() || 0);
      if (dur > 0) setDurationSec(dur);
      if (!isScrubbing) setLocalTimeSec(cur);

      const ytState = p.getPlayerState?.();
      const YTState = window.YT?.PlayerState;
      const reportedState =
        YTState && ytState === YTState.PLAYING
          ? 'playing'
          : YTState && ytState === YTState.PAUSED
          ? 'paused'
          : room.playback_state;

      if (isHostRef.current) {
        // Detect if host scrubbed inside YouTube's native iframe progress bar
        const nowMs = Date.now();
        const prevTick = lastHostTickPosRef.current;
        if (prevTick && nowMs > isApplyingRemoteSyncRef.current) {
          const dtSec = Math.max(0, (nowMs - prevTick.ts) / 1000);
          const rate = room.playback_rate || 1;
          const expected =
            reportedState === 'playing' ? prevTick.pos + dtSec * rate : prevTick.pos;
          if (Math.abs(cur - expected) > 1.75) {
            void dispatchHostControlRef.current({
              action: 'seek',
              position_sec: cur,
              playback_state: reportedState,
            });
          }
        }
        lastHostTickPosRef.current = { ts: nowMs, pos: cur };

        // Every 2.5 seconds send heartbeat
        if (tickCount % 5 === 0) {
          sendWsEvent('nobar:heartbeat', {
            room_id: room.id,
            position_sec: cur,
            playback_state: reportedState,
          });
        }
      } else {
        // Viewer drift correction every 2 seconds
        if (tickCount % 4 === 0 && room.playback_state === 'playing') {
          const expected = getServerTargetPosition(room);
          if (Math.abs(expected - cur) > 1.75) {
            isApplyingRemoteSyncRef.current = Date.now() + 950;
            p.seekTo(expected, true);
          }
          if (YTState && ytState !== YTState.PLAYING && ytState !== YTState.BUFFERING) {
            isApplyingRemoteSyncRef.current = Date.now() + 950;
            p.playVideo();
          }
        }
      }
    }, 500);

    return () => clearInterval(timer);
  }, [activeRoomId, getServerTargetPosition, isScrubbing, sendWsEvent]);

  // Auto scroll ONLY inside the chat container (never shifts the cinema video above)
  useEffect(() => {
    if (!activeRoomId) return;
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [activeRoomId, messages.length, viewportHeight]);

  // Handlers: Create & Join Rooms
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    if (!parsedCreateYt) {
      setCreateError('Masukkan link video YouTube yang valid (youtube.com atau youtu.be).');
      return;
    }
    setCreatingRoom(true);
    setCreateError(null);
    try {
      const res = await api.createNobarRoom({
        title: createTitle.trim() || `Bioskop ${currentUser.name}`,
        youtube_url: parsedCreateYt.canonicalUrl,
        visibility: createVisibility,
      });
      setCreateOpen(false);
      setCreateTitle('');
      setCreateYtUrl('');
      enterRoom(res.room, res.messages, res.server_now_ms);
    } catch (err: any) {
      setCreateError(err?.message || 'Gagal membuka room nobar');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinPublicRoom = async (room: NobarRoom) => {
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    try {
      const res = await api.joinNobarRoom(room.id);
      enterRoom(res.room, res.messages, res.server_now_ms);
    } catch (err: any) {
      setLobbyError(err?.message || 'Gagal masuk ke room bioskop');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setLobbyError('Masukkan kode room minimal 4 karakter');
      return;
    }
    setJoiningByCode(true);
    setLobbyError(null);
    try {
      const res = await api.joinNobarRoomByCode(clean);
      setCodeInput('');
      enterRoom(res.room, res.messages, res.server_now_ms);
    } catch (err: any) {
      setLobbyError(err?.message || 'Kode room tidak ditemukan');
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!activeRoom) return;
    const rid = activeRoom.id;
    sendWsEvent('nobar:unsubscribe', { room_id: rid });
    setActiveRoom(null);
    setMessages([]);
    api.leaveNobarRoom(rid).catch(() => {});
    loadLobbyRooms(false);
  };

  const handleCloseRoom = async () => {
    if (!activeRoom) return;
    const rid = activeRoom.id;
    broadcastRoomRealtime('nobar:closed', {
      room_id: rid,
      closed_by: currentUser.username,
    });
    try {
      await api.deleteNobarRoom(rid);
    } catch {
      // fallback
    }
    setActiveRoom(null);
    setMessages([]);
    loadLobbyRooms(false);
  };

  const handleChangeVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedChangeYt || !activeRoom) {
      setChangeVideoError('Masukkan link video YouTube yang valid.');
      return;
    }
    setChangingVideo(true);
    setChangeVideoError(null);
    try {
      await dispatchHostControl({
        action: 'change_video',
        youtube_url: parsedChangeYt.canonicalUrl,
        playback_state: 'playing',
      });
      setChangeVideoOpen(false);
      setChangeYtUrl('');
    } catch (err: any) {
      setChangeVideoError(err?.message || 'Gagal mengganti video YouTube');
    } finally {
      setChangingVideo(false);
    }
  };

  // Chat Actions
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || sendingChat) return;
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    const clean = chatText.trim();
    if (!clean) return;
    setSendingChat(true);
    setComposerEmojiOpen(false);
    setComposerStickerOpen(false);
    const replyId = replyTo?.id || null;
    setChatText('');
    setReplyTo(null);
    sendWsEvent('nobar:typing', { room_id: activeRoom.id, is_typing: false });
    broadcastRoomRealtime('nobar:typing', {
      room_id: activeRoom.id,
      sender_id: currentUser.id,
      sender_name: currentUser.name || currentUser.username,
      is_typing: false,
    });
    try {
      const res = await api.sendNobarMessage(activeRoom.id, clean, replyId);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      broadcastRoomRealtime('nobar:message:new', {
        room_id: activeRoom.id,
        message: res.message,
      });
    } catch {
      setChatText(clean);
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendSticker = async (sticker: StickerItem) => {
    if (!activeRoom || sendingChat) return;
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    setSendingChat(true);
    setComposerEmojiOpen(false);
    setComposerStickerOpen(false);
    const replyId = replyTo?.id || null;
    setReplyTo(null);
    try {
      const res = await api.sendNobarMessage(activeRoom.id, '', replyId, {
        sticker_url: sticker.image_url,
        sticker_id: sticker.id,
        sticker_name: sticker.name,
        sticker_category: sticker.category || null,
        sticker_creator: sticker.created_by_username || null,
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      broadcastRoomRealtime('nobar:message:new', {
        room_id: activeRoom.id,
        message: res.message,
      });
    } catch {
      // ignore failure
    } finally {
      setSendingChat(false);
    }
  };

  const handleDeleteMsg = async (msgId: string) => {
    if (!activeRoom) return;
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    try {
      await api.deleteNobarMessage(activeRoom.id, msgId);
      broadcastRoomRealtime('nobar:message:deleted', {
        room_id: activeRoom.id,
        message_id: msgId,
      });
    } catch {
      // refresh room if delete failed
      api
        .getNobarRoom(activeRoom.id)
        .then((res) => setMessages(res.messages || []))
        .catch(() => {});
    }
  };

  const handleReactMsg = async (msgId: string, emoji: string) => {
    if (!activeRoom) return;
    if (currentUser.is_guest) {
      onRequireTelegram();
      return;
    }
    setReactPickerMsgId(null);
    try {
      const res = await api.reactNobarMessage(activeRoom.id, msgId, emoji);
      if (res.message) {
        setMessages((prev) => prev.map((m) => (m.id === res.message.id ? res.message : m)));
        broadcastRoomRealtime('nobar:message:updated', {
          room_id: activeRoom.id,
          message: res.message,
        });
      }
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = () => {
    const el = theaterContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  const handleCopyCode = async () => {
    if (!activeRoom?.code) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleUnmuteTap = () => {
    const p = ytPlayerRef.current;
    if (!p) return;
    try {
      p.unMute();
      p.setVolume?.(100);
      setIsMuted(false);
      setNeedsUnmuteTap(false);
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const p = ytPlayerRef.current;
    if (!p) return;
    try {
      if (p.isMuted?.() || isMuted) {
        p.unMute();
        p.setVolume?.(100);
        setIsMuted(false);
        setNeedsUnmuteTap(false);
      } else {
        p.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  };

  const handleViewerResync = () => {
    if (!activeRoom) return;
    applyRoomStateToPlayer(activeRoom, true);
    api
      .getNobarRoom(activeRoom.id)
      .then((res) => {
        updateClockOffset(res.server_now_ms);
        lastSyncRoomRef.current = res.room;
        setActiveRoom((prev) => (prev ? { ...prev, ...res.room } : res.room));
        applyRoomStateToPlayer(res.room, true);
      })
      .catch(() => {});
  };

  const typingList = useMemo(() => Array.from(typingUsers.values()), [typingUsers]);

  // =========================================================================
  // RENDER: LOBBY MENU VIEW (PUBLIC ROOMS + PRIVATE CODE JOIN + CREATE)
  // =========================================================================
  if (!activeRoom) {
    return (
      <div
        className="w-full min-h-[calc(100dvh-102px)] flex flex-col pb-24"
        style={{
          background:
            'radial-gradient(ellipse at top, rgba(229, 193, 88, 0.08) 0%, #07070B 52%, #050508 100%)',
          color: '#F7F5EE',
        }}
      >
        {/* Top Header: BIOSKOP NOBAR NONGKRONG ZONE (no Buat Room button at top) */}
        <div
          className="px-3.5 py-3 border-b flex items-center gap-2.5 sticky top-0 z-20 backdrop-blur-md"
          style={{
            background: 'rgba(9, 9, 14, 0.92)',
            borderColor: 'rgba(229, 193, 88, 0.22)',
          }}
        >
          <button
            type="button"
            onClick={onBack}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center border transition-opacity hover:opacity-80 shrink-0"
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderColor: 'rgba(229,193,88,0.22)',
              color: '#F7F5EE',
            }}
            aria-label="Kembali ke Home"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.8} />
          </button>

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <Clapperboard className="w-4 h-4 text-[#E5C158] shrink-0" strokeWidth={1.9} />
              <h1 className="font-brand text-[15px] sm:text-[16px] font-extrabold tracking-tight text-[#F7F5EE] truncate">
                BIOSKOP NOBAR NONGKRONG ZONE
              </h1>
            </div>
            <p className="text-[11.5px] font-medium text-white/95 truncate mt-0.5">
              ayo nobar rame rame bareng temen
            </p>
          </div>
        </div>

        <div className="px-3.5 pt-4 flex flex-col gap-3 max-w-[720px] w-full mx-auto">
          {/* 1. ROOM PRIVATE (Buat Room Private) */}
          <button
            type="button"
            onClick={() => {
              if (currentUser.is_guest) {
                onRequireTelegram();
                return;
              }
              setCreateVisibility('private');
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="w-full text-left rounded-[24px] border p-4 flex items-center justify-between gap-3 transition-transform active:scale-[0.99] hover:opacity-95 backdrop-blur-md"
            style={{
              background:
                'linear-gradient(135deg, rgba(28, 22, 38, 0.92) 0%, rgba(13, 12, 18, 0.96) 100%)',
              borderColor: 'rgba(229, 193, 88, 0.25)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10.5 h-10.5 rounded-full flex items-center justify-center border shrink-0"
                style={{
                  background: 'rgba(229, 193, 88, 0.14)',
                  borderColor: 'rgba(229, 193, 88, 0.32)',
                }}
              >
                <Lock className="w-4.5 h-4.5 text-[#E5C158]" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-[14.5px] font-extrabold tracking-wide text-[#F5D77F] leading-tight">
                  ROOM PRIVATE
                </h2>
                <p className="text-[11.5px] text-white/90 mt-0.5 truncate">
                  buat room nobar private kamu disini
                </p>
              </div>
            </div>

            <span
              className="h-9 px-4 rounded-full font-bold text-[12px] inline-flex items-center gap-1 shrink-0 whitespace-nowrap shadow-md"
              style={{
                background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                color: '#0D0B07',
              }}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>Buat</span>
            </span>
          </button>

          {/* 2. MASUK ROOM PRIVATE (Input Code) */}
          <section
            className="rounded-[24px] border p-4 relative overflow-hidden backdrop-blur-md"
            style={{
              background:
                'linear-gradient(145deg, rgba(20, 19, 28, 0.92) 0%, rgba(11, 11, 16, 0.96) 100%)',
              borderColor: 'rgba(229, 193, 88, 0.25)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255,255,255,0.05)',
            }}
          >
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-10.5 h-10.5 rounded-full flex items-center justify-center border shrink-0"
                style={{
                  background: 'rgba(229, 193, 88, 0.12)',
                  borderColor: 'rgba(229, 193, 88, 0.3)',
                }}
              >
                <Tv className="w-4.5 h-4.5 text-[#E5C158]" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-[14.5px] font-extrabold tracking-wide text-[#F7F5EE] leading-tight">
                  MASUK ROOM PRIVATE
                </h2>
                <p className="text-[11.5px] text-white/90 mt-0.5">
                  masukan code room private disini
                </p>
              </div>
            </div>

            <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={10}
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  setLobbyError(null);
                }}
                placeholder="Contoh: NZ7K4M"
                className="flex-1 h-10.5 px-4 rounded-full border text-[13.5px] font-bold tracking-[0.18em] uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-normal focus:outline-none tabular-nums"
                style={{
                  background: '#09090D',
                  borderColor: 'rgba(229, 193, 88, 0.24)',
                  color: '#F7F5EE',
                }}
              />
              <button
                type="submit"
                disabled={joiningByCode || codeInput.trim().length < 4}
                className="h-10.5 px-5 rounded-full font-bold text-[12.5px] whitespace-nowrap border transition-opacity disabled:opacity-45"
                style={{
                  background: 'rgba(229, 193, 88, 0.18)',
                  borderColor: 'rgba(229, 193, 88, 0.45)',
                  color: '#F5D77F',
                }}
              >
                {joiningByCode ? 'Masuk...' : 'Gabung'}
              </button>
            </form>
          </section>

          {/* 3. ROOM PUBLIK (Buat Room Publik) */}
          <button
            type="button"
            onClick={() => {
              if (currentUser.is_guest) {
                onRequireTelegram();
                return;
              }
              setCreateVisibility('public');
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="w-full text-left rounded-[24px] border p-4 flex items-center justify-between gap-3 transition-transform active:scale-[0.99] hover:opacity-95 backdrop-blur-md"
            style={{
              background:
                'linear-gradient(135deg, rgba(26, 22, 16, 0.92) 0%, rgba(12, 12, 17, 0.96) 100%)',
              borderColor: 'rgba(229, 193, 88, 0.3)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10.5 h-10.5 rounded-full flex items-center justify-center border shrink-0"
                style={{
                  background: 'rgba(229, 193, 88, 0.14)',
                  borderColor: 'rgba(229, 193, 88, 0.32)',
                }}
              >
                <Globe className="w-4.5 h-4.5 text-[#E5C158]" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-[14.5px] font-extrabold tracking-wide text-[#F5D77F] leading-tight">
                  ROOM PUBLIK
                </h2>
                <p className="text-[11.5px] text-white/90 mt-0.5 truncate">
                  buat room nobar publik kamu disini
                </p>
              </div>
            </div>

            <span
              className="h-9 px-4 rounded-full font-bold text-[12px] inline-flex items-center gap-1 shrink-0 whitespace-nowrap shadow-md"
              style={{
                background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                color: '#0D0B07',
              }}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>Buat</span>
            </span>
          </button>

          {lobbyError && (
            <div className="px-4 py-2.5 rounded-[18px] border border-[#FF453A]/40 bg-[#FF453A]/10 text-[12.5px] font-medium text-[#FF6961]">
              {lobbyError}
            </div>
          )}

          {/* 4. STUDIO PUBLIK SEDANG TAYANG (Rave-inspired visual watch-party grid) */}
          <section className="flex flex-col gap-3 mt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-4 h-4 text-[#E5C158] shrink-0" strokeWidth={1.9} />
                <h2 className="font-brand text-[14px] font-extrabold tracking-wide text-[#F7F5EE] truncate">
                  STUDIO PUBLIK SEDANG TAYANG
                </h2>
              </div>
              <button
                type="button"
                onClick={() => loadLobbyRooms(false)}
                className="h-8.5 px-3.5 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1.5 text-[#D4D4D8] hover:opacity-85 whitespace-nowrap shrink-0"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  borderColor: 'rgba(255,255,255,0.12)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLobby ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>

            {loadingLobby && publicRooms.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[#A1A1AA]">
                Menyiapkan studio bioskop...
              </div>
            ) : publicRooms.length === 0 ? (
              <div
                className="rounded-[24px] border px-5 py-9 text-center flex flex-col items-center gap-3"
                style={{
                  background: 'rgba(14, 14, 20, 0.9)',
                  borderColor: 'rgba(229, 193, 88, 0.18)',
                }}
              >
                <div
                  className="w-14 h-14 rounded-full border flex items-center justify-center"
                  style={{
                    background: 'rgba(229, 193, 88, 0.09)',
                    borderColor: 'rgba(229, 193, 88, 0.25)',
                  }}
                >
                  <Film className="w-7 h-7 text-[#E5C158]" strokeWidth={1.6} />
                </div>
                <div className="max-w-[300px]">
                  <h3 className="font-display text-[14.5px] font-bold text-[#F7F5EE]">
                    Belum Ada Studio Publik Tayang
                  </h3>
                  <p className="text-[12px] text-white/75 mt-1 leading-relaxed">
                    Tap ROOM PUBLIK di atas untuk mulai memutar YouTube bersama semua pengguna.
                  </p>
                </div>
              </div>
            ) : (
              /* Rave-style 2-column YouTube Cinema Tile Grid */
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                {publicRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleJoinPublicRoom(room)}
                    className="group relative rounded-[24px] overflow-hidden border text-left flex flex-col transition-transform active:scale-[0.98]"
                    style={{
                      background: '#0E0E15',
                      borderColor: 'rgba(229, 193, 88, 0.24)',
                      boxShadow: '0 10px 26px rgba(0, 0, 0, 0.45)',
                    }}
                  >
                    {/* Rave Full-Bleed Poster Frame */}
                    <div className="relative aspect-[16/10] w-full bg-[#07070B] overflow-hidden">
                      <img
                        src={`https://i.ytimg.com/vi/${room.video_id}/hqdefault.jpg`}
                        alt={room.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.08) 42%, rgba(8,8,13,0.96) 100%)',
                        }}
                      />

                      {/* Top-left: Playback Pill */}
                      <div
                        className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1"
                        style={{
                          background:
                            room.playback_state === 'playing'
                              ? 'rgba(225, 29, 72, 0.92)'
                              : 'rgba(15, 15, 22, 0.85)',
                          color: '#FFFFFF',
                        }}
                      >
                        {room.playback_state === 'playing' ? (
                          <Play className="w-2.5 h-2.5 fill-current" />
                        ) : (
                          <Pause className="w-2.5 h-2.5" />
                        )}
                        <span>{room.playback_state === 'playing' ? 'Tayang' : 'Jeda'}</span>
                      </div>

                      {/* Top-right: Viewer Count Pill */}
                      <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10.5px] font-bold text-[#F7F5EE] flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3 text-[#E5C158]" />
                        <span>{formatNumber(room.viewer_count)}</span>
                      </div>

                      {/* Center-bottom overlay: Title inside poster like Rave */}
                      <div className="absolute bottom-1.5 left-2.5 right-2.5">
                        <h3 className="font-display text-[12.5px] sm:text-[13.5px] font-bold text-white leading-snug line-clamp-2 drop-shadow">
                          <AppleEmojiText text={room.title} />
                        </h3>
                      </div>
                    </div>

                    {/* Rave-style Host Footer Strip */}
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-[#111119] w-full">
                      <div className="flex items-center gap-2 min-w-0">
                        {room.host && <Avatar player={room.host} size={28} />}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[11.5px] font-bold text-[#F7F5EE] truncate">
                              <AppleEmojiText text={room.host?.name || 'Host'} />
                            </span>
                            {room.host?.is_owner && <OwnerBadge compact />}
                          </div>
                          <span className="text-[10.5px] text-white/65 block truncate">
                            @{room.host?.username || 'host'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Create Room Modal */}
        {createOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCreateOpen(false)}
          >
            <form
              onSubmit={handleCreateRoom}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-t-[28px] sm:rounded-[28px] border overflow-hidden flex flex-col max-h-[90dvh] shadow-2xl nz-sheet-enter"
              style={{
                background: 'linear-gradient(160deg, rgba(20,19,28,0.98) 0%, rgba(12,12,17,0.99) 100%)',
                borderColor: 'rgba(229, 193, 88, 0.28)',
                color: '#F7F5EE',
              }}
            >
              <div
                className="px-4 py-3.5 border-b flex items-center justify-between"
                style={{ borderColor: 'rgba(229, 193, 88, 0.16)' }}
              >
                <div className="flex items-center gap-2">
                  <Clapperboard className="w-4 h-4 text-[#E5C158]" />
                  <h2 className="font-display text-[15px] font-bold">Buat Studio Nobar</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-8 h-8 rounded-full border border-white/12 bg-white/6 flex items-center justify-center text-[#A1A1AA] hover:text-white"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto flex flex-col gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#D4D4D8] mb-1.5">
                    Judul Studio / Film
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    placeholder={`Bioskop ${currentUser.name}`}
                    className="w-full h-11 px-4 rounded-full border text-[13.5px] focus:outline-none"
                    style={{
                      background: '#09090D',
                      borderColor: 'rgba(229, 193, 88, 0.24)',
                      color: '#F7F5EE',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#D4D4D8] mb-1.5">
                    Link Video YouTube (Khusus YouTube)
                  </label>
                  <div
                    className="flex items-center gap-2 px-4 h-11 rounded-full border"
                    style={{
                      background: '#09090D',
                      borderColor:
                        createYtUrl.trim() && !parsedCreateYt
                          ? 'rgba(255, 69, 58, 0.65)'
                          : 'rgba(229, 193, 88, 0.24)',
                    }}
                  >
                    <Link2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                    <input
                      type="url"
                      required
                      value={createYtUrl}
                      onChange={(e) => {
                        setCreateYtUrl(e.target.value);
                        setCreateError(null);
                      }}
                      placeholder="tempelkan link youtube disini"
                      className="flex-1 bg-transparent text-[13px] focus:outline-none min-w-0 text-[#F7F5EE]"
                    />
                  </div>
                  {createYtUrl.trim() && !parsedCreateYt && (
                    <p className="text-[11.5px] text-[#FF6961] mt-1.5">
                      Hanya link YouTube yang didukung (youtube.com atau youtu.be).
                    </p>
                  )}
                  {parsedCreateYt && (
                    <div className="mt-2.5 rounded-[20px] overflow-hidden border border-[#E5C158]/30 bg-black aspect-video relative">
                      <img
                        src={`https://i.ytimg.com/vi/${parsedCreateYt.videoId}/hqdefault.jpg`}
                        alt="Preview YouTube"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-black/80 text-[11px] font-semibold text-[#30D158]">
                        Link YouTube Valid
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#D4D4D8] mb-1.5">
                    Jenis Room
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCreateVisibility('public')}
                      className="p-3.5 rounded-[20px] border text-left flex flex-col gap-1 transition-all"
                      style={{
                        background:
                          createVisibility === 'public'
                            ? 'rgba(229, 193, 88, 0.14)'
                            : '#09090D',
                        borderColor:
                          createVisibility === 'public'
                            ? '#E5C158'
                            : 'rgba(255, 255, 255, 0.12)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-[13px]">
                        <Globe className="w-4 h-4 text-[#E5C158]" />
                        <span>Public</span>
                      </div>
                      <span className="text-[11px] text-[#A1A1AA]">
                        Tampil di menu lobby untuk semua orang
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreateVisibility('private')}
                      className="p-3.5 rounded-[20px] border text-left flex flex-col gap-1 transition-all"
                      style={{
                        background:
                          createVisibility === 'private'
                            ? 'rgba(229, 193, 88, 0.14)'
                            : '#09090D',
                        borderColor:
                          createVisibility === 'private'
                            ? '#E5C158'
                            : 'rgba(255, 255, 255, 0.12)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-[13px]">
                        <Lock className="w-4 h-4 text-[#E5C158]" />
                        <span>Private</span>
                      </div>
                      <span className="text-[11px] text-[#A1A1AA]">
                        Hanya masuk lewat kode room rahasia
                      </span>
                    </button>
                  </div>
                </div>

                {createError && (
                  <p className="text-[12px] text-[#FF6961] font-medium">{createError}</p>
                )}

                <button
                  type="submit"
                  disabled={creatingRoom || !parsedCreateYt}
                  className="w-full h-11 rounded-full font-bold text-[13.5px] flex items-center justify-center gap-2 disabled:opacity-45 shadow-lg"
                  style={{
                    background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                    color: '#0D0B07',
                  }}
                >
                  <Clapperboard className="w-4 h-4" />
                  <span>{creatingRoom ? 'Menyiapkan Bioskop...' : 'Mulai Nobar Sekarang'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER: UNIFIED LUXURY CINEMA THEATER VIEW (VIDEO PINNED TOP + LIVE CHAT)
  // =========================================================================
  const progressMax = durationSec > 0 ? durationSec : Math.max(localTimeSec + 60, 120);
  const displayedTime = isScrubbing ? scrubValue : localTimeSec;
  const theaterHeightPx = Math.max(280, viewportHeight);

  return (
    <div
      ref={theaterContainerRef}
      className="w-full flex flex-col overflow-hidden"
      style={{
        height: `${theaterHeightPx}px`,
        background:
          'radial-gradient(ellipse at top, rgba(190, 35, 55, 0.12) 0%, #060609 42%, #050507 100%)',
        color: '#F7F5EE',
      }}
    >
      {/* Slim Theater Header Bar */}
      <div
        className="px-2.5 py-1.5 border-b flex items-center justify-between gap-2 shrink-0 backdrop-blur-md"
        style={{
          background: 'rgba(8, 8, 12, 0.94)',
          borderColor: 'rgba(229, 193, 88, 0.22)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="w-8 h-8 rounded-full flex items-center justify-center border shrink-0 hover:opacity-80"
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderColor: 'rgba(229,193,88,0.22)',
            }}
            aria-label="Keluar Bioskop"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display text-[13px] font-bold text-[#F7F5EE] truncate">
                <AppleEmojiText text={activeRoom.title} />
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1 text-[#E5C158] font-semibold">
                {activeRoom.visibility === 'private' ? (
                  <Lock className="w-2.5 h-2.5" />
                ) : (
                  <Globe className="w-2.5 h-2.5" />
                )}
                {activeRoom.visibility === 'private' ? 'Private' : 'Public'}
              </span>
              {activeRoom.code && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-[#E5C158]/25 text-[#F5D77F] font-bold tracking-wider tabular-nums hover:opacity-85"
                >
                  <span>{activeRoom.code}</span>
                  {copiedCode ? (
                    <Check className="w-2.5 h-2.5 text-[#30D158]" />
                  ) : (
                    <Copy className="w-2.5 h-2.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewersOpen(true)}
            className="h-8 px-3 rounded-full border text-[11.5px] font-bold inline-flex items-center gap-1 tabular-nums whitespace-nowrap"
            style={{
              background: 'rgba(229, 193, 88, 0.12)',
              borderColor: 'rgba(229, 193, 88, 0.28)',
              color: '#F5D77F',
            }}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{formatNumber(activeRoom.viewer_count)}</span>
          </button>

          {(isHost || currentUser.is_owner) && (
            <button
              type="button"
              onClick={handleCloseRoom}
              className="h-8 px-3 rounded-full border border-[#FF453A]/45 bg-[#FF453A]/15 text-[11px] font-bold text-[#FF6961] whitespace-nowrap"
            >
              Tutup
            </button>
          )}
        </div>
      </div>

      {roomClosedNotice && (
        <div className="mx-2.5 mt-1.5 px-3 py-2 rounded-[18px] border border-[#FF453A]/50 bg-[#FF453A]/15 text-center text-[12px] font-bold text-[#FF6961] shrink-0">
          {roomClosedNotice}
        </div>
      )}

      {/* UNIFIED STAGE: Full-Size Cinema Video Pinned Above Live Chat */}
      <div className="flex-1 min-h-0 flex flex-col w-full">
        {/* Top Cinema Video + Sleek Control Deck (NEVER scrolls out of view) */}
        <div className="w-full shrink-0 px-2 pt-1.5 pb-1.5 flex flex-col gap-1.5">
          {/* Full-Width 16:9 Cinema Screen (not shrunk) */}
          <div
            className="relative aspect-video w-full rounded-[20px] overflow-hidden border bg-black"
            style={{
              borderColor: 'rgba(229, 193, 88, 0.34)',
              boxShadow:
                '0 0 28px rgba(229, 193, 88, 0.1), 0 10px 28px rgba(0, 0, 0, 0.75)',
            }}
          >
            <div ref={ytMountRef} className="w-full h-full" />

            {/* Viewer protective overlay so accidental taps don't desync iframe */}
            {!isHost && <div className="absolute inset-0 z-10" aria-hidden="true" />}

            {!playerReady && !playerError && (
              <div className="absolute inset-0 z-20 bg-black/85 flex flex-col items-center justify-center gap-2 text-center px-4">
                <Film className="w-7 h-7 text-[#E5C158] animate-pulse" />
                <p className="text-[12px] font-semibold text-[#D4D4D8]">
                  Menyambungkan layar bioskop YouTube...
                </p>
              </div>
            )}

            {playerError && (
              <div className="absolute inset-0 z-20 bg-black/90 flex flex-col items-center justify-center gap-2 text-center px-5">
                <p className="text-[12.5px] font-semibold text-[#FF6961]">{playerError}</p>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => setChangeVideoOpen(true)}
                    className="mt-1 px-4 py-1.5 rounded-xl text-[12px] font-bold"
                    style={{
                      background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                      color: '#0D0B07',
                    }}
                  >
                    Ganti Link YouTube
                  </button>
                )}
              </div>
            )}

            {/* Viewer Tap-to-Start Sync Overlay if Mobile Browser Blocked Autoplay */}
            {!isHost && needsViewerTapToPlay && activeRoom.playback_state === 'playing' && (
              <button
                type="button"
                onClick={() => {
                  const p = ytPlayerRef.current;
                  if (!p) return;
                  try {
                    isApplyingRemoteSyncRef.current = Date.now() + 1000;
                    p.unMute();
                    p.setVolume?.(100);
                    setIsMuted(false);
                    setNeedsUnmuteTap(false);
                    setNeedsViewerTapToPlay(false);
                    const target = lastSyncRoomRef.current
                      ? getServerTargetPosition(lastSyncRoomRef.current)
                      : localTimeSec;
                    p.seekTo(target, true);
                    p.playVideo();
                  } catch {
                    // ignore
                  }
                }}
                className="absolute inset-0 z-30 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-center px-4"
              >
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center shadow-2xl border-2"
                  style={{
                    background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                    borderColor: '#FFF3C4',
                    color: '#0D0B07',
                  }}
                >
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </div>
                <span className="px-3 py-1 rounded-full bg-black/80 border border-[#E5C158]/50 text-[11.5px] font-bold text-[#F5D77F]">
                  Ketuk untuk Mulai Sinkron Video
                </span>
              </button>
            )}

            {/* Mobile Autoplay Unmute CTA */}
            {needsUnmuteTap && !needsViewerTapToPlay && (
              <button
                type="button"
                onClick={handleUnmuteTap}
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full border shadow-xl flex items-center gap-1.5 text-[11.5px] font-bold whitespace-nowrap"
                style={{
                  background: 'rgba(12, 12, 18, 0.94)',
                  borderColor: '#E5C158',
                  color: '#F5D77F',
                }}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Ketuk untuk Nyalakan Suara</span>
              </button>
            )}

            {/* Floating Live Coin / Support Toast Overlay */}
            {supportBanner && (
              <div className="absolute top-2.5 left-2.5 right-2.5 z-30 pointer-events-none flex justify-center">
                <div
                  className="px-3 py-1.5 rounded-xl border backdrop-blur-md flex items-center gap-2 shadow-2xl max-w-[340px]"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(20,16,10,0.95) 0%, rgba(32,24,12,0.94) 100%)',
                    borderColor: '#E5C158',
                    boxShadow: '0 8px 24px rgba(229, 193, 88, 0.3)',
                  }}
                >
                  <Avatar player={supportBanner.sender} size={28} />
                  <div className="min-w-0 flex-1 text-left">
                    <div className="text-[11px] font-bold text-[#F5D77F] truncate">
                      @{supportBanner.sender.username}
                    </div>
                    <div className="text-[10.5px] text-white truncate">
                      {supportBanner.kind === 'gift'
                        ? `Mengirim ${supportBanner.gift?.name || 'Gift'} ke Host!`
                        : `Kirim ${formatNumber(supportBanner.coin_amount)} Coin ke Host!`}
                    </div>
                  </div>
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                </div>
              </div>
            )}
          </div>

          {/* Slim Attached Control Bar */}
          <div
            className="rounded-[20px] border px-3 py-2 flex flex-col gap-1.5"
            style={{
              background: '#0D0D13',
              borderColor: 'rgba(229, 193, 88, 0.2)',
            }}
          >
            {/* Timeline & Timecode */}
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-bold text-[#D4D4D8] tabular-nums shrink-0">
                {formatDurationSec(displayedTime)}
              </span>
              <input
                type="range"
                min={0}
                max={progressMax}
                step={1}
                disabled={!isHost}
                value={Math.min(displayedTime, progressMax)}
                onMouseDown={() => isHost && setIsScrubbing(true)}
                onTouchStart={() => isHost && setIsScrubbing(true)}
                onChange={(e) => {
                  if (!isHost) return;
                  setScrubValue(Number(e.target.value));
                }}
                onMouseUp={(e) => {
                  if (!isHost) return;
                  const v = Number((e.target as HTMLInputElement).value);
                  setIsScrubbing(false);
                  dispatchHostControl({ action: 'seek', position_sec: v });
                }}
                onTouchEnd={(e) => {
                  if (!isHost) return;
                  const v = Number((e.target as HTMLInputElement).value);
                  setIsScrubbing(false);
                  dispatchHostControl({ action: 'seek', position_sec: v });
                }}
                className="flex-1 h-1 accent-[#E5C158] cursor-pointer disabled:cursor-default"
              />
              <span className="text-[10.5px] font-semibold text-[#A1A1AA] tabular-nums shrink-0">
                {durationSec > 0 ? formatDurationSec(durationSec) : '--:--'}
              </span>
            </div>

            {/* Single-Row Playback Controls */}
            {isHost ? (
              <div className="flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      dispatchHostControl({
                        action: activeRoom.playback_state === 'playing' ? 'pause' : 'play',
                        position_sec: localTimeSec,
                      })
                    }
                    className="h-7 px-3 rounded-full font-bold text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                    style={{
                      background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                      color: '#0D0B07',
                    }}
                  >
                    {activeRoom.playback_state === 'playing' ? (
                      <>
                        <Pause className="w-3 h-3 fill-current" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>Mulai</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      dispatchHostControl({
                        action: 'seek',
                        position_sec: Math.max(0, localTimeSec - 10),
                      })
                    }
                    className="h-7 px-2.5 rounded-full border border-white/10 bg-white/5 text-[10.5px] font-bold inline-flex items-center gap-0.5 hover:opacity-85 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>10d</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      dispatchHostControl({
                        action: 'seek',
                        position_sec: Math.min(progressMax, localTimeSec + 10),
                      })
                    }
                    className="h-7 px-2.5 rounded-full border border-white/10 bg-white/5 text-[10.5px] font-bold inline-flex items-center gap-0.5 hover:opacity-85 whitespace-nowrap"
                  >
                    <span>+10d</span>
                    <RotateCw className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <select
                    aria-label="Kecepatan putar"
                    value={activeRoom.playback_rate || 1}
                    onChange={(e) =>
                      dispatchHostControl({
                        action: 'rate',
                        playback_rate: Number(e.target.value),
                      })
                    }
                    className="h-7 px-2 rounded-full border border-white/10 bg-[#15151E] text-[10.5px] font-bold text-[#F5D77F] focus:outline-none"
                  >
                    {PLAYBACK_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}x
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setChangeYtUrl(activeRoom.youtube_url);
                      setChangeVideoError(null);
                      setChangeVideoOpen(true);
                    }}
                    className="h-7 px-2.5 rounded-full border border-[#E5C158]/30 bg-[#E5C158]/10 text-[10.5px] font-bold text-[#F5D77F] inline-flex items-center gap-1 whitespace-nowrap"
                    title="Ganti Film YouTube"
                  >
                    <Film className="w-3 h-3" />
                    <span>Ganti</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      dispatchHostControl({
                        action: 'visibility',
                        visibility: activeRoom.visibility === 'public' ? 'private' : 'public',
                      })
                    }
                    className="h-7 px-2.5 rounded-full border border-white/10 bg-white/5 text-[10.5px] font-bold text-[#E5C158] inline-flex items-center gap-1 whitespace-nowrap"
                    title="Ubah Privasi Room"
                  >
                    {activeRoom.visibility === 'public' ? (
                      <Globe className="w-3 h-3" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    <span>{activeRoom.visibility === 'public' ? 'Public' : 'Private'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="w-7 h-7 rounded-full border border-white/10 bg-white/5 flex items-center justify-center shrink-0"
                    aria-label={isMuted ? 'Nyalakan suara' : 'Bisukan suara'}
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#FF6961]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#E5C158]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="w-7 h-7 rounded-full border border-white/10 bg-white/5 flex items-center justify-center shrink-0"
                    aria-label="Layar penuh"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] text-[#D4D4D8] min-w-0">
                  <span className="font-semibold text-[#F5D77F] truncate">
                    {activeRoom.playback_state === 'playing'
                      ? 'Sedang Tayang · Tersinkron'
                      : 'Dijeda oleh Host'}
                  </span>
                  <span className="text-[#A1A1AA] text-[10.5px] tabular-nums shrink-0">
                    ({activeRoom.playback_rate || 1}x)
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="h-7 px-2.5 rounded-full border border-white/10 bg-white/5 text-[10.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {isMuted ? (
                      <>
                        <VolumeX className="w-3 h-3 text-[#FF6961]" />
                        <span>Mati</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3 text-[#E5C158]" />
                        <span>Suara</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleViewerResync}
                    className="h-7 px-2.5 rounded-full border border-[#E5C158]/30 bg-[#E5C158]/10 text-[10.5px] font-bold text-[#F5D77F] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Sinkron</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="w-7 h-7 rounded-full border border-white/10 bg-white/5 flex items-center justify-center shrink-0"
                    aria-label="Layar penuh"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM SECTION: Live Cinema Chat Lounge + Host Gift/Coin Bar */}
        <div
          className="relative flex-1 min-h-0 flex flex-col border-t"
          style={{
            background: '#0A0A0F',
            borderColor: 'rgba(229, 193, 88, 0.22)',
          }}
        >
          {/* Combined Host Stage + Chat Header Bar */}
          <div
            className="px-3 py-1.5 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'rgba(229, 193, 88, 0.14)', background: '#0E0E15' }}
          >
            <button
              type="button"
              onClick={() => hostPlayer?.username && onOpenProfile(hostPlayer.username)}
              className="flex items-center gap-2 min-w-0 text-left hover:opacity-90"
            >
              {hostPlayer && <Avatar player={hostPlayer} size={28} />}
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-display text-[12px] font-bold text-[#F7F5EE] truncate">
                    <AppleEmojiText text={hostPlayer?.name || 'Host'} />
                  </span>
                  {hostPlayer?.is_owner && <OwnerBadge compact />}
                  <span className="px-1.5 py-0.5 rounded-full bg-[#E5C158]/20 text-[8.5px] font-extrabold text-[#F5D77F] shrink-0">
                    HOST
                  </span>
                </div>
                <span className="text-[10px] text-[#A1A1AA] block truncate">
                  Obrolan Bioskop · {formatNumber(messages.length)} pesan
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openNobarGiftModal}
                className="h-7.5 px-3 rounded-full font-bold text-[11px] inline-flex items-center gap-1 active:scale-95 whitespace-nowrap shadow-sm"
                style={{
                  background: 'linear-gradient(135deg, #EC4899 0%, #F43F5E 100%)',
                  color: '#FFFFFF',
                }}
                title={isHost ? 'Kirim Gift ke Penonton' : 'Kirim Gift ke Host'}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{isHost ? 'Gift' : 'Gift Host'}</span>
              </button>
              <button
                type="button"
                onClick={openNobarCoinModal}
                className="h-7.5 px-3 rounded-full font-bold text-[11px] inline-flex items-center gap-1 active:scale-95 whitespace-nowrap shadow-sm"
                style={{
                  background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                  color: '#0D0B07',
                }}
                title={isHost ? 'Kirim Coin ke Penonton' : 'Kirim Coin ke Host'}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>{isHost ? 'Coin' : 'Coin Host'}</span>
              </button>
            </div>
          </div>

          {/* Messages Scroll Area (scrolls independently while video stays pinned above) */}
          <div
            ref={chatScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-2.5 flex flex-col gap-2.5"
          >
            {messages.length === 0 ? (
              <div className="my-auto py-6 text-center px-4">
                <p className="text-[12px] text-[#A1A1AA]">
                  Belum ada obrolan. Mulai sapa penonton lainnya sambil nobar!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.player_id === currentUser.id;
                const canDelete = isMine || isHost || currentUser.is_owner;
                const isSupportMsg = msg.kind === 'gift' || msg.kind === 'coin';
                const isMsgHost = msg.player_id === activeRoom.host_player_id;

                // Group reactions by emoji
                const groupedReacts = new Map<
                  string,
                  { emoji: string; count: number; byMe: boolean }
                >();
                for (const r of msg.reactions || []) {
                  const prev = groupedReacts.get(r.emoji) || {
                    emoji: r.emoji,
                    count: 0,
                    byMe: false,
                  };
                  prev.count += 1;
                  if (r.player_id === currentUser.id) prev.byMe = true;
                  groupedReacts.set(r.emoji, prev);
                }

                // Centered luxury shoutout card for Gift & Coin alerts
                if (isSupportMsg) {
                  return (
                    <div
                      key={msg.id}
                      ref={(el) => {
                        if (el) messageRefs.current.set(msg.id, el);
                        else messageRefs.current.delete(msg.id);
                      }}
                      className="self-center max-w-[92%] rounded-2xl px-3 py-1.5 border bg-[#1D160B] flex items-center gap-2 shadow-md"
                      style={{ borderColor: 'rgba(229, 193, 88, 0.5)' }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          msg.sender?.username && onOpenProfile(msg.sender.username)
                        }
                        className="shrink-0"
                      >
                        {msg.sender && <Avatar player={msg.sender} size={28} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10.5px] font-bold text-[#F5D77F] truncate">
                          <AppleEmojiText text={msg.sender?.name || 'Pengguna'} /> (@
                          {msg.sender?.username || 'user'})
                        </div>
                        <div className="text-[11.5px] font-bold text-[#FAF5E6] leading-snug break-words">
                          <AppleEmojiText text={msg.text} />
                        </div>
                      </div>
                      <span className="text-[9.5px] text-[#E5C158]/80 shrink-0 tabular-nums">
                        {formatWibClock(msg.created_at)}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    ref={(el) => {
                      if (el) messageRefs.current.set(msg.id, el);
                      else messageRefs.current.delete(msg.id);
                    }}
                    className="w-full"
                  >
                    <SwipeToReplyRow
                      onReply={() => triggerNobarReply(msg)}
                      direction={isMine ? 'left' : 'right'}
                      accentColor="#E5C158"
                      className="w-full"
                    >
                      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`flex items-end gap-2 max-w-[88%] ${
                            isMine ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                      <button
                        type="button"
                        onClick={() =>
                          msg.sender?.username && onOpenProfile(msg.sender.username)
                        }
                        className="shrink-0 mb-0.5"
                      >
                        {msg.sender ? (
                          <Avatar player={msg.sender} size={32} />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-white/10" />
                        )}
                      </button>

                      {(() => {
                        const safeStickerUrl =
                          msg.kind === 'sticker' && msg.sticker_url
                            ? sanitizeMediaUrl(msg.sticker_url)
                            : null;
                        if (safeStickerUrl) {
                          return (
                            <div
                              className={`min-w-0 flex flex-col ${
                                isMine ? 'items-end' : 'items-start'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  msg.sender?.username && onOpenProfile(msg.sender.username)
                                }
                                className={`flex items-center gap-1.5 min-w-0 text-left hover:opacity-85 mb-1 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-sm ${
                                  isMine ? 'justify-end' : 'justify-start'
                                }`}
                              >
                                <span
                                  className="text-[10.5px] font-bold truncate"
                                  style={{ color: isMine ? '#F5D77F' : '#E5C158' }}
                                >
                                  <AppleEmojiText text={msg.sender?.name || 'Pengguna'} />
                                </span>
                                {msg.sender?.is_owner && <OwnerBadge compact />}
                                {isMsgHost && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#E5C158]/20 text-[8.5px] font-extrabold text-[#F5D77F] shrink-0">
                                    HOST
                                  </span>
                                )}
                                <span className="text-[9.5px] text-white/60 truncate">
                                  @{msg.sender?.username || 'user'}
                                </span>
                              </button>

                              {msg.reply_to && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = messageRefs.current.get(msg.reply_to!.id);
                                    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                  }}
                                  className="mb-1 max-w-[210px] text-left px-2.5 py-1 rounded-xl border-l-2 bg-black/55 backdrop-blur-sm hover:bg-black/65 transition-colors"
                                  style={{ borderLeftColor: '#E5C158' }}
                                >
                                  <div className="text-[10px] font-bold text-[#F5D77F] truncate">
                                    <AppleEmojiText text={msg.reply_to.sender_name} /> (@
                                    {msg.reply_to.sender_username})
                                  </div>
                                  <div className="text-[10.5px] text-[#D4D4D8] truncate">
                                    <AppleEmojiText text={msg.reply_to.text || 'Stiker'} />
                                  </div>
                                </button>
                              )}

                              <div className="relative inline-block">
                                <img
                                  src={safeStickerUrl}
                                  alt={msg.sticker_name || 'Stiker Nobar'}
                                  referrerPolicy="no-referrer"
                                  onClick={() => setPreviewStickerMsg(msg)}
                                  className="w-[120px] h-[120px] object-contain cursor-pointer transition-transform active:scale-95 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                                />
                                <span className="absolute bottom-0.5 right-0.5 px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-[9px] text-white/90 tabular-nums pointer-events-none">
                                  {formatWibClock(msg.created_at)}
                                </span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            className={`min-w-0 rounded-2xl px-3 py-1.5 border shadow-sm ${
                              isMine ? 'rounded-br-sm' : 'rounded-bl-sm'
                            }`}
                            style={
                              isMine
                                ? {
                                    background:
                                      'linear-gradient(135deg, #2D2310 0%, #1F180B 100%)',
                                    borderColor: 'rgba(229, 193, 88, 0.45)',
                                    color: '#FAF5E6',
                                  }
                                : {
                                    background: '#161722',
                                    borderColor: 'rgba(255, 255, 255, 0.1)',
                                    color: '#F4F4F5',
                                  }
                            }
                          >
                            {/* Account Name + Owner/Host Tag + @username */}
                            <button
                              type="button"
                              onClick={() =>
                                msg.sender?.username && onOpenProfile(msg.sender.username)
                              }
                              className={`flex items-center gap-1.5 min-w-0 text-left hover:opacity-85 mb-0.5 ${
                                isMine ? 'justify-end ml-auto' : 'justify-start'
                              }`}
                            >
                              <span
                                className="text-[11px] font-bold truncate"
                                style={{ color: isMine ? '#F5D77F' : '#E5C158' }}
                              >
                                <AppleEmojiText text={msg.sender?.name || 'Pengguna'} />
                              </span>
                              {msg.sender?.is_owner && <OwnerBadge compact />}
                              {isMsgHost && (
                                <span className="px-1.5 py-0.5 rounded bg-[#E5C158]/20 text-[8.5px] font-extrabold text-[#F5D77F] shrink-0">
                                  HOST
                                </span>
                              )}
                              <span className="text-[10px] text-white/60 truncate">
                                @{msg.sender?.username || 'user'}
                              </span>
                            </button>

                            {/* Quoted Reply Preview */}
                            {msg.reply_to && (
                              <button
                                type="button"
                                onClick={() => {
                                  const target = messageRefs.current.get(msg.reply_to!.id);
                                  target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                }}
                                className="my-1 w-full text-left px-2 py-1 rounded-lg border-l-2 bg-black/25 hover:bg-black/35 transition-colors"
                                style={{ borderLeftColor: '#E5C158' }}
                              >
                                <div className="text-[10px] font-bold text-[#F5D77F] truncate">
                                  <AppleEmojiText text={msg.reply_to.sender_name} /> (@
                                  {msg.reply_to.sender_username})
                                </div>
                                <div className="text-[10.5px] text-[#D4D4D8] truncate">
                                  <AppleEmojiText text={msg.reply_to.text || 'Stiker'} />
                                </div>
                              </button>
                            )}

                            {/* Message Body + Inline Bottom-Right WIB Clock */}
                            <div className="text-[12.5px] leading-[1.4] break-words">
                              <AppleEmojiText text={msg.text} />
                            </div>
                            <div className="mt-0.5 flex items-center justify-end text-[9px] text-white/55 tabular-nums">
                              {formatWibClock(msg.created_at)}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Grouped Apple Emoji Reactions Row */}
                    {groupedReacts.size > 0 && (
                      <div
                        className={`mt-1 flex items-center gap-1 flex-wrap ${
                          isMine ? 'pr-9 justify-end' : 'pl-9 justify-start'
                        }`}
                      >
                        {Array.from(groupedReacts.values()).map((grp) => (
                          <button
                            key={grp.emoji}
                            type="button"
                            onClick={() => handleReactMsg(msg.id, grp.emoji)}
                            className="px-1.5 py-0.5 rounded-full border text-[10.5px] inline-flex items-center gap-1 tabular-nums transition-transform active:scale-95"
                            style={{
                              background: grp.byMe
                                ? 'rgba(229, 193, 88, 0.24)'
                                : 'rgba(20, 20, 28, 0.92)',
                              borderColor: grp.byMe
                                ? '#E5C158'
                                : 'rgba(255, 255, 255, 0.14)',
                              color: grp.byMe ? '#F5D77F' : '#E4E4E7',
                            }}
                          >
                            <AppleEmoji emoji={grp.emoji} size={13} />
                            <span className="font-bold">{grp.count}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Message Actions: Reply / Full Emoji Reaction / Delete */}
                    <div
                      className={`mt-0.5 flex items-center gap-3 text-[10px] text-[#A1A1AA] ${
                        isMine ? 'pr-9 justify-end' : 'pl-9 justify-start'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => triggerNobarReply(msg)}
                        className="inline-flex items-center gap-1 hover:text-[#F5D77F] py-0.5"
                      >
                        <Reply className="w-3 h-3" />
                        <span>Balas</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setComposerEmojiOpen(false);
                          setComposerStickerOpen(false);
                          setReactPickerMsgId((cur) => (cur === msg.id ? null : msg.id));
                        }}
                        className="inline-flex items-center gap-1 hover:text-[#F5D77F] py-0.5"
                      >
                        <Smile className="w-3 h-3" />
                        <span>Reaksi</span>
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMsg(msg.id)}
                          className="inline-flex items-center gap-1 hover:text-[#FF6961] py-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                      </div>
                    </SwipeToReplyRow>
                  </div>
                );
              })
            )}
          </div>

          {/* Anchored Emoji & Sticker Picker Inside Chat Area (never covers video player) */}
          {(composerEmojiOpen || composerStickerOpen || reactPickerMsgId) && (
            <div className="absolute left-2 right-2 bottom-[54px] z-30">
              {reactPickerMsgId ? (
                <AppleEmojiPicker
                  compact
                  defaultCategory="all"
                  title="Semua Emoji Reaksi iPhone"
                  onSelect={(emoji) => handleReactMsg(reactPickerMsgId, emoji)}
                  onClose={() => setReactPickerMsgId(null)}
                />
              ) : composerStickerOpen ? (
                <StickerPicker
                  currentUser={currentUser}
                  onSelectSticker={handleSendSticker}
                  onClose={() => setComposerStickerOpen(false)}
                  onRequireTelegram={onRequireTelegram}
                />
              ) : (
                <AppleEmojiPicker
                  compact
                  defaultCategory="all"
                  onSelect={(emoji) => setChatText((prev) => `${prev}${emoji}`.slice(0, 600))}
                  onClose={() => setComposerEmojiOpen(false)}
                />
              )}
            </div>
          )}

          {/* Typing Indicator */}
          {typingList.length > 0 && (
            <div className="px-3 py-0.5 text-[10.5px] font-medium text-[#E5C158] truncate shrink-0">
              {typingList.slice(0, 2).join(', ')}
              {typingList.length > 2 ? ` +${typingList.length - 2}` : ''} sedang mengetik...
            </div>
          )}

          {/* Chat Composer (pinned at bottom of chat lounge) */}
          <div
            className="px-2.5 py-2 border-t flex flex-col gap-1.5 shrink-0"
            style={{ borderColor: 'rgba(229, 193, 88, 0.16)', background: '#0D0D13' }}
          >
            {replyTo && (
              <div
                className="px-2.5 py-1 rounded-lg border flex items-center justify-between gap-2"
                style={{
                  background: 'rgba(229, 193, 88, 0.08)',
                  borderColor: 'rgba(229, 193, 88, 0.3)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-[#F5D77F] truncate">
                    Membalas @{replyTo.sender?.username || 'user'}
                  </div>
                  <div className="text-[10.5px] text-[#D4D4D8] truncate">
                    <AppleEmojiText
                      text={replyTo.text || (replyTo.kind === 'sticker' ? 'Stiker' : '')}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="p-0.5 text-[#A1A1AA] hover:text-white"
                  aria-label="Batal balas"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setReactPickerMsgId(null);
                  setComposerStickerOpen(false);
                  setComposerEmojiOpen((v) => !v);
                }}
                className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0"
                style={{
                  background: composerEmojiOpen
                    ? 'rgba(229, 193, 88, 0.2)'
                    : 'rgba(255, 255, 255, 0.05)',
                  borderColor: 'rgba(229, 193, 88, 0.24)',
                  color: composerEmojiOpen ? '#F5D77F' : '#A1A1AA',
                }}
                aria-label="Emoji iPhone"
              >
                <Smile className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setReactPickerMsgId(null);
                  setComposerEmojiOpen(false);
                  setComposerStickerOpen((v) => !v);
                }}
                className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0"
                style={{
                  background: composerStickerOpen
                    ? 'rgba(229, 193, 88, 0.2)'
                    : 'rgba(255, 255, 255, 0.05)',
                  borderColor: 'rgba(229, 193, 88, 0.24)',
                  color: composerStickerOpen ? '#F5D77F' : '#A1A1AA',
                }}
                aria-label="Kirim stiker"
                title="Kirim stiker"
              >
                <Sticker className="w-4 h-4" />
              </button>

              <input
                ref={chatInputRef}
                type="text"
                maxLength={600}
                value={chatText}
                onFocus={() => {
                  setTimeout(() => {
                    const el = chatScrollRef.current;
                    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                  }, 140);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setChatText(val);
                  const now = Date.now();
                  if (now - lastTypingEmitRef.current > 1200) {
                    lastTypingEmitRef.current = now;
                    sendWsEvent('nobar:typing', {
                      room_id: activeRoom.id,
                      is_typing: val.trim().length > 0,
                    });
                    broadcastRoomRealtime('nobar:typing', {
                      room_id: activeRoom.id,
                      sender_id: currentUser.id,
                      sender_name: currentUser.name || currentUser.username,
                      is_typing: val.trim().length > 0,
                    });
                  }
                }}
                placeholder="Ketik chat sambil nobar..."
                className="flex-1 h-9.5 px-4 rounded-full border text-[12.5px] focus:outline-none min-w-0"
                style={{
                  background: '#08080C',
                  borderColor: 'rgba(229, 193, 88, 0.22)',
                  color: '#F7F5EE',
                }}
              />

              <button
                type="submit"
                disabled={sendingChat || !chatText.trim()}
                className="w-9.5 h-9.5 rounded-full font-bold inline-flex items-center justify-center shrink-0 disabled:opacity-45 shadow-md"
                style={{
                  background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                  color: '#0D0B07',
                }}
                aria-label="Kirim pesan"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Live Viewers Modal */}
      {viewersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setViewersOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] max-h-[75dvh] rounded-t-[28px] sm:rounded-[28px] border flex flex-col overflow-hidden nz-sheet-enter shadow-2xl"
            style={{
              background: 'linear-gradient(160deg, rgba(20,19,28,0.98) 0%, rgba(12,12,17,0.99) 100%)',
              borderColor: 'rgba(229, 193, 88, 0.28)',
              color: '#F7F5EE',
            }}
          >
            <div
              className="px-4 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'rgba(229, 193, 88, 0.16)' }}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#E5C158]" />
                <h3 className="font-display text-[14.5px] font-bold">
                  Penonton di Studio ({formatNumber(activeRoom.viewer_count)})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewersOpen(false)}
                className="w-8 h-8 rounded-full border border-white/12 bg-white/6 flex items-center justify-center text-[#A1A1AA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto flex flex-col gap-2">
              {(activeRoom.viewers && activeRoom.viewers.length > 0
                ? activeRoom.viewers
                : activeRoom.host
                ? [activeRoom.host]
                : []
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setViewersOpen(false);
                    onOpenProfile(v.username);
                  }}
                  className="w-full p-2.5 rounded-[18px] border border-white/10 bg-white/5 flex items-center justify-between gap-2 text-left hover:opacity-90"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar player={v} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[13px] font-bold truncate">
                          <AppleEmojiText text={v.name} />
                        </span>
                        {v.is_owner && <OwnerBadge compact />}
                      </div>
                      <span className="text-[11.5px] text-[#A1A1AA] block truncate">
                        @{v.username}
                      </span>
                    </div>
                  </div>
                  {v.id === activeRoom.host_player_id && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E5C158]/20 text-[10px] font-extrabold text-[#F5D77F]">
                      HOST
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Host Change YouTube Video Modal */}
      {changeVideoOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setChangeVideoOpen(false)}
        >
          <form
            onSubmit={handleChangeVideo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-t-[28px] sm:rounded-[28px] border overflow-hidden p-5 flex flex-col gap-3.5 nz-sheet-enter shadow-2xl"
            style={{
              background: 'linear-gradient(160deg, rgba(20,19,28,0.98) 0%, rgba(12,12,17,0.99) 100%)',
              borderColor: 'rgba(229, 193, 88, 0.28)',
              color: '#F7F5EE',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[15px] font-bold">Ganti Video YouTube</h3>
              <button
                type="button"
                onClick={() => setChangeVideoOpen(false)}
                className="w-8 h-8 rounded-full border border-white/12 bg-white/6 flex items-center justify-center text-[#A1A1AA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="url"
              required
              value={changeYtUrl}
              onChange={(e) => {
                setChangeYtUrl(e.target.value);
                setChangeVideoError(null);
              }}
              placeholder="tempelkan link youtube disini"
              className="w-full h-11 px-4 rounded-full border text-[13px] focus:outline-none"
              style={{
                background: '#09090D',
                borderColor: 'rgba(229, 193, 88, 0.25)',
                color: '#F7F5EE',
              }}
            />
            {changeVideoError && (
              <p className="text-[12px] text-[#FF6961]">{changeVideoError}</p>
            )}
            <button
              type="submit"
              disabled={changingVideo || !parsedChangeYt}
              className="w-full h-11 rounded-full font-bold text-[13px] disabled:opacity-45 shadow-md"
              style={{
                background: 'linear-gradient(135deg, #F5D77F 0%, #D4A338 100%)',
                color: '#0D0B07',
              }}
            >
              {changingVideo ? 'Mengganti...' : 'Putar Sekarang untuk Semua'}
            </button>
          </form>
        </div>
      )}

      {/* Send Gift to Host / Viewer Modal */}
      {sendGiftOpen && (
        <SendGiftModal
          currentUser={currentUser}
          initialRecipient={isHost ? null : hostPlayer}
          allPlayers={modalPlayers}
          nobarRoomId={activeRoom.id}
          onClose={() => setSendGiftOpen(false)}
          onGiftSent={(res) => {
            setSendGiftOpen(false);
            if (typeof res.senderCoins === 'number') {
              onCurrentUserCoinsChange(res.senderCoins);
            }
            const alertPayload: NobarSupportAlert = {
              id: res.record?.id || `local-gift-${Date.now()}`,
              room_id: activeRoom.id,
              kind: 'gift',
              sender: currentUser,
              recipient: res.recipient,
              gift: res.gift,
              note: res.note || null,
              created_at: new Date().toISOString(),
            };
            triggerSupportCelebration(alertPayload);
            broadcastRoomRealtime('nobar:support_alert', alertPayload);
            api
              .getNobarRoom(activeRoom.id, true)
              .then((r) => setMessages(r.messages || []))
              .catch(() => {});
          }}
        />
      )}

      {/* Send Coin to Host / Viewer Modal */}
      {transferCoinOpen && (
        <TransferCoinModal
          currentUser={currentUser}
          allPlayers={modalPlayers}
          initialRecipient={isHost ? null : hostPlayer}
          nobarRoomId={activeRoom.id}
          onClose={() => setTransferCoinOpen(false)}
          onTransferSuccess={(res) => {
            setTransferCoinOpen(false);
            if (typeof res.senderCoins === 'number') {
              onCurrentUserCoinsChange(res.senderCoins);
            }
            const alertPayload: NobarSupportAlert = {
              id: `local-coin-${Date.now()}`,
              room_id: activeRoom.id,
              kind: 'coin',
              sender: currentUser,
              recipient: res.recipient,
              coin_amount: res.amount,
              created_at: new Date().toISOString(),
            };
            triggerSupportCelebration(alertPayload);
            broadcastRoomRealtime('nobar:support_alert', alertPayload);
            api
              .getNobarRoom(activeRoom.id, true)
              .then((r) => setMessages(r.messages || []))
              .catch(() => {});
          }}
        />
      )}

      <StickerPreviewSheet
        sticker={
          previewStickerMsg && previewStickerMsg.sticker_url
            ? {
                id: previewStickerMsg.sticker_id || null,
                image_url: previewStickerMsg.sticker_url,
                name: previewStickerMsg.sticker_name || 'Stiker Nobar',
                category: previewStickerMsg.sticker_category || null,
                scope: previewStickerMsg.sticker_id?.startsWith('gstick_') ? 'global' : 'personal',
                creator:
                  previewStickerMsg.sticker_creator || previewStickerMsg.sender?.username || null,
              }
            : null
        }
        currentUser={currentUser}
        onClose={() => setPreviewStickerMsg(null)}
        onRequireTelegram={onRequireTelegram}
        onReact={
          previewStickerMsg
            ? () => {
                setComposerEmojiOpen(false);
                setComposerStickerOpen(false);
                setReactPickerMsgId(previewStickerMsg.id);
              }
            : undefined
        }
        onReply={previewStickerMsg ? () => triggerNobarReply(previewStickerMsg) : undefined}
        onDeleteForAll={
          previewStickerMsg &&
          (previewStickerMsg.player_id === currentUser.id || isHost || currentUser.is_owner)
            ? () => handleDeleteMsg(previewStickerMsg.id)
            : undefined
        }
      />
    </div>
  );
};

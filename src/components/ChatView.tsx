import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  CheckCheck,
  ImagePlus,
  LogOut,
  MessageSquarePlus,
  Mic,
  MoreVertical,
  Palette,
  Pin,
  Reply,
  RotateCcw,
  Send,
  Smile,
  Square,
  Sticker,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ChatGroup, ChatStreakInfo, ConversationItem, Message, Player, StickerItem } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { formatClockTime, formatLastSeenWib, formatRelativeTime, sanitizeMediaUrl } from '../utils/format';
import { maskDanaKagetUrlsInPreview } from '../utils/links';
import {
  DEFAULT_CHAT_APPEARANCE,
  getChatAppearanceRoomKey,
  getChatThemeById,
  getChatWallpaperById,
  loadChatAppearance,
  loadPersonalChatTheme,
  normalizeChatAppearance,
  saveChatAppearance,
  savePersonalChatTheme,
  type ChatAppearanceConfig,
} from '../utils/chatAppearance';
import { Avatar } from './Avatar';
import { AppleEmoji, AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { ChatAppearanceSheet, type ChatAppearanceTargetOption } from './ChatAppearanceSheet';
import {
  ChatStreakDetailSheet,
  DmHeaderMochiButton,
  DmRightEdgeStreakPet,
  GroupStreakAboveName,
  MochiStreakPetSvg,
} from './ChatStreakVisuals';
import { CuteEmptyChat } from './CuteCharms';
import { OwnerBadge } from './PlayerBadges';
import { RichCaption } from './RichCaption';
import {
  StickerPicker,
  StickerPreviewSheet,
  invalidateStickerCollectionsCache,
} from './StickerPicker';
import { SwipeToReplyRow } from './SwipeToReplyRow';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface ChatViewProps {
  currentUser: Player;
  allPlayers: Player[];
  initialDmPeer?: Player | null;
  initialDraftText?: string | null;
  wsEvents: { event: string; payload: any; seq: number } | null;
  sendWsEvent?: (event: string, payload: unknown) => void;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
}

function sortConversations(list: ConversationItem[]): ConversationItem[] {
  return [...list].sort((a, b) => {
    const ap = a.is_pinned ? 1 : 0;
    const bp = b.is_pinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    if (ap && bp) {
      const pa = new Date(a.pinned_at || 0).getTime();
      const pb = new Date(b.pinned_at || 0).getTime();
      const ma = new Date(a.last_message?.created_at || a.group?.created_at || 0).getTime();
      const mb = new Date(b.last_message?.created_at || b.group?.created_at || 0).getTime();
      return Math.max(mb, pb) - Math.max(ma, pa);
    }
    const ta = a.last_message?.created_at || a.group?.created_at || '';
    const tb = b.last_message?.created_at || b.group?.created_at || '';
    return tb.localeCompare(ta);
  });
}

export const ChatView: React.FC<ChatViewProps> = ({
  currentUser,
  allPlayers,
  initialDmPeer,
  initialDraftText,
  wsEvents,
  sendWsEvent,
  onClose,
  onOpenProfile,
}) => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [filterTab, setFilterTab] = useState<'all' | 'dm' | 'group'>('all');
  const [togglingPinKey, setTogglingPinKey] = useState<string | null>(null);
  const [openInboxMenuKey, setOpenInboxMenuKey] = useState<string | null>(null);
  const [confirmDeleteChatKey, setConfirmDeleteChatKey] = useState<string | null>(null);
  const [deletingChatKey, setDeletingChatKey] = useState<string | null>(null);
  const [threadMenuOpen, setThreadMenuOpen] = useState(false);

  // Active thread
  const [activeDmPeer, setActiveDmPeer] = useState<Player | null>(initialDmPeer || null);
  const [activeGroup, setActiveGroup] = useState<ChatGroup | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadBlocked, setThreadBlocked] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);

  // Typing & Emoji Pickers
  const [typingByPeer, setTypingByPeer] = useState<Record<string, boolean>>({});
  const [typingByGroup, setTypingByGroup] = useState<Record<string, string | null>>({});
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [composerStickerOpen, setComposerStickerOpen] = useState(false);
  const [previewStickerMsg, setPreviewStickerMsg] = useState<Message | null>(null);
  const [reactEmojiPickerMsgId, setReactEmojiPickerMsgId] = useState<string | null>(null);

  // Composer
  const [text, setText] = useState('');
  const [replyTarget, setReplyTarget] = useState<Message | null>(null);
  const [pendingMedia, setPendingMedia] = useState<{
    url: string;
    type: 'image' | 'video';
    uploadPromise?: Promise<string> | null;
    isObjectUrl?: boolean;
  } | null>(null);
  const [pendingAudio, setPendingAudio] = useState<{
    blob: Blob;
    url: string;
    mimeType: string;
    durationSec: number;
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);

  // Modals: New DM, New Group, Add Member, Chat Appearance
  const [newDmOpen, setNewDmOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [appearanceSheetOpen, setAppearanceSheetOpen] = useState(false);
  const [appearanceTargetOverride, setAppearanceTargetOverride] =
    useState<ChatAppearanceTargetOption | null>(null);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [appearanceByRoom, setAppearanceByRoom] = useState<Record<string, ChatAppearanceConfig>>({});
  const [personalThemeByRoom, setPersonalThemeByRoom] = useState<Record<string, string | null>>({});
  const [streakByRoom, setStreakByRoom] = useState<Record<string, ChatStreakInfo>>({});
  const [streakSheetTarget, setStreakSheetTarget] = useState<{
    type: 'dm' | 'group';
    id: string;
    title: string;
    peerUsername?: string;
  } | null>(null);
  const [pattingStreak, setPattingStreak] = useState(false);
  const [patBurstByRoom, setPatBurstByRoom] = useState<Record<string, boolean>>({});
  const [restoringStreak, setRestoringStreak] = useState(false);
  const [restoreStreakError, setRestoreStreakError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const recordingCancelRef = useRef(false);
  const recordingAutoSendRef = useRef(false);
  const pendingAudioUrlRef = useRef<string | null>(null);
  const activeThreadKeyRef = useRef<string>('');
  const typingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const patBurstTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const lastTypingSentAtRef = useRef<number>(0);
  const stopTypingEmitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conversationsRef = useRef<ConversationItem[]>(conversations);
  conversationsRef.current = conversations;
  const activeDmPeerRef = useRef<Player | null>(activeDmPeer);
  activeDmPeerRef.current = activeDmPeer;
  const activeGroupRef = useRef<ChatGroup | null>(activeGroup);
  activeGroupRef.current = activeGroup;

  const applyStreakUpdate = (
    targetType: 'dm' | 'group',
    targetId: string,
    streak: ChatStreakInfo | null | undefined,
    opts?: { patBurst?: boolean }
  ) => {
    if (!streak) return;
    const roomKey = `${targetType}:${targetId}`;
    setStreakByRoom((prev) => ({ ...prev, [roomKey]: streak }));
    setConversations((prev) =>
      prev.map((c) => (c.type === targetType && c.id === targetId ? { ...c, streak } : c))
    );
    setActiveGroup((prev) =>
      targetType === 'group' && prev && prev.id === targetId ? { ...prev, streak } : prev
    );
    if (opts?.patBurst) {
      if (patBurstTimersRef.current[roomKey]) clearTimeout(patBurstTimersRef.current[roomKey]);
      setPatBurstByRoom((prev) => ({ ...prev, [roomKey]: true }));
      patBurstTimersRef.current[roomKey] = setTimeout(() => {
        setPatBurstByRoom((prev) => ({ ...prev, [roomKey]: false }));
      }, 900);
    }
  };

  const triggerReply = (msg: Message) => {
    setReplyTarget(msg);
    setSelectedMsgId(null);
    setReactEmojiPickerMsgId(null);
    setTimeout(() => {
      composerInputRef.current?.focus();
    }, 60);
  };

  const emitTypingSignal = (isTyping: boolean) => {
    if (!sendWsEvent) return;
    if (activeDmPeer && !threadBlocked) {
      sendWsEvent('chat:typing', { receiver_id: activeDmPeer.id, is_typing: isTyping });
    } else if (activeGroup) {
      sendWsEvent('chat:typing', { group_id: activeGroup.id, is_typing: isTyping });
    }
  };

  const handleComposerTextChange = (val: string) => {
    setText(val);
    if (!val.trim()) {
      if (stopTypingEmitTimerRef.current) clearTimeout(stopTypingEmitTimerRef.current);
      lastTypingSentAtRef.current = 0;
      emitTypingSignal(false);
      return;
    }
    const now = Date.now();
    if (now - lastTypingSentAtRef.current > 1100) {
      lastTypingSentAtRef.current = now;
      emitTypingSignal(true);
    }
    if (stopTypingEmitTimerRef.current) clearTimeout(stopTypingEmitTimerRef.current);
    stopTypingEmitTimerRef.current = setTimeout(() => {
      lastTypingSentAtRef.current = 0;
      emitTypingSignal(false);
    }, 2400);
  };

  const loadConversations = async () => {
    try {
      const res = await api.getConversations();
      setConversations(res.conversations);
      setStreakByRoom((prev) => {
        const next = { ...prev };
        for (const c of res.conversations) {
          if (c.streak) {
            next[`${c.type}:${c.id}`] = c.streak;
          }
        }
        return next;
      });
    } finally {
      setLoadingList(false);
    }
  };

  const silentSyncActiveThread = async () => {
    const dmPeer = activeDmPeerRef.current;
    const grp = activeGroupRef.current;
    if (dmPeer) {
      const expectedKey = `dm:${dmPeer.id}`;
      try {
        const res = await api.getDmMessages(dmPeer.id);
        if (activeThreadKeyRef.current !== expectedKey) return;
        setActiveDmPeer(res.peer);
        setThreadBlocked(res.blocked);
        setMessages((prev) => {
          const pendingTemps = prev.filter((m) => m.id.startsWith('temp-'));
          if (pendingTemps.length === 0) return res.messages;
          const serverIds = new Set(res.messages.map((m) => m.id));
          return [...res.messages, ...pendingTemps.filter((t) => !serverIds.has(t.id))];
        });
        const rk = res.roomKey || getChatAppearanceRoomKey(currentUser.id, 'dm', res.peer.id);
        const normalized = normalizeChatAppearance({
          ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
          chatThemeId: null,
        });
        setAppearanceByRoom((prev) => ({ ...prev, [rk]: normalized }));
        saveChatAppearance(currentUser.id, normalized, rk);
        if (res.streak) applyStreakUpdate('dm', res.peer.id, res.streak);
      } catch {
        // ignore transient background sync failures
      }
    } else if (grp) {
      const expectedKey = `group:${grp.id}`;
      try {
        const res = await api.getGroupMessages(grp.id);
        if (activeThreadKeyRef.current !== expectedKey) return;
        setActiveGroup(res.group);
        setMessages((prev) => {
          const pendingTemps = prev.filter((m) => m.id.startsWith('temp-'));
          if (pendingTemps.length === 0) return res.messages;
          const serverIds = new Set(res.messages.map((m) => m.id));
          return [...res.messages, ...pendingTemps.filter((t) => !serverIds.has(t.id))];
        });
        const rk = res.roomKey || getChatAppearanceRoomKey(currentUser.id, 'group', res.group.id);
        const normalized = normalizeChatAppearance({
          ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
          chatThemeId: null,
        });
        setAppearanceByRoom((prev) => ({ ...prev, [rk]: normalized }));
        saveChatAppearance(currentUser.id, normalized, rk);
        const streakObj = res.streak || res.group.streak;
        if (streakObj) applyStreakUpdate('group', res.group.id, streakObj);
      } catch {
        // ignore transient background sync failures
      }
    }
  };

  useEffect(() => {
    loadConversations();
    setAppearanceByRoom({});
    setPersonalThemeByRoom({});
    setStreakByRoom({});
  }, [currentUser.id]);

  useEffect(() => {
    const syncAll = () => {
      void loadConversations();
      void silentSyncActiveThread();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    };
    window.addEventListener('nz-ws-open', syncAll);
    window.addEventListener('focus', syncAll);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    }, 5000);
    return () => {
      window.removeEventListener('nz-ws-open', syncAll);
      window.removeEventListener('focus', syncAll);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [currentUser.id]);

  const availableAppearanceTargets = useMemo<ChatAppearanceTargetOption[]>(() => {
    const out: ChatAppearanceTargetOption[] = [];
    for (const c of conversations) {
      if (c.type === 'dm' && c.peer && !c.peer.has_blocked_me) {
        out.push({ type: 'dm', id: c.id, label: c.peer.name || `@${c.peer.username}` });
      } else if (c.type === 'group' && c.group) {
        out.push({ type: 'group', id: c.id, label: c.group.name || 'Grup' });
      }
    }
    return out;
  }, [conversations]);

  const activeThreadAppearanceTarget = useMemo<ChatAppearanceTargetOption | null>(() => {
    if (activeDmPeer) {
      return {
        type: 'dm',
        id: activeDmPeer.id,
        label: activeDmPeer.has_blocked_me ? 'Pengguna' : activeDmPeer.name || `@${activeDmPeer.username}`,
      };
    }
    if (activeGroup) {
      return {
        type: 'group',
        id: activeGroup.id,
        label: activeGroup.name || 'Grup',
      };
    }
    return null;
  }, [activeDmPeer, activeGroup]);

  const effectiveAppearanceTarget: ChatAppearanceTargetOption | null =
    activeThreadAppearanceTarget || appearanceTargetOverride;

  const activeRoomKey = activeThreadAppearanceTarget
    ? getChatAppearanceRoomKey(
        currentUser.id,
        activeThreadAppearanceTarget.type,
        activeThreadAppearanceTarget.id
      )
    : null;

  const sheetRoomKey = effectiveAppearanceTarget
    ? getChatAppearanceRoomKey(
        currentUser.id,
        effectiveAppearanceTarget.type,
        effectiveAppearanceTarget.id
      )
    : null;

  const activeSyncedAppearance: ChatAppearanceConfig = activeRoomKey
    ? appearanceByRoom[activeRoomKey] || loadChatAppearance(currentUser.id, activeRoomKey)
    : DEFAULT_CHAT_APPEARANCE;

  const activePersonalThemeId: string | null = activeRoomKey
    ? activeRoomKey in personalThemeByRoom
      ? personalThemeByRoom[activeRoomKey]
      : loadPersonalChatTheme(currentUser.id, activeRoomKey)
    : null;

  const chatAppearance: ChatAppearanceConfig = {
    ...activeSyncedAppearance,
    chatThemeId: activePersonalThemeId,
  };

  const sheetSyncedAppearance: ChatAppearanceConfig = sheetRoomKey
    ? appearanceByRoom[sheetRoomKey] || loadChatAppearance(currentUser.id, sheetRoomKey)
    : DEFAULT_CHAT_APPEARANCE;

  const sheetPersonalThemeId: string | null = sheetRoomKey
    ? sheetRoomKey in personalThemeByRoom
      ? personalThemeByRoom[sheetRoomKey]
      : loadPersonalChatTheme(currentUser.id, sheetRoomKey)
    : null;

  const sheetAppearance: ChatAppearanceConfig = {
    ...sheetSyncedAppearance,
    chatThemeId: sheetPersonalThemeId,
  };

  const activeChatTheme = useMemo(
    () => getChatThemeById(chatAppearance.chatThemeId),
    [chatAppearance.chatThemeId]
  );
  const activeChatWallpaper = useMemo(
    () => getChatWallpaperById(chatAppearance.wallpaperId),
    [chatAppearance.wallpaperId]
  );
  const hasCustomFeedWallpaper = Boolean(chatAppearance.customWallpaperUrl || activeChatWallpaper);
  const feedWallpaperStyle: React.CSSProperties = chatAppearance.customWallpaperUrl
    ? {
        backgroundImage: chatAppearance.wallpaperDim
          ? `linear-gradient(rgba(0, 0, 0, 0.42), rgba(0, 0, 0, 0.42)), url("${chatAppearance.customWallpaperUrl}")`
          : `url("${chatAppearance.customWallpaperUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    : activeChatWallpaper
      ? {
          backgroundColor: activeChatWallpaper.backgroundColor,
          backgroundImage: activeChatWallpaper.backgroundImage,
          backgroundSize: activeChatWallpaper.backgroundSize,
          backgroundRepeat: activeChatWallpaper.backgroundRepeat,
        }
      : {
          background:
            'radial-gradient(120% 45% at 50% 0%, color-mix(in srgb, var(--nz-accent) 7%, transparent) 0%, transparent 70%)',
        };

  const openAppearanceSheet = async (explicitTarget?: ChatAppearanceTargetOption | null) => {
    const resolvedTarget =
      explicitTarget || activeThreadAppearanceTarget || availableAppearanceTargets[0] || null;
    setAppearanceTargetOverride(explicitTarget || (activeThreadAppearanceTarget ? null : resolvedTarget));
    setAppearanceSheetOpen(true);

    if (resolvedTarget) {
      const rk = getChatAppearanceRoomKey(currentUser.id, resolvedTarget.type, resolvedTarget.id);
      try {
        const res = await api.getChatAppearance(resolvedTarget.type, resolvedTarget.id);
        const normalized = normalizeChatAppearance({
          ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
          chatThemeId: null,
        });
        const actualRk = res.roomKey || rk;
        setAppearanceByRoom((prev) => ({ ...prev, [actualRk]: normalized }));
        saveChatAppearance(currentUser.id, normalized, actualRk);
      } catch {
        // fallback to cached state
      }
    }
  };

  const handleChangeChatAppearance = async (
    next: ChatAppearanceConfig
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalizedNext = normalizeChatAppearance(next);
    const wallpaperChanged =
      normalizedNext.wallpaperId !== sheetAppearance.wallpaperId ||
      normalizedNext.customWallpaperUrl !== sheetAppearance.customWallpaperUrl ||
      normalizedNext.wallpaperDim !== sheetAppearance.wallpaperDim;
    const themeChanged = normalizedNext.chatThemeId !== sheetAppearance.chatThemeId;

    // Bubble theme is personal-only per room (saved locally, never synced to peers/groups)
    if (themeChanged && sheetRoomKey) {
      setPersonalThemeByRoom((prev) => ({ ...prev, [sheetRoomKey]: normalizedNext.chatThemeId }));
      savePersonalChatTheme(currentUser.id, normalizedNext.chatThemeId, sheetRoomKey);
    }

    if (!wallpaperChanged) {
      return { ok: true };
    }

    if (!effectiveAppearanceTarget || !sheetRoomKey) {
      return {
        ok: false,
        error: 'Buka salah satu chat atau grup dulu agar wallpaper bisa tersinkronisasi.',
      };
    }

    const wallpaperOnlyNext: ChatAppearanceConfig = {
      chatThemeId: null,
      wallpaperId: normalizedNext.wallpaperId,
      customWallpaperUrl: normalizedNext.customWallpaperUrl,
      wallpaperDim: normalizedNext.wallpaperDim,
    };
    const prevSnapshot = appearanceByRoom[sheetRoomKey];

    setAppearanceByRoom((prev) => ({ ...prev, [sheetRoomKey]: wallpaperOnlyNext }));
    saveChatAppearance(currentUser.id, wallpaperOnlyNext, sheetRoomKey);
    setSavingAppearance(true);

    try {
      const res = await api.updateChatAppearance({
        target_type: effectiveAppearanceTarget.type,
        target_id: effectiveAppearanceTarget.id,
        chatThemeId: null,
        wallpaperId: wallpaperOnlyNext.wallpaperId,
        customWallpaperUrl: wallpaperOnlyNext.customWallpaperUrl,
        wallpaperDim: wallpaperOnlyNext.wallpaperDim,
      });
      const synced = normalizeChatAppearance({
        ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
        chatThemeId: null,
      });
      const rk = res.roomKey || sheetRoomKey;
      setAppearanceByRoom((prev) => ({ ...prev, [rk]: synced }));
      saveChatAppearance(currentUser.id, synced, rk);
      return { ok: true };
    } catch (err: any) {
      if (prevSnapshot) {
        setAppearanceByRoom((prev) => ({ ...prev, [sheetRoomKey]: prevSnapshot }));
        saveChatAppearance(currentUser.id, prevSnapshot, sheetRoomKey);
      }
      return {
        ok: false,
        error: err?.message || 'Gagal menyinkronkan wallpaper chat',
      };
    } finally {
      setSavingAppearance(false);
    }
  };

  useEffect(() => {
    if (initialDmPeer) {
      openDm(initialDmPeer);
    }
    if (initialDraftText) {
      setText(initialDraftText);
    }
  }, [initialDmPeer?.id, initialDraftText]);

  const openDm = async (peer: Player) => {
    const expectedKey = `dm:${peer.id}`;
    activeThreadKeyRef.current = expectedKey;
    setActiveGroup(null);
    setActiveDmPeer(peer);
    setAppearanceTargetOverride(null);
    setReplyTarget(null);
    setSelectedMsgId(null);
    setThreadMenuOpen(false);
    setConfirmDeleteChatKey(null);
    setLoadingThread(true);
    try {
      const res = await api.getDmMessages(peer.id);
      if (activeThreadKeyRef.current !== expectedKey) return;
      setActiveDmPeer(res.peer);
      setMessages(res.messages);
      setThreadBlocked(res.blocked);
      const rk = res.roomKey || getChatAppearanceRoomKey(currentUser.id, 'dm', res.peer.id);
      const normalized = normalizeChatAppearance({
        ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
        chatThemeId: null,
      });
      setAppearanceByRoom((prev) => ({ ...prev, [rk]: normalized }));
      saveChatAppearance(currentUser.id, normalized, rk);
      if (res.streak) applyStreakUpdate('dm', res.peer.id, res.streak);
      loadConversations();
    } finally {
      if (activeThreadKeyRef.current === expectedKey) {
        setLoadingThread(false);
      }
    }
  };

  const openGroup = async (group: ChatGroup) => {
    const expectedKey = `group:${group.id}`;
    activeThreadKeyRef.current = expectedKey;
    setActiveDmPeer(null);
    setActiveGroup(group);
    setAppearanceTargetOverride(null);
    setThreadBlocked(false);
    setReplyTarget(null);
    setSelectedMsgId(null);
    setThreadMenuOpen(false);
    setConfirmDeleteChatKey(null);
    setLoadingThread(true);
    try {
      const res = await api.getGroupMessages(group.id);
      if (activeThreadKeyRef.current !== expectedKey) return;
      setActiveGroup(res.group);
      setMessages(res.messages);
      const rk = res.roomKey || getChatAppearanceRoomKey(currentUser.id, 'group', res.group.id);
      const normalized = normalizeChatAppearance({
        ...(res.appearance || DEFAULT_CHAT_APPEARANCE),
        chatThemeId: null,
      });
      setAppearanceByRoom((prev) => ({ ...prev, [rk]: normalized }));
      saveChatAppearance(currentUser.id, normalized, rk);
      const streakObj = res.streak || res.group.streak;
      if (streakObj) applyStreakUpdate('group', res.group.id, streakObj);
    } finally {
      if (activeThreadKeyRef.current === expectedKey) {
        setLoadingThread(false);
      }
    }
  };

  useEffect(() => {
    activeThreadKeyRef.current = activeDmPeer
      ? `dm:${activeDmPeer.id}`
      : activeGroup
        ? `group:${activeGroup.id}`
        : '';
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeDmPeer?.id, activeGroup?.id]);

  useEffect(() => {
    if (!wsEvents) return;
    const { event, payload } = wsEvents;

    if (event === 'message:new' && payload) {
      const incoming: Message = payload;
      const belongsToActiveDm =
        activeDmPeer &&
        !incoming.group_id &&
        ((incoming.sender_id === activeDmPeer.id && incoming.receiver_id === currentUser.id) ||
          (incoming.sender_id === currentUser.id && incoming.receiver_id === activeDmPeer.id));
      const belongsToActiveGroup = activeGroup && incoming.group_id === activeGroup.id;

      if (belongsToActiveDm || belongsToActiveGroup) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        if (incoming.sender_id && !incoming.group_id) {
          setTypingByPeer((prev) => ({ ...prev, [incoming.sender_id]: false }));
        } else if (incoming.group_id) {
          setTypingByGroup((prev) => ({ ...prev, [incoming.group_id!]: null }));
        }
        if (belongsToActiveDm && incoming.sender_id === activeDmPeer?.id) {
          api.markDmRead(activeDmPeer.id).catch(() => {});
        }
      }
      loadConversations();
    } else if (event === 'message:updated' && payload) {
      const updated: Message = payload;
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      loadConversations();
    } else if (event === 'message:deleted' && payload?.id) {
      const deletedId = String(payload.id);
      setMessages((prev) => prev.filter((m) => m.id !== deletedId));
      setReplyTarget((prev) => (prev?.id === deletedId ? null : prev));
      setSelectedMsgId((prev) => (prev === deletedId ? null : prev));
      loadConversations();
    } else if (event === 'chat:typing' && payload?.sender_id) {
      const senderId = String(payload.sender_id);
      const senderName = String(payload.sender_name || 'Seseorang');
      const isTyping = Boolean(payload.is_typing);
      if (payload.group_id) {
        const gid = String(payload.group_id);
        const timerKey = `group:${gid}`;
        if (typingTimersRef.current[timerKey]) clearTimeout(typingTimersRef.current[timerKey]);
        setTypingByGroup((prev) => ({ ...prev, [gid]: isTyping ? senderName : null }));
        if (isTyping) {
          typingTimersRef.current[timerKey] = setTimeout(() => {
            setTypingByGroup((prev) => ({ ...prev, [gid]: null }));
          }, 4200);
        }
      } else {
        const timerKey = `dm:${senderId}`;
        if (typingTimersRef.current[timerKey]) clearTimeout(typingTimersRef.current[timerKey]);
        setTypingByPeer((prev) => ({ ...prev, [senderId]: isTyping }));
        if (isTyping) {
          typingTimersRef.current[timerKey] = setTimeout(() => {
            setTypingByPeer((prev) => ({ ...prev, [senderId]: false }));
          }, 4200);
        }
      }
    } else if (event === 'presence:updated' && payload?.player_id) {
      const pr = payload as {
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
      setActiveDmPeer((prev) => (prev ? applyPresence(prev) : prev));
      setConversations((prev) =>
        prev.map((c) =>
          c.type === 'dm' && c.peer
            ? { ...c, peer: applyPresence(c.peer) }
            : c.type === 'group' && c.group
              ? { ...c, group: { ...c.group, members: (c.group.members || []).map(applyPresence) } }
              : c
        )
      );
    } else if (event === 'chat:read' && payload) {
      const { reader_id, message_ids, read_at } = payload;
      if (activeDmPeer && reader_id === activeDmPeer.id) {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_id === currentUser.id &&
            (!message_ids || message_ids.includes(m.id))
              ? { ...m, is_read: true, read_at }
              : m
          )
        );
      }
      loadConversations();
    } else if (event === 'chat:appearance' && payload?.roomKey) {
      const rk = String(payload.roomKey);
      const isValidDm =
        rk.startsWith('dm:') && rk.slice(3).split(':').includes(currentUser.id);
      const groupIdPart = rk.startsWith('group:') ? rk.slice(6) : '';
      const isValidGroup =
        Boolean(groupIdPart) &&
        (activeGroupRef.current?.id === groupIdPart ||
          conversationsRef.current.some((c) => c.type === 'group' && c.id === groupIdPart));
      if (isValidDm || isValidGroup) {
        const normalized = normalizeChatAppearance({
          ...(payload.appearance || DEFAULT_CHAT_APPEARANCE),
          chatThemeId: null,
        });
        setAppearanceByRoom((prev) => ({ ...prev, [rk]: normalized }));
        saveChatAppearance(currentUser.id, normalized, rk);
      }
    } else if (event === 'chat:streak_updated' && payload?.target_type && payload?.target_id && payload?.streak) {
      const tType: 'dm' | 'group' = payload.target_type === 'group' ? 'group' : 'dm';
      const tId = String(payload.target_id);
      applyStreakUpdate(tType, tId, payload.streak as ChatStreakInfo, {
        patBurst: Boolean(payload.pet_patted_by),
      });
    } else if (event === 'stickers:updated') {
      invalidateStickerCollectionsCache();
    }
  }, [wsEvents?.seq]);

  const handleUploadChatMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMicError(null);
    clearPendingAudio();

    const lowerName = file.name.toLowerCase();
    const isVideo =
      file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|3gp)$/i.test(lowerName);
    const detectedType: 'image' | 'video' = isVideo ? 'video' : 'image';

    if (!isVideo) {
      // Show instant local preview immediately so user can type text & press Send right away
      const localPreviewUrl = URL.createObjectURL(file);
      const uploadPromise = uploadMediaFile(file).then((res) => {
        setPendingMedia((curr) =>
          curr && curr.url === localPreviewUrl
            ? { url: res.url, type: 'image', uploadPromise: null, isObjectUrl: false }
            : curr
        );
        URL.revokeObjectURL(localPreviewUrl);
        return res.url;
      });
      uploadPromise.catch((err: any) => {
        setPendingMedia((curr) => (curr && curr.url === localPreviewUrl ? null : curr));
        URL.revokeObjectURL(localPreviewUrl);
        setMicError(err?.message || 'Gagal mengunggah foto. Coba foto lain.');
      });
      setPendingMedia({
        url: localPreviewUrl,
        type: 'image',
        uploadPromise,
        isObjectUrl: true,
      });
      return;
    }

    setUploading(true);
    try {
      const res = await uploadMediaFile(file);
      setPendingMedia({
        url: res.url,
        type: res.mediaType === 'video' ? 'video' : detectedType,
      });
    } catch (err: any) {
      setMicError(err?.message || 'Gagal mengunggah media. Pastikan ukuran file di bawah 50MB.');
    } finally {
      setUploading(false);
    }
  };

  const cleanupRecordingHandles = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const clearPendingAudio = () => {
    if (pendingAudioUrlRef.current) {
      URL.revokeObjectURL(pendingAudioUrlRef.current);
      pendingAudioUrlRef.current = null;
    }
    setPendingAudio(null);
  };

  useEffect(() => {
    return () => {
      if (stopTypingEmitTimerRef.current) clearTimeout(stopTypingEmitTimerRef.current);
      Object.values(typingTimersRef.current).forEach((t) => clearTimeout(t));
      Object.values(patBurstTimersRef.current).forEach((t) => clearTimeout(t));
      recordingCancelRef.current = true;
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore stop errors on unmount
      }
      cleanupRecordingHandles();
      if (pendingAudioUrlRef.current) {
        URL.revokeObjectURL(pendingAudioUrlRef.current);
        pendingAudioUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    recordingCancelRef.current = true;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    cleanupRecordingHandles();
    setIsRecording(false);
    setRecordSeconds(0);
    setMicError(null);
    clearPendingAudio();
  }, [activeDmPeer?.id, activeGroup?.id]);

  const sendAudioBlob = async (blob: Blob, mimeType: string) => {
    if (!activeDmPeer && !activeGroup) return;
    const targetReceiverId = activeDmPeer?.id || null;
    const targetGroupId = activeGroup?.id || null;
    const targetThreadKey = targetGroupId ? `group:${targetGroupId}` : `dm:${targetReceiverId}`;
    const draftText = text.trim() || null;
    const draftReply = replyTarget;
    const optimisticPreviewUrl = URL.createObjectURL(blob);
    const tempId = `temp-vn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg: Message = {
      id: tempId,
      sender_id: currentUser.id,
      receiver_id: targetReceiverId,
      group_id: targetGroupId,
      reply_to_id: draftReply?.id || null,
      reply_to: draftReply ? { ...draftReply } : null,
      text: draftText,
      media_url: optimisticPreviewUrl,
      media_type: 'audio',
      react_emoji: null,
      react_by: null,
      is_deleted_for_all: false,
      deleted_for_user_ids: null,
      is_read: false,
      read_at: null,
      delivered: false,
      created_at: new Date().toISOString(),
      sender: currentUser,
    };

    setMicError(null);
    setText('');
    clearPendingAudio();
    setReplyTarget(null);
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const baseMime = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
      const extMap: Record<string, string> = {
        'audio/mp4': 'm4a',
        'audio/x-m4a': 'm4a',
        'audio/ogg': 'ogg',
        'audio/opus': 'ogg',
        'audio/mpeg': 'mp3',
        'audio/mp3': 'mp3',
        'audio/wav': 'wav',
        'audio/aac': 'aac',
        'audio/flac': 'flac',
        'audio/webm': 'webm',
      };
      const ext = extMap[baseMime] || 'webm';
      const audioFile = new File([blob], `voice-note-${Date.now()}.${ext}`, {
        type: baseMime || 'audio/webm',
      });

      let audioUrl = '';
      try {
        const upRes = await uploadMediaFile(audioFile);
        audioUrl = upRes.url;
      } catch (uploadErr: any) {
        if (blob.size <= 950_000) {
          audioUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Gagal memproses pesan suara'));
            reader.readAsDataURL(blob);
          });
        } else {
          throw uploadErr;
        }
      }

      const res = await api.sendMessage({
        receiver_id: targetReceiverId,
        group_id: targetGroupId,
        reply_to_id: draftReply?.id || null,
        text: draftText,
        media_url: audioUrl,
        media_type: 'audio',
      });
      if (activeThreadKeyRef.current === targetThreadKey) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          if (withoutTemp.some((m) => m.id === res.message.id)) return withoutTemp;
          return [...withoutTemp, res.message];
        });
      }
      if (res.streak) {
        applyStreakUpdate(targetGroupId ? 'group' : 'dm', targetGroupId || targetReceiverId!, res.streak);
      }
      loadConversations();
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setMicError(err?.message || 'Gagal mengirim pesan suara');
    } finally {
      URL.revokeObjectURL(optimisticPreviewUrl);
    }
  };

  const startRecording = async () => {
    if (isRecording || sending || uploading) return;
    setMicError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Perangkat atau browser ini belum mendukung perekam suara.');
      return;
    }
    try {
      clearPendingAudio();
      setPendingMedia(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMimes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const chosenMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredMimes.find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recordingCancelRef.current = false;
      recordingAutoSendRef.current = false;
      recordStartMsRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000));
        const chunks = [...audioChunksRef.current];
        audioChunksRef.current = [];
        cleanupRecordingHandles();
        setIsRecording(false);
        setRecordSeconds(0);

        if (recordingCancelRef.current || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: mime });
        if (blob.size === 0) return;

        if (recordingAutoSendRef.current) {
          await sendAudioBlob(blob, mime);
        } else {
          const previewUrl = URL.createObjectURL(blob);
          pendingAudioUrlRef.current = previewUrl;
          setPendingAudio({
            blob,
            url: previewUrl,
            mimeType: mime,
            durationSec,
          });
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordSeconds(elapsed);
        if (elapsed >= 120) {
          stopRecording(false);
        }
      }, 250);
    } catch (err: any) {
      cleanupRecordingHandles();
      setIsRecording(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setMicError('Izin mikrofon ditolak. Aktifkan izin mikrofon untuk kirim pesan suara.');
      } else {
        setMicError('Mikrofon tidak tersedia di perangkat ini.');
      }
    }
  };

  const stopRecording = (autoSend: boolean) => {
    recordingCancelRef.current = false;
    recordingAutoSendRef.current = autoSend;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupRecordingHandles();
        setIsRecording(false);
      }
    } catch {
      cleanupRecordingHandles();
      setIsRecording(false);
    }
  };

  const cancelRecording = () => {
    recordingCancelRef.current = true;
    recordingAutoSendRef.current = false;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupRecordingHandles();
        setIsRecording(false);
        setRecordSeconds(0);
      }
    } catch {
      cleanupRecordingHandles();
      setIsRecording(false);
      setRecordSeconds(0);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (!activeDmPeer && !activeGroup) return;

    if (pendingAudio) {
      await sendAudioBlob(pendingAudio.blob, pendingAudio.mimeType);
      return;
    }

    const draftText = text.trim();
    const draftMedia = pendingMedia;
    if (!draftText && !draftMedia) return;

    const targetReceiverId = activeDmPeer?.id || null;
    const targetGroupId = activeGroup?.id || null;
    const targetThreadKey = targetGroupId ? `group:${targetGroupId}` : `dm:${targetReceiverId}`;
    const draftReply = replyTarget;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg: Message = {
      id: tempId,
      sender_id: currentUser.id,
      receiver_id: targetReceiverId,
      group_id: targetGroupId,
      reply_to_id: draftReply?.id || null,
      reply_to: draftReply ? { ...draftReply } : null,
      text: draftText || null,
      media_url: draftMedia?.url || null,
      media_type: draftMedia?.type || 'text',
      react_emoji: null,
      react_by: null,
      is_deleted_for_all: false,
      deleted_for_user_ids: null,
      is_read: false,
      read_at: null,
      delivered: false,
      created_at: new Date().toISOString(),
      sender: currentUser,
    };

    // Instant UI update: clear composer and render message bubble right away
    setMicError(null);
    setText('');
    setComposerEmojiOpen(false);
    if (stopTypingEmitTimerRef.current) clearTimeout(stopTypingEmitTimerRef.current);
    lastTypingSentAtRef.current = 0;
    emitTypingSignal(false);
    setPendingMedia(null);
    setReplyTarget(null);
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      let resolvedMediaUrl: string | null = draftMedia?.url || null;
      if (draftMedia?.uploadPromise) {
        resolvedMediaUrl = await draftMedia.uploadPromise;
      }

      const res = await api.sendMessage({
        receiver_id: targetReceiverId,
        group_id: targetGroupId,
        reply_to_id: draftReply?.id || null,
        text: draftText || null,
        media_url: resolvedMediaUrl,
        media_type: draftMedia?.type || 'text',
      });

      if (activeThreadKeyRef.current === targetThreadKey) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          if (withoutTemp.some((m) => m.id === res.message.id)) return withoutTemp;
          return [...withoutTemp, res.message];
        });
      }
      if (res.streak) {
        applyStreakUpdate(targetGroupId ? 'group' : 'dm', targetGroupId || targetReceiverId!, res.streak);
      }
      loadConversations();
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setMicError(err?.message || 'Gagal mengirim pesan. Coba lagi.');
      if (draftText) {
        setText((prev) => prev || draftText);
      }
    }
  };

  const handleSendSticker = async (sticker: StickerItem) => {
    const targetReceiverId = activeDmPeer?.id || null;
    const targetGroupId = activeGroup?.id || null;
    if (!targetReceiverId && !targetGroupId) return;

    const targetThreadKey = targetGroupId ? `group:${targetGroupId}` : `dm:${targetReceiverId}`;
    const draftReply = replyTarget;
    const tempId = `temp-stk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg: Message = {
      id: tempId,
      sender_id: currentUser.id,
      receiver_id: targetReceiverId,
      group_id: targetGroupId,
      reply_to_id: draftReply?.id || null,
      reply_to: draftReply ? { ...draftReply } : null,
      text: null,
      media_url: sticker.image_url,
      media_type: 'sticker',
      react_emoji: null,
      react_by: null,
      is_deleted_for_all: false,
      deleted_for_user_ids: null,
      is_read: false,
      read_at: null,
      delivered: false,
      created_at: new Date().toISOString(),
      sender: currentUser,
    };

    setMicError(null);
    setComposerStickerOpen(false);
    setComposerEmojiOpen(false);
    setReplyTarget(null);
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await api.sendMessage({
        receiver_id: targetReceiverId,
        group_id: targetGroupId,
        reply_to_id: draftReply?.id || null,
        text: null,
        media_url: sticker.image_url,
        media_type: 'sticker',
      });
      if (activeThreadKeyRef.current === targetThreadKey) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          if (withoutTemp.some((m) => m.id === res.message.id)) return withoutTemp;
          return [...withoutTemp, res.message];
        });
      }
      if (res.streak) {
        applyStreakUpdate(targetGroupId ? 'group' : 'dm', targetGroupId || targetReceiverId!, res.streak);
      }
      loadConversations();
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setMicError(err?.message || 'Gagal mengirim stiker.');
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    const res = await api.reactMessage(messageId, emoji);
    setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
    setReactEmojiPickerMsgId(null);
    setSelectedMsgId(null);
  };

  const handleDeleteMessage = async (messageId: string, scope: 'me' | 'all') => {
    await api.deleteMessage(messageId, scope);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    setReplyTarget((prev) => (prev?.id === messageId ? null : prev));
    setSelectedMsgId(null);
    loadConversations();
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    const res = await api.createGroup({
      name: groupName.trim(),
      member_ids: selectedGroupMemberIds,
    });
    setNewGroupOpen(false);
    setGroupName('');
    setSelectedGroupMemberIds([]);
    await loadConversations();
    openGroup(res.group);
  };

  const handleAddMember = async (playerId: string) => {
    if (!activeGroup) return;
    await api.addGroupMember(activeGroup.id, playerId);
    const refreshed = await api.getGroupMessages(activeGroup.id);
    setActiveGroup(refreshed.group);
    setAddMemberOpen(false);
  };

  const handleTogglePin = async (targetType: 'dm' | 'group', targetId: string) => {
    const pinKey = `${targetType}:${targetId}`;
    if (togglingPinKey === pinKey) return;
    setTogglingPinKey(pinKey);
    try {
      const res = await api.pinConversation(targetType, targetId);
      setConversations((prev) => {
        const exists = prev.some((c) => c.type === targetType && c.id === targetId);
        if (!exists) return prev;
        return sortConversations(
          prev.map((c) =>
            c.type === targetType && c.id === targetId
              ? { ...c, is_pinned: res.is_pinned, pinned_at: res.pinned_at }
              : c
          )
        );
      });
    } finally {
      setTogglingPinKey(null);
    }
  };

  const handleDeleteConversation = async (targetType: 'dm' | 'group', targetId: string) => {
    const key = `${targetType}:${targetId}`;
    if (deletingChatKey === key) return;
    setDeletingChatKey(key);
    try {
      await api.deleteConversation(targetType, targetId);
      setConversations((prev) => prev.filter((c) => !(c.type === targetType && c.id === targetId)));
      setOpenInboxMenuKey(null);
      setConfirmDeleteChatKey(null);
      setThreadMenuOpen(false);
      if (
        (targetType === 'dm' && activeDmPeer?.id === targetId) ||
        (targetType === 'group' && activeGroup?.id === targetId)
      ) {
        setActiveDmPeer(null);
        setActiveGroup(null);
        setMessages([]);
      }
    } finally {
      setDeletingChatKey(null);
    }
  };

  const handleLeaveGroup = async (groupId: string) => {
    const key = `group:${groupId}`;
    if (deletingChatKey === key) return;
    setDeletingChatKey(key);
    try {
      await api.leaveGroup(groupId);
      setConversations((prev) => prev.filter((c) => !(c.type === 'group' && c.id === groupId)));
      setOpenInboxMenuKey(null);
      setConfirmDeleteChatKey(null);
      setThreadMenuOpen(false);
      if (activeGroup?.id === groupId) {
        setActiveGroup(null);
        setMessages([]);
      }
    } finally {
      setDeletingChatKey(null);
    }
  };

  const handleToggleBlockPeer = async (peer: Player) => {
    if (peer.is_blocked_by_me) {
      await api.unblock(peer.id);
    } else {
      await api.block(peer.id);
    }
    setOpenInboxMenuKey(null);
    setThreadMenuOpen(false);
    await loadConversations();
    if (activeDmPeer?.id === peer.id) {
      await openDm({ ...peer, is_blocked_by_me: !peer.is_blocked_by_me });
    }
  };

  const handlePatStreak = async () => {
    if (!streakSheetTarget || pattingStreak) return;
    setPattingStreak(true);
    try {
      const res = await api.patChatStreak({
        target_type: streakSheetTarget.type,
        target_id: streakSheetTarget.id,
      });
      if (res.streak) {
        applyStreakUpdate(streakSheetTarget.type, streakSheetTarget.id, res.streak, { patBurst: true });
      }
    } catch {
      // ignore transient error
    } finally {
      setPattingStreak(false);
    }
  };

  const handleRestoreStreak = async () => {
    if (!streakSheetTarget || restoringStreak) return;
    setRestoringStreak(true);
    setRestoreStreakError(null);
    try {
      const res = await api.restoreChatStreak({
        target_type: streakSheetTarget.type,
        target_id: streakSheetTarget.id,
      });
      if (res.streak) {
        applyStreakUpdate(streakSheetTarget.type, streakSheetTarget.id, res.streak);
      }
      void loadConversations();
    } catch (err: any) {
      setRestoreStreakError(err?.message || 'Gagal memulihkan api streak.');
    } finally {
      setRestoringStreak(false);
    }
  };

  const streakSheetRoomKey = streakSheetTarget
    ? `${streakSheetTarget.type}:${streakSheetTarget.id}`
    : null;
  const activeSheetStreak: ChatStreakInfo | null = streakSheetTarget
    ? streakByRoom[streakSheetRoomKey!] ||
      conversations.find(
        (c) => c.type === streakSheetTarget.type && c.id === streakSheetTarget.id
      )?.streak ||
      (streakSheetTarget.type === 'group' && activeGroup?.id === streakSheetTarget.id
        ? activeGroup.streak || null
        : null)
    : null;

  const filteredConversations = useMemo(() => {
    if (filterTab === 'all') return conversations;
    return conversations.filter((c) => c.type === filterTab);
  }, [conversations, filterTab]);

  const otherPlayers = useMemo(
    () => allPlayers.filter((p) => p.id !== currentUser.id && !p.is_blocked_by_me && !p.has_blocked_me),
    [allPlayers, currentUser.id]
  );

  // THREAD VIEW
  if (activeDmPeer || activeGroup) {
    const activeTargetType: 'dm' | 'group' = activeDmPeer ? 'dm' : 'group';
    const activeTargetId = activeDmPeer ? activeDmPeer.id : activeGroup?.id || '';
    const isActivePinned = conversations.some(
      (c) => c.type === activeTargetType && c.id === activeTargetId && c.is_pinned
    );
    const activePinKey = `${activeTargetType}:${activeTargetId}`;
    const activeThreadStreak: ChatStreakInfo | null =
      streakByRoom[activePinKey] ||
      (activeGroup?.streak ??
        conversations.find((c) => c.type === activeTargetType && c.id === activeTargetId)?.streak) ||
      null;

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
          {/* Thread Header */}
          <div
            className="h-14 px-2.5 border-b flex items-center justify-between gap-2 shrink-0 nz-glass-bar"
            style={{ borderColor: 'var(--nz-border)' }}
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  emitTypingSignal(false);
                  setActiveDmPeer(null);
                  setActiveGroup(null);
                  setComposerEmojiOpen(false);
                  setComposerStickerOpen(false);
                  setReactEmojiPickerMsgId(null);
                  loadConversations();
                }}
                className="w-9.5 h-9.5 rounded-[13px] nz-btn-3d-soft flex items-center justify-center shrink-0"
                style={{ color: 'var(--nz-text)' }}
                aria-label="Kembali ke daftar chat"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={2.1} />
              </button>

              {activeDmPeer ? (
                activeDmPeer.has_blocked_me ? (
                  <div className="flex items-center gap-2.5 min-w-0 text-left">
                    <Avatar player={activeDmPeer} size={32} blankSilhouette />
                    <div className="min-w-0">
                      <span
                        className="font-display text-[14px] font-bold truncate block"
                        style={{ color: 'var(--nz-text)' }}
                      >
                        Pengguna tidak ditemukan
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      emitTypingSignal(false);
                      onClose();
                      onOpenProfile(activeDmPeer.username);
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <div className="relative shrink-0">
                      <Avatar player={activeDmPeer} size={32} />
                      {activeDmPeer.is_online &&
                        (!activeDmPeer.online_status_hidden || currentUser.is_owner) && (
                          <span
                            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#30D158] ring-2"
                            style={{ ['--tw-ring-color' as string]: 'var(--nz-header-bg)' }}
                          />
                        )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-display text-[14px] font-bold truncate"
                          style={{ color: 'var(--nz-text)' }}
                        >
                          <AppleEmojiText text={activeDmPeer.name} size={15} />
                        </span>
                        {activeDmPeer.is_owner && <OwnerBadge compact />}
                      </div>
                      {typingByPeer[activeDmPeer.id] ? (
                        <div
                          className="text-[11px] font-medium truncate flex items-center gap-1"
                          style={{ color: 'var(--nz-accent-text)' }}
                        >
                          <span>sedang mengetik...</span>
                        </div>
                      ) : activeDmPeer.online_status_hidden && !currentUser.is_owner ? (
                        <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          @{activeDmPeer.username}
                        </div>
                      ) : activeDmPeer.is_online ? (
                        <div className="text-[11px] font-semibold truncate text-[#30D158]">
                          online
                        </div>
                      ) : (
                        <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          {formatLastSeenWib(activeDmPeer.last_seen_at || activeDmPeer.created_at)}
                        </div>
                      )}
                    </div>
                  </button>
                )
              ) : activeGroup ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
                    style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                  >
                    <Users className="w-4 h-4" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.5} />
                  </div>
                  <div className="flex flex-col justify-center min-w-0 leading-tight">
                    <GroupStreakAboveName
                      streak={activeThreadStreak}
                      onClick={() => {
                        setRestoreStreakError(null);
                        setStreakSheetTarget({
                          type: 'group',
                          id: activeGroup.id,
                          title: activeGroup.name || 'Grup',
                        });
                      }}
                    />
                    <div
                      className="font-display text-[14px] font-bold truncate"
                      style={{ color: 'var(--nz-text)' }}
                    >
                      <AppleEmojiText text={activeGroup.name} size={15} />
                    </div>
                    {typingByGroup[activeGroup.id] ? (
                      <div
                        className="text-[11px] font-medium truncate"
                        style={{ color: 'var(--nz-accent-text)' }}
                      >
                        <AppleEmojiText text={`${typingByGroup[activeGroup.id]} sedang mengetik...`} size={11} />
                      </div>
                    ) : (
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                        {activeGroup.members?.length || 0} anggota
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-1 shrink-0 relative">
              {activeDmPeer &&
                !activeDmPeer.has_blocked_me &&
                activeThreadStreak &&
                (activeThreadStreak.is_active || activeThreadStreak.can_restore) && (
                  <DmHeaderMochiButton
                    streak={activeThreadStreak}
                    patBurst={Boolean(patBurstByRoom[activePinKey])}
                    onClick={() => {
                      setRestoreStreakError(null);
                      setStreakSheetTarget({
                        type: 'dm',
                        id: activeDmPeer.id,
                        title: activeDmPeer.name || `@${activeDmPeer.username}`,
                        peerUsername: activeDmPeer.username,
                      });
                    }}
                  />
                )}

              {activeGroup && (
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(true)}
                  className="w-9.5 h-9.5 rounded-[13px] nz-btn-3d-soft flex items-center justify-center"
                  style={{ color: 'var(--nz-text-muted)' }}
                  aria-label="Tambah anggota grup"
                >
                  <UserPlus className="w-[17px] h-[17px]" strokeWidth={1.9} />
                </button>
              )}

              {activeTargetId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setThreadMenuOpen(false);
                      void openAppearanceSheet();
                    }}
                    className="w-9.5 h-9.5 rounded-[13px] nz-btn-3d-soft flex items-center justify-center"
                    style={{ color: activeChatTheme ? activeChatTheme.accentText : 'var(--nz-text-muted)' }}
                    aria-label="Tema dan wallpaper chat"
                    title="Tema & Wallpaper Chat"
                  >
                    <Palette className="w-[17px] h-[17px]" strokeWidth={1.9} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteChatKey(null);
                      setThreadMenuOpen((v) => !v);
                    }}
                    className="w-9.5 h-9.5 rounded-[13px] nz-btn-3d-soft flex items-center justify-center"
                    style={{ color: 'var(--nz-text-muted)' }}
                    aria-label="Opsi obrolan"
                  >
                    <MoreVertical className="w-[17px] h-[17px]" strokeWidth={1.9} />
                  </button>

                  {threadMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => {
                          setThreadMenuOpen(false);
                          setConfirmDeleteChatKey(null);
                        }}
                      />
                      <div
                        className="absolute right-1 top-10 z-30 w-52 border rounded-[12px] overflow-hidden py-1 shadow-lg"
                        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setThreadMenuOpen(false);
                            void openAppearanceSheet();
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80"
                          style={{ color: activeChatTheme ? activeChatTheme.accentText : 'var(--nz-text)' }}
                        >
                          <Palette className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                          <span>Tema & Wallpaper Chat</span>
                        </button>

                        <button
                          type="button"
                          disabled={togglingPinKey === activePinKey}
                          onClick={async () => {
                            await handleTogglePin(activeTargetType, activeTargetId);
                            setThreadMenuOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                          style={{ color: isActivePinned ? 'var(--nz-accent-text)' : 'var(--nz-text)' }}
                        >
                          <Pin
                            className={`w-4 h-4 shrink-0 ${isActivePinned ? 'fill-current' : ''}`}
                            strokeWidth={1.6}
                          />
                          <span>{isActivePinned ? 'Lepas Sematan' : 'Sematkan Obrolan'}</span>
                        </button>

                        {activeDmPeer && !activeDmPeer.has_blocked_me && (
                          <button
                            type="button"
                            onClick={() => handleToggleBlockPeer(activeDmPeer)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80"
                            style={{ color: activeDmPeer.is_blocked_by_me ? 'var(--nz-text)' : '#FF453A' }}
                          >
                            <Ban className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>{activeDmPeer.is_blocked_by_me ? 'Buka Blokir' : 'Blokir Pengguna'}</span>
                          </button>
                        )}

                        {confirmDeleteChatKey === activePinKey ? (
                          <button
                            type="button"
                            disabled={deletingChatKey === activePinKey}
                            onClick={() => handleDeleteConversation(activeTargetType, activeTargetId)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] font-semibold flex items-center gap-2.5 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Konfirmasi Hapus Chat</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteChatKey(activePinKey)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Hapus Chat</span>
                          </button>
                        )}

                        {activeGroup && (
                          <button
                            type="button"
                            disabled={deletingChatKey === activePinKey}
                            onClick={() => handleLeaveGroup(activeGroup.id)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5 disabled:opacity-50"
                          >
                            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Keluar Grup</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Broken Streak 1-Tap Restore Nudge */}
          {activeThreadStreak?.can_restore && !threadBlocked && (
            <button
              type="button"
              onClick={() => {
                setRestoreStreakError(null);
                setStreakSheetTarget({
                  type: activeTargetType,
                  id: activeTargetId,
                  title: activeDmPeer
                    ? activeDmPeer.name || `@${activeDmPeer.username}`
                    : activeGroup?.name || 'Grup',
                  peerUsername: activeDmPeer?.username,
                });
              }}
              className="px-3.5 py-2 border-b flex items-center justify-between gap-2 text-left shrink-0 nz-press"
              style={{
                borderColor: 'var(--nz-border)',
                background: 'color-mix(in srgb, #FF6B2C 12%, var(--nz-card))',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                {activeTargetType === 'dm' ? (
                  <MochiStreakPetSvg streak={activeThreadStreak} size={24} />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-[#FF7A2F] shrink-0" />
                )}
                <span className="text-[12px] font-medium truncate" style={{ color: 'var(--nz-text)' }}>
                  Api streak {activeThreadStreak.broken_streak} padam · Pulihkan gratis
                </span>
              </div>
              <span className="text-[11px] font-bold tabular-nums shrink-0 text-[#FF7A2F]">
                Sisa {activeThreadStreak.monthly_restore_remaining}/5
              </span>
            </button>
          )}

          {/* Messages Feed + TikTok-style Right-Edge Streak Pet Dock */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3.5 flex flex-col gap-2.5"
              style={feedWallpaperStyle}
            >
            {loadingThread ? (
              <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                Memuat pesan...
              </div>
            ) : threadBlocked ? (
              <div className="py-16 text-center px-6 flex flex-col items-center gap-3">
                <p className="text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Kamu tidak bisa mengirim atau menerima pesan dengan pengguna ini karena status blokir.
                </p>
                {activeDmPeer?.is_blocked_by_me && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.unblock(activeDmPeer.id);
                      openDm(activeDmPeer);
                    }}
                    className="h-8 px-4 rounded-full border text-[12px] font-medium"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    Buka Blokir
                  </button>
                )}
              </div>
            ) : messages.length === 0 ? (
              <div className="py-16 flex justify-center">
                <span
                  className={`text-[13px] px-4 py-2 rounded-full ${
                    hasCustomFeedWallpaper ? 'bg-black/50 text-white backdrop-blur-xs' : ''
                  }`}
                  style={hasCustomFeedWallpaper ? undefined : { color: 'var(--nz-text-muted)' }}
                >
                  Belum ada pesan. Mulai obrolan sekarang.
                </span>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender_id === currentUser.id;
                const mediaUrl = sanitizeMediaUrl(msg.media_url);
                const isSelected = selectedMsgId === msg.id;

                const rawReactions =
                  Array.isArray(msg.reactions) && msg.reactions.length > 0
                    ? msg.reactions
                    : msg.react_emoji && msg.react_by
                      ? [{ emoji: msg.react_emoji, player_id: msg.react_by }]
                      : [];

                const groupedMap = new Map<
                  string,
                  { emoji: string; count: number; mine: boolean; names: string[] }
                >();
                for (const r of rawReactions) {
                  if (!r?.emoji) continue;
                  const existing = groupedMap.get(r.emoji) || {
                    emoji: r.emoji,
                    count: 0,
                    mine: false,
                    names: [],
                  };
                  existing.count += 1;
                  if (r.player_id === currentUser.id) existing.mine = true;
                  if (r.player?.name) existing.names.push(r.player.name);
                  groupedMap.set(r.emoji, existing);
                }
                const groupedReactions = Array.from(groupedMap.values());

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <SwipeToReplyRow
                      onReply={() => triggerReply(msg)}
                      direction={isMine ? 'left' : 'right'}
                      accentColor={activeChatTheme?.accentText || 'var(--nz-accent-text)'}
                      className="w-full"
                    >
                      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        {!isMine && activeGroup && (
                      <div className="flex items-center gap-1.5 ml-2 mb-0.5">
                        <span
                          className="text-[11px] font-semibold"
                          style={{ color: activeChatTheme?.accentText || 'var(--nz-accent-text)' }}
                        >
                          <AppleEmojiText text={msg.sender?.name || 'Anggota'} size={12} />
                        </span>
                        {msg.sender?.is_owner && <OwnerBadge compact />}
                        <span className="text-[10.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                          @{msg.sender?.username || 'anggota'}
                        </span>
                      </div>
                    )}

                    <div className="relative max-w-[82%] flex flex-col">
                      {mediaUrl && msg.media_type === 'sticker' ? (
                        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                          {msg.reply_to && (
                            <div
                              className="mb-1.5 px-2.5 py-1.5 rounded-[14px] border text-[11.5px] max-w-[220px]"
                              style={{
                                background: isMine
                                  ? activeChatTheme?.mineBg || 'var(--nz-bubble-mine-bg)'
                                  : activeChatTheme?.otherBg || 'var(--nz-bubble-other-bg)',
                                color: isMine
                                  ? activeChatTheme?.mineText || 'var(--nz-bubble-mine-text)'
                                  : activeChatTheme?.otherText || 'var(--nz-bubble-other-text)',
                                borderColor: 'var(--nz-border)',
                              }}
                            >
                              <div className="font-semibold text-[11px] opacity-90">
                                Membalas @{msg.reply_to.sender?.username || 'user'}
                              </div>
                              <div className="truncate select-none opacity-85">
                                <AppleEmojiText
                                  text={
                                    maskDanaKagetUrlsInPreview(msg.reply_to.text) ||
                                    (msg.reply_to.media_type === 'sticker'
                                      ? 'Stiker'
                                      : msg.reply_to.media_type === 'audio'
                                        ? 'Pesan suara'
                                        : 'Media')
                                  }
                                  size={12}
                                />
                              </div>
                            </div>
                          )}
                          <div className="relative inline-flex flex-col items-end">
                            <img
                              src={mediaUrl}
                              alt="Stiker chat"
                              referrerPolicy="no-referrer"
                              onClick={() => setPreviewStickerMsg(msg)}
                              className="w-[144px] h-[144px] object-contain cursor-pointer transition-transform active:scale-95 drop-shadow-[0_6px_12px_rgba(0,0,0,0.32)]"
                            />
                            <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] tabular-nums bg-black/45 text-white backdrop-blur-xs">
                              <span>{formatClockTime(msg.created_at)}</span>
                              {isMine && (
                                msg.is_read ? (
                                  <CheckCheck className="w-3 h-3 text-[#38BDF8]" strokeWidth={2} />
                                ) : msg.delivered ? (
                                  <CheckCheck className="w-3 h-3 opacity-85" strokeWidth={2} />
                                ) : (
                                  <Check className="w-3 h-3 opacity-85" strokeWidth={2} />
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            const next = isSelected ? null : msg.id;
                            setSelectedMsgId(next);
                            setReactEmojiPickerMsgId(next);
                          }}
                          className={`px-3.5 py-2.5 cursor-pointer transition-all nz-bubble-3d ${
                            isMine
                              ? 'rounded-[22px] rounded-br-[7px]'
                              : 'rounded-[22px] rounded-bl-[7px]'
                          }`}
                          style={
                            isMine
                              ? {
                                  background: activeChatTheme
                                    ? activeChatTheme.mineBg
                                    : 'linear-gradient(135deg, var(--nz-bubble-mine-bg) 0%, color-mix(in srgb, var(--nz-bubble-mine-bg) 88%, #000) 100%)',
                                  color: activeChatTheme ? activeChatTheme.mineText : 'var(--nz-bubble-mine-text)',
                                  borderColor: activeChatTheme ? activeChatTheme.mineBorder : 'transparent',
                                }
                              : {
                                  background: activeChatTheme ? activeChatTheme.otherBg : 'var(--nz-bubble-other-bg)',
                                  color: activeChatTheme ? activeChatTheme.otherText : 'var(--nz-bubble-other-text)',
                                  borderColor: activeChatTheme
                                    ? activeChatTheme.otherBorder
                                    : 'color-mix(in srgb, var(--nz-border) 85%, transparent)',
                                }
                          }
                        >
                          {/* Quoted Reply Snippet */}
                          {msg.reply_to && (
                            <div
                              className="mb-1.5 px-2.5 py-1.5 rounded-[12px] text-[11.5px]"
                              style={{
                                background: isMine
                                  ? activeChatTheme?.quoteMineBg || 'rgba(0, 0, 0, 0.14)'
                                  : activeChatTheme?.quoteOtherBg || 'rgba(255, 255, 255, 0.06)',
                              }}
                            >
                              <div className="font-semibold text-[11px] opacity-90">
                                Membalas @{msg.reply_to.sender?.username || 'user'}
                              </div>
                              <div className="truncate select-none opacity-85">
                                <AppleEmojiText
                                  text={
                                    maskDanaKagetUrlsInPreview(msg.reply_to.text) ||
                                    (msg.reply_to.media_type === 'sticker'
                                      ? 'Stiker'
                                      : msg.reply_to.media_type === 'audio'
                                        ? 'Pesan suara'
                                        : 'Media')
                                  }
                                  size={12}
                                />
                              </div>
                            </div>
                          )}

                          {mediaUrl && msg.media_type === 'audio' ? (
                            <div className="mb-1">
                              <VoiceNotePlayer src={mediaUrl} isMine={isMine} />
                            </div>
                          ) : mediaUrl ? (
                            <div className="mb-1.5 rounded-[10px] overflow-hidden bg-black">
                              {msg.media_type === 'video' ? (
                                <video
                                  src={mediaUrl}
                                  controls
                                  className="w-full max-h-64 object-contain bg-black"
                                />
                              ) : (
                                <img
                                  src={mediaUrl}
                                  alt="Media chat"
                                  referrerPolicy="no-referrer"
                                  className="w-full max-h-64 object-contain bg-black"
                                />
                              )}
                            </div>
                          ) : null}

                          {msg.text && (
                            <RichCaption
                              text={msg.text}
                              parseMentions={false}
                              textStyle={{ color: 'inherit' }}
                              linkStyle={{
                                color: isMine
                                  ? activeChatTheme?.mineText || '#FFFFFF'
                                  : activeChatTheme?.accentText || 'var(--nz-accent-text)',
                              }}
                              className="text-[13.5px] leading-[1.45]"
                            />
                          )}

                          {/* Timestamp + Read Checkmarks */}
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums opacity-70">
                            <span>{formatClockTime(msg.created_at)}</span>
                            {isMine && (
                              msg.is_read ? (
                                <CheckCheck className="w-3 h-3 text-[#38BDF8]" strokeWidth={2} />
                              ) : msg.delivered ? (
                                <CheckCheck className="w-3 h-3 opacity-75" strokeWidth={2} />
                              ) : (
                                <Check className="w-3 h-3 opacity-75" strokeWidth={2} />
                              )
                            )}
                          </div>
                        </div>
                      )}

                      {/* All Message Reactions Row (multi-user grouped iPhone emojis) */}
                      {groupedReactions.length > 0 && (
                        <div
                          className={`mt-1 flex items-center gap-1 flex-wrap ${
                            isMine ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {groupedReactions.map((g) => (
                            <button
                              key={g.emoji}
                              type="button"
                              onClick={() => handleReact(msg.id, g.emoji)}
                              title={g.names.length > 0 ? g.names.join(', ') : g.emoji}
                              className="px-2 py-0.5 rounded-full border text-[11px] leading-none inline-flex items-center gap-1 hover:opacity-85 active:scale-95 transition-transform"
                              style={{
                                background: g.mine ? 'var(--nz-elevated)' : 'var(--nz-modal-bg)',
                                borderColor: g.mine ? 'var(--nz-accent)' : 'var(--nz-border)',
                                color: 'var(--nz-text)',
                              }}
                            >
                              <AppleEmoji emoji={g.emoji} size={14} />
                              {g.count > 1 && <span className="font-semibold tabular-nums">{g.count}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                      </div>
                    </SwipeToReplyRow>

                    {/* Message Context Action Bar */}
                    {isSelected && (
                      <div className="mt-2 flex flex-col gap-1.5 z-10 max-w-[92%]">
                        <div
                          className="p-1.5 rounded-[12px] border flex items-center gap-1 flex-wrap shadow-md"
                          style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setReactEmojiPickerMsgId((curr) => (curr === msg.id ? null : msg.id))
                            }
                            className="px-2.5 h-7 rounded-[8px] text-[11.5px] flex items-center gap-1 font-medium"
                            style={{
                              color:
                                reactEmojiPickerMsgId === msg.id
                                  ? 'var(--nz-accent-text)'
                                  : 'var(--nz-text)',
                              background:
                                reactEmojiPickerMsgId === msg.id
                                  ? 'var(--nz-elevated)'
                                  : 'transparent',
                            }}
                          >
                            <Smile className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Reaksi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerReply(msg)}
                            className="px-2.5 h-7 rounded-[8px] text-[11.5px] flex items-center gap-1"
                            style={{ color: 'var(--nz-text)' }}
                          >
                            <Reply className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Balas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id, 'me')}
                            className="px-2.5 h-7 rounded-[8px] text-[11.5px] text-[#FF453A] flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>Hapus utk Saya</span>
                          </button>
                          {(isMine || currentUser.is_owner) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id, 'all')}
                              className="px-2.5 h-7 rounded-[8px] text-[11.5px] text-[#FF453A] font-medium"
                            >
                              Hapus utk Semua
                            </button>
                          )}
                        </div>
                        {reactEmojiPickerMsgId === msg.id && (
                          <div className="w-[300px] max-w-full">
                            <AppleEmojiPicker
                              compact
                              defaultCategory="all"
                              title="Semua Emoji Reaksi iPhone"
                              onSelect={(em) => handleReact(msg.id, em)}
                              onClose={() => setReactEmojiPickerMsgId(null)}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {((activeDmPeer && typingByPeer[activeDmPeer.id]) ||
              (activeGroup && typingByGroup[activeGroup.id])) && (
              <div className="flex items-start">
                <div
                  className="px-3.5 py-2 rounded-[16px] border text-[12px] flex items-center gap-2"
                  style={{
                    background: activeChatTheme ? activeChatTheme.otherBg : 'var(--nz-bubble-other-bg)',
                    borderColor: activeChatTheme ? activeChatTheme.otherBorder : 'var(--nz-border)',
                    color: activeChatTheme ? activeChatTheme.otherText : 'var(--nz-text-muted)',
                  }}
                >
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-current animate-bounce"
                      style={{ animationDelay: '0.15s' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-current animate-bounce"
                      style={{ animationDelay: '0.3s' }}
                    />
                  </span>
                  <span>
                    {activeGroup && typingByGroup[activeGroup.id]
                      ? `${typingByGroup[activeGroup.id]} mengetik...`
                      : 'sedang mengetik...'}
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
            </div>

            {activeDmPeer &&
              !activeDmPeer.has_blocked_me &&
              !threadBlocked &&
              activeThreadStreak &&
              (activeThreadStreak.is_active || activeThreadStreak.can_restore) && (
                <div className="absolute right-1.5 top-[42%] -translate-y-1/2 z-20">
                  <DmRightEdgeStreakPet
                    streak={activeThreadStreak}
                    patBurst={Boolean(patBurstByRoom[activePinKey])}
                    onClick={() => {
                      setRestoreStreakError(null);
                      setStreakSheetTarget({
                        type: 'dm',
                        id: activeDmPeer.id,
                        title: activeDmPeer.name || `@${activeDmPeer.username}`,
                        peerUsername: activeDmPeer.username,
                      });
                    }}
                  />
                </div>
              )}
          </div>

          {/* Composer */}
          {!threadBlocked && (
            <form
              onSubmit={handleSend}
              className="border-t p-2.5 pb-safe flex flex-col gap-2 nz-glass-bar"
              style={{ borderColor: 'var(--nz-border)' }}
            >
              {replyTarget && (
                <div
                  className="px-3 py-2 rounded-[14px] border flex items-center justify-between gap-2 text-[12px]"
                  style={{
                    background: 'color-mix(in srgb, var(--nz-elevated) 75%, transparent)',
                    borderColor: activeChatTheme
                      ? activeChatTheme.accent
                      : 'color-mix(in srgb, var(--nz-accent) 32%, var(--nz-border))',
                  }}
                >
                  <div className="min-w-0">
                    <span
                      className="font-medium"
                      style={{ color: activeChatTheme?.accentText || 'var(--nz-accent-text)' }}
                    >
                      Membalas @{replyTarget.sender?.username}
                    </span>
                    <p className="truncate select-none" style={{ color: 'var(--nz-text-muted)' }}>
                      <AppleEmojiText
                        text={
                          maskDanaKagetUrlsInPreview(replyTarget.text) ||
                          (replyTarget.media_type === 'sticker'
                            ? 'Stiker'
                            : replyTarget.media_type === 'audio'
                              ? 'Pesan suara'
                              : 'Media')
                        }
                        size={13}
                      />
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    style={{ color: 'var(--nz-text-muted)' }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {micError && (
                <div
                  className="px-3 py-2 rounded-[10px] border flex items-center justify-between gap-2 text-[12px]"
                  style={{
                    background: 'var(--nz-card)',
                    borderColor: '#FF453A',
                    color: '#FF453A',
                  }}
                >
                  <span>{micError}</span>
                  <button type="button" onClick={() => setMicError(null)} aria-label="Tutup error mikrofon">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {pendingMedia && (
                <div
                  className="px-2.5 py-2 rounded-[12px] border flex items-center gap-2.5"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <div
                    className="relative w-16 h-16 rounded-[8px] overflow-hidden border bg-black shrink-0"
                    style={{ borderColor: 'var(--nz-border)' }}
                  >
                    {pendingMedia.type === 'video' ? (
                      <video src={pendingMedia.url} className="w-full h-full object-cover bg-black" />
                    ) : (
                      <img
                        src={pendingMedia.url}
                        alt="Lampiran"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover bg-black"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                      {pendingMedia.type === 'video' ? 'Video siap dikirim' : 'Foto siap dikirim'}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                      Tulis teks di bawah jika ingin tambah keterangan
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingMedia.isObjectUrl) URL.revokeObjectURL(pendingMedia.url);
                      setPendingMedia(null);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 hover:opacity-80"
                    style={{ color: 'var(--nz-text-muted)' }}
                    aria-label="Hapus lampiran"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {pendingAudio && !isRecording && (
                <div
                  className="px-3 py-2 rounded-[12px] border flex items-center justify-between gap-2"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                >
                  <VoiceNotePlayer
                    src={pendingAudio.url}
                    initialDurationSec={pendingAudio.durationSec}
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={clearPendingAudio}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#FF453A] hover:bg-[#FF453A]/10"
                      aria-label="Hapus rekaman suara"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="submit"
                      disabled={sending}
                      className="h-8 px-3 rounded-full text-[12px] font-semibold flex items-center gap-1 disabled:opacity-50"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>{sending ? 'Mengirim...' : 'Kirim'}</span>
                    </button>
                  </div>
                </div>
              )}

              {isRecording ? (
                <div
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full border"
                  style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-accent)' }}
                >
                  <button
                    type="button"
                    onClick={cancelRecording}
                    className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#FF453A] hover:bg-[#FF453A]/10"
                    aria-label="Batal rekam suara"
                    title="Batal"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                  </button>

                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF453A] animate-pulse shrink-0" />
                    <span className="text-[13px] font-semibold tabular-nums" style={{ color: 'var(--nz-text)' }}>
                      {`${Math.floor(recordSeconds / 60)}:${String(recordSeconds % 60).padStart(2, '0')}`}
                    </span>
                    <span className="text-[12px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                      Merekam pesan suara...
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => stopRecording(false)}
                      className="min-w-[36px] min-h-[36px] rounded-full border flex items-center justify-center"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                      aria-label="Berhenti merekam untuk pratinjau"
                      title="Berhenti & Pratinjau"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stopRecording(true)}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                      aria-label="Kirim pesan suara"
                      title="Kirim langsung"
                    >
                      <Send className="w-4 h-4" strokeWidth={1.85} />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {composerEmojiOpen && (
                    <AppleEmojiPicker
                      onSelect={(em) => handleComposerTextChange(text + em)}
                      onClose={() => setComposerEmojiOpen(false)}
                    />
                  )}
                  {composerStickerOpen && (
                    <StickerPicker
                      currentUser={currentUser}
                      onSelectSticker={handleSendSticker}
                      onClose={() => setComposerStickerOpen(false)}
                    />
                  )}
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleUploadChatMedia}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading || sending}
                      className="w-9.5 h-9.5 rounded-[13px] nz-btn-3d-soft flex items-center justify-center shrink-0"
                      style={{ color: 'var(--nz-text-muted)' }}
                      aria-label="Lampirkan foto atau video"
                    >
                      <ImagePlus className="w-[17px] h-[17px]" strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerStickerOpen(false);
                        setComposerEmojiOpen((v) => !v);
                      }}
                      className={`w-9.5 h-9.5 rounded-[13px] flex items-center justify-center shrink-0 ${
                        composerEmojiOpen ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                      }`}
                      style={!composerEmojiOpen ? { color: 'var(--nz-text-muted)' } : undefined}
                      aria-label="Pilih emoji iPhone"
                    >
                      <Smile className="w-[17px] h-[17px]" strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerEmojiOpen(false);
                        setComposerStickerOpen((v) => !v);
                      }}
                      className={`w-9.5 h-9.5 rounded-[13px] flex items-center justify-center shrink-0 ${
                        composerStickerOpen ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                      }`}
                      style={!composerStickerOpen ? { color: 'var(--nz-text-muted)' } : undefined}
                      aria-label="Kirim stiker"
                      title="Kirim stiker"
                    >
                      <Sticker className="w-[17px] h-[17px]" strokeWidth={1.9} />
                    </button>
                    <input
                      ref={composerInputRef}
                      type="text"
                      value={text}
                      onChange={(e) => handleComposerTextChange(e.target.value)}
                      onBlur={() => {
                        if (stopTypingEmitTimerRef.current) clearTimeout(stopTypingEmitTimerRef.current);
                        lastTypingSentAtRef.current = 0;
                        emitTypingSignal(false);
                      }}
                      placeholder={
                        uploading
                          ? 'Mengunggah media...'
                          : pendingMedia
                            ? 'Tambah teks / keterangan (opsional)...'
                            : pendingAudio
                              ? 'Tambah catatan (opsional)...'
                              : 'Tulis pesan...'
                      }
                      className="flex-1 min-w-0 h-10.5 border border-b-2 rounded-[18px] px-3.5 text-[13.5px] focus:outline-none shadow-[inset_0_2px_5px_rgba(0,0,0,0.22)]"
                      style={{
                        background: 'var(--nz-card)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={startRecording}
                      disabled={uploading}
                      className="w-10 h-10 rounded-[14px] nz-btn-3d-soft flex items-center justify-center shrink-0 disabled:opacity-40"
                      style={{ color: activeChatTheme?.accentText || 'var(--nz-accent-text)' }}
                      aria-label="Rekam pesan suara"
                      title="Rekam pesan suara"
                    >
                      <Mic className="w-[17px] h-[17px]" strokeWidth={1.95} />
                    </button>
                    <button
                      type="submit"
                      disabled={(!text.trim() && !pendingMedia && !pendingAudio) || uploading}
                      className="w-10 h-10 rounded-[14px] nz-btn-3d flex items-center justify-center shrink-0 disabled:opacity-40"
                      style={
                        activeChatTheme
                          ? {
                              background: activeChatTheme.btnBg,
                              color: activeChatTheme.btnText,
                            }
                          : undefined
                      }
                      aria-label="Kirim pesan"
                    >
                      <Send className="w-4 h-4" strokeWidth={2.2} />
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* Add Group Member Modal */}
          {addMemberOpen && activeGroup && (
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
                    Tambah Anggota Grup
                  </span>
                  <button type="button" onClick={() => setAddMemberOpen(false)}>
                    <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-2">
                  {otherPlayers
                    .filter((p) => !(activeGroup.members || []).some((m) => m.id === p.id))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="py-2.5 flex items-center justify-between border-b last:border-0"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          <Avatar player={p} size={36} />
                          <div>
                            <div className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                              {p.name}
                            </div>
                            <div className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                              @{p.username}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddMember(p.id)}
                          className="h-7 px-3.5 rounded-full text-[12px] font-semibold"
                          style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                        >
                          Tambah
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
          {appearanceSheetOpen && (
            <ChatAppearanceSheet
              value={sheetAppearance}
              target={effectiveAppearanceTarget}
              saving={savingAppearance}
              onChange={handleChangeChatAppearance}
              onClose={() => {
                setAppearanceSheetOpen(false);
                setAppearanceTargetOverride(null);
              }}
            />
          )}
          {streakSheetTarget && activeSheetStreak && (
            <ChatStreakDetailSheet
              streak={activeSheetStreak}
              title={streakSheetTarget.title}
              peerUsername={streakSheetTarget.peerUsername}
              patting={pattingStreak}
              patBurst={Boolean(patBurstByRoom[streakSheetRoomKey!])}
              restoring={restoringStreak}
              restoreError={restoreStreakError}
              onPat={handlePatStreak}
              onRestore={handleRestoreStreak}
              onClose={() => setStreakSheetTarget(null)}
            />
          )}
          <StickerPreviewSheet
            sticker={
              previewStickerMsg && previewStickerMsg.media_url
                ? {
                    image_url: previewStickerMsg.media_url,
                    name: 'Stiker Chat',
                    creator: previewStickerMsg.sender?.username || null,
                  }
                : null
            }
            currentUser={currentUser}
            onClose={() => setPreviewStickerMsg(null)}
            onReact={
              previewStickerMsg
                ? () => {
                    setSelectedMsgId(previewStickerMsg.id);
                    setReactEmojiPickerMsgId(previewStickerMsg.id);
                  }
                : undefined
            }
            onReply={previewStickerMsg ? () => triggerReply(previewStickerMsg) : undefined}
            onDeleteForMe={
              previewStickerMsg ? () => handleDeleteMessage(previewStickerMsg.id, 'me') : undefined
            }
            onDeleteForAll={
              previewStickerMsg &&
              (previewStickerMsg.sender_id === currentUser.id || currentUser.is_owner)
                ? () => handleDeleteMessage(previewStickerMsg.id, 'all')
                : undefined
            }
          />
        </div>
      </div>
    );
  }

  // INBOX VIEW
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
        {/* Top 3D Bar */}
        <div
          className="h-[56px] px-3.5 border-b flex items-center justify-between shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-[14px] nz-btn-3d-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text)' }}
              aria-label="Tutup chat"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.1} />
            </button>
            <h2
              className="font-display text-[17px] font-bold tracking-[-0.025em]"
              style={{ color: 'var(--nz-text)' }}
            >
              Obrolan
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                void openAppearanceSheet();
              }}
              className="w-10 h-10 rounded-[14px] nz-btn-3d-soft flex items-center justify-center"
              style={{ color: 'var(--nz-accent-text)' }}
              aria-label="Tema dan wallpaper chat"
              title="Tema & Wallpaper Chat"
            >
              <Palette className="w-[17px] h-[17px]" strokeWidth={1.95} />
            </button>
            <button
              type="button"
              onClick={() => setNewDmOpen(true)}
              className="w-10 h-10 rounded-[14px] nz-btn-3d-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text)' }}
              aria-label="Chat baru"
            >
              <MessageSquarePlus className="w-[17px] h-[17px]" strokeWidth={1.95} />
            </button>
            <button
              type="button"
              onClick={() => setNewGroupOpen(true)}
              className="w-10 h-10 rounded-[14px] nz-btn-3d-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text)' }}
              aria-label="Buat grup baru"
            >
              <Users className="w-[17px] h-[17px]" strokeWidth={1.95} />
            </button>
          </div>
        </div>

        {/* 3D Segmented Filter Tabs */}
        <div className="px-3 pt-2.5 pb-1.5">
          <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-[18px] nz-segmented-track">
            {(['all', 'dm', 'group'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`h-9 rounded-[12px] text-[12px] font-bold transition-all ${
                  filterTab === tab ? 'nz-btn-3d' : ''
                }`}
                style={filterTab !== tab ? { color: 'var(--nz-text-muted)' } : undefined}
              >
                {tab === 'all' ? 'Semua' : tab === 'dm' ? 'Pribadi' : 'Grup'}
              </button>
            ))}
          </div>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto px-3 py-1.5 flex flex-col gap-2">
          {loadingList ? (
            <div className="py-12 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
              Memuat obrolan...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div
              className="mt-4 py-14 px-6 rounded-[24px] nz-surface-card text-center flex flex-col items-center gap-2.5"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              <CuteEmptyChat size={76} />
              <div className="font-display text-[14.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                Belum ada obrolan
              </div>
              <p className="text-[12px] max-w-[230px]">
                Mulai chat pribadi atau bikin grup bareng teman untuk nyalain streak api!
              </p>
            </div>
          ) : (
            filteredConversations.map((item) => {
              const isMaskedBlockedPeer = item.type === 'dm' && Boolean(item.peer?.has_blocked_me);
              const title =
                item.type === 'dm'
                  ? isMaskedBlockedPeer
                    ? 'Pengguna tidak ditemukan'
                    : item.peer?.name
                  : item.group?.name;
              const last = item.last_message;
              const isMineLast = last?.sender_id === currentUser.id;
              const pinKey = `${item.type}:${item.id}`;
              const isPinned = Boolean(item.is_pinned);
              const menuOpen = openInboxMenuKey === pinKey;
              const roomStreak = item.streak || streakByRoom[pinKey] || null;

              return (
                <div
                  key={`${item.type}-${item.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (item.type === 'dm' && item.peer) openDm(item.peer);
                    else if (item.type === 'group' && item.group) openGroup(item.group);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (item.type === 'dm' && item.peer) openDm(item.peer);
                      else if (item.type === 'group' && item.group) openGroup(item.group);
                    }
                  }}
                  className="relative w-full px-3.5 py-3 rounded-[22px] nz-surface-card flex items-center gap-3 text-left nz-press cursor-pointer"
                  style={{
                    borderColor: isPinned
                      ? 'color-mix(in srgb, var(--nz-accent) 44%, var(--nz-border))'
                      : undefined,
                    background: isPinned
                      ? 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-card))'
                      : undefined,
                  }}
                >
                  {item.type === 'dm' ? (
                    <div className="relative shrink-0">
                      <Avatar player={item.peer} size={44} blankSilhouette={isMaskedBlockedPeer} />
                      {!isMaskedBlockedPeer &&
                        item.peer?.is_online &&
                        (!item.peer?.online_status_hidden || currentUser.is_owner) && (
                          <span
                            className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#30D158] ring-2"
                            style={{ ['--tw-ring-color' as string]: 'var(--nz-bg)' }}
                          />
                        )}
                    </div>
                  ) : (
                    <div
                      className="w-[44px] h-[44px] rounded-full border flex items-center justify-center shrink-0"
                      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                    >
                      <Users className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} strokeWidth={1.5} />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-end justify-between gap-2">
                      <div className="flex flex-col items-start min-w-0 flex-1">
                        {item.type === 'group' && (
                          <GroupStreakAboveName
                            streak={roomStreak}
                            compact
                            onClick={(e) => {
                              e.stopPropagation();
                              setRestoreStreakError(null);
                              setStreakSheetTarget({
                                type: 'group',
                                id: item.id,
                                title: title || 'Grup',
                              });
                            }}
                          />
                        )}
                        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                          {isPinned && (
                            <Pin
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: 'var(--nz-accent-text)' }}
                              strokeWidth={2}
                            />
                          )}
                          <span
                            className="font-display text-[14px] font-bold truncate"
                            style={{ color: 'var(--nz-text)' }}
                          >
                            <AppleEmojiText text={title || 'Obrolan'} size={15} />
                          </span>
                          {item.type === 'dm' && !isMaskedBlockedPeer && item.peer?.is_owner && (
                            <OwnerBadge compact />
                          )}
                          {item.type === 'dm' &&
                            !isMaskedBlockedPeer &&
                            roomStreak &&
                            (roomStreak.is_active || roomStreak.can_restore) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRestoreStreakError(null);
                                  setStreakSheetTarget({
                                    type: 'dm',
                                    id: item.id,
                                    title: title || 'Obrolan',
                                    peerUsername: item.peer?.username,
                                  });
                                }}
                                className="inline-flex items-center gap-1 shrink-0 hover:opacity-85 transition-opacity"
                                aria-label={`Detail streak ${roomStreak.display_streak} hari`}
                              >
                                <MochiStreakPetSvg
                                  streak={roomStreak}
                                  size={22}
                                  patBurst={Boolean(patBurstByRoom[pinKey])}
                                />
                                <span
                                  className="text-[11px] font-extrabold tabular-nums"
                                  style={{
                                    color: roomStreak.can_restore
                                      ? 'var(--nz-text-muted)'
                                      : roomStreak.streak_count >= 200
                                        ? '#FBBF24'
                                        : '#FF7A2F',
                                  }}
                                >
                                  {roomStreak.can_restore
                                    ? `${roomStreak.broken_streak}!`
                                    : roomStreak.display_streak}
                                </span>
                              </button>
                            )}
                        </div>
                      </div>
                      {last && (
                        <span className="text-[11px] shrink-0" style={{ color: 'var(--nz-text-muted)' }}>
                          {formatRelativeTime(last.created_at)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div
                        className="flex items-center gap-1 min-w-0 text-[12.5px]"
                        style={{ color: 'var(--nz-text-muted)' }}
                      >
                        {item.type === 'dm' && typingByPeer[item.id] ? (
                          <span className="font-medium truncate" style={{ color: 'var(--nz-accent-text)' }}>
                            sedang mengetik...
                          </span>
                        ) : item.type === 'group' && typingByGroup[item.id] ? (
                          <span className="font-medium truncate" style={{ color: 'var(--nz-accent-text)' }}>
                            <AppleEmojiText text={`${typingByGroup[item.id]} sedang mengetik...`} size={13} />
                          </span>
                        ) : (
                          <>
                            {isMineLast && last && (
                              last.is_read ? (
                                <CheckCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" strokeWidth={1.75} />
                              ) : last.delivered ? (
                                <CheckCheck className="w-3.5 h-3.5 opacity-75 shrink-0" strokeWidth={1.75} />
                              ) : (
                                <Check className="w-3.5 h-3.5 opacity-75 shrink-0" strokeWidth={1.75} />
                              )
                            )}
                            <span className="truncate inline-flex items-center gap-1">
                              {last ? (
                                last.media_type === 'audio' ? (
                                  <>
                                    <Mic className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                                    <AppleEmojiText text={maskDanaKagetUrlsInPreview(last.text) || 'Pesan suara'} size={13} />
                                  </>
                                ) : last.media_type === 'sticker' ? (
                                  <>
                                    <Sticker className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                                    <span>Stiker</span>
                                  </>
                                ) : last.media_url ? (
                                  <>
                                    <Camera className="w-3 h-3 shrink-0" strokeWidth={1.8} />
                                    <AppleEmojiText
                                      text={maskDanaKagetUrlsInPreview(last.text) || (last.media_type === 'video' ? 'Video' : 'Foto')}
                                      size={13}
                                    />
                                  </>
                                ) : (
                                  <AppleEmojiText text={maskDanaKagetUrlsInPreview(last.text) || 'Pesan'} size={13} />
                                )
                              ) : (
                                'Belum ada pesan'
                              )}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.unread_count > 0 && (
                          <span
                            className="min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-semibold flex items-center justify-center tabular-nums shrink-0"
                            style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                          >
                            {item.unread_count}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteChatKey(null);
                            setOpenInboxMenuKey(menuOpen ? null : pinKey);
                          }}
                          className="w-7 h-7 rounded-full flex items-center justify-center hover:opacity-80"
                          style={{ color: 'var(--nz-text-muted)' }}
                          aria-label="Opsi chat"
                        >
                          <MoreVertical className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {menuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenInboxMenuKey(null);
                          setConfirmDeleteChatKey(null);
                        }}
                      />
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-3 top-12 z-30 w-52 border rounded-[12px] overflow-hidden py-1 shadow-lg"
                        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenInboxMenuKey(null);
                            void openAppearanceSheet({
                              type: item.type,
                              id: item.id,
                              label: title || 'Obrolan',
                            });
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80"
                          style={{ color: 'var(--nz-accent-text)' }}
                        >
                          <Palette className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                          <span>Tema & Wallpaper</span>
                        </button>

                        <button
                          type="button"
                          disabled={togglingPinKey === pinKey}
                          onClick={async () => {
                            await handleTogglePin(item.type, item.id);
                            setOpenInboxMenuKey(null);
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80 disabled:opacity-50"
                          style={{ color: isPinned ? 'var(--nz-accent-text)' : 'var(--nz-text)' }}
                        >
                          <Pin
                            className={`w-4 h-4 shrink-0 ${isPinned ? 'fill-current' : ''}`}
                            strokeWidth={1.6}
                          />
                          <span>{isPinned ? 'Lepas Sematan' : 'Sematkan Obrolan'}</span>
                        </button>

                        {item.type === 'dm' && item.peer && !isMaskedBlockedPeer && (
                          <button
                            type="button"
                            onClick={() => handleToggleBlockPeer(item.peer!)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] flex items-center gap-2.5 hover:opacity-80"
                            style={{
                              color: item.peer.is_blocked_by_me ? 'var(--nz-text)' : '#FF453A',
                            }}
                          >
                            <Ban className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>
                              {item.peer.is_blocked_by_me ? 'Buka Blokir' : 'Blokir Pengguna'}
                            </span>
                          </button>
                        )}

                        {confirmDeleteChatKey === pinKey ? (
                          <button
                            type="button"
                            disabled={deletingChatKey === pinKey}
                            onClick={() => handleDeleteConversation(item.type, item.id)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] font-semibold flex items-center gap-2.5 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Konfirmasi Hapus</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteChatKey(pinKey)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Hapus Chat</span>
                          </button>
                        )}

                        {item.type === 'group' && (
                          <button
                            type="button"
                            disabled={deletingChatKey === pinKey}
                            onClick={() => handleLeaveGroup(item.id)}
                            className="w-full px-3.5 py-2.5 text-left text-[13px] text-[#FF453A] flex items-center gap-2.5 disabled:opacity-50"
                          >
                            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                            <span>Keluar Grup</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* New DM Picker Modal */}
        {newDmOpen && (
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
                  Mulai Chat Pribadi
                </span>
                <button type="button" onClick={() => setNewDmOpen(false)}>
                  <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-2">
                {otherPlayers.length === 0 ? (
                  <p className="py-10 text-center text-[13px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Belum ada pengguna lain
                  </p>
                ) : (
                  otherPlayers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setNewDmOpen(false);
                        openDm(p);
                      }}
                      className="w-full py-2.5 flex items-center gap-2.5 text-left hover:opacity-80 border-b last:border-b-0"
                      style={{ borderColor: 'var(--nz-border)' }}
                    >
                      <Avatar player={p} size={36} />
                      <div>
                        <div className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {p.name}
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                          @{p.username}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Create Group Modal */}
        {newGroupOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-end justify-center">
            <form
              onSubmit={handleCreateGroup}
              className="w-full max-w-[480px] max-h-[75dvh] border-t rounded-t-[16px] flex flex-col"
              style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
            >
              <div
                className="px-4 h-12 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--nz-border)' }}
              >
                <span className="font-display text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
                  Buat Grup Nongkrong
                </span>
                <button type="button" onClick={() => setNewGroupOpen(false)}>
                  <X className="w-5 h-5" style={{ color: 'var(--nz-text-muted)' }} />
                </button>
              </div>

              <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-3">
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Nama grup..."
                  required
                  className="w-full border rounded-[10px] px-3.5 py-2 text-[13px] focus:outline-none"
                  style={{
                    background: 'var(--nz-elevated)',
                    borderColor: 'var(--nz-border)',
                    color: 'var(--nz-text)',
                  }}
                />

                <div className="text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Pilih Anggota:
                </div>
                <div
                  className="border rounded-[10px]"
                  style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                >
                  {otherPlayers.map((p) => {
                    const checked = selectedGroupMemberIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setSelectedGroupMemberIds((prev) =>
                            checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                          )
                        }
                        className="w-full px-3 py-2.5 flex items-center justify-between text-left border-b last:border-b-0"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          <Avatar player={p} size={32} />
                          <div>
                            <div className="text-[13px] font-medium" style={{ color: 'var(--nz-text)' }}>
                              {p.name}
                            </div>
                            <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                              @{p.username}
                            </div>
                          </div>
                        </div>
                        <div
                          className="w-5 h-5 rounded-full border flex items-center justify-center"
                          style={
                            checked
                              ? {
                                  background: 'var(--nz-btn-bg)',
                                  borderColor: 'var(--nz-btn-bg)',
                                  color: 'var(--nz-btn-text)',
                                }
                              : { borderColor: 'var(--nz-border)' }
                          }
                        >
                          {checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 border-t flex justify-end" style={{ borderColor: 'var(--nz-border)' }}>
                <button
                  type="submit"
                  disabled={!groupName.trim()}
                  className="h-9 px-5 rounded-full text-[12.5px] font-semibold disabled:opacity-40"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  Buat Grup
                </button>
              </div>
            </form>
          </div>
        )}
        {appearanceSheetOpen && (
          <ChatAppearanceSheet
            value={sheetAppearance}
            target={effectiveAppearanceTarget}
            availableTargets={availableAppearanceTargets}
            onSwitchTarget={(opt) => {
              void openAppearanceSheet(opt);
            }}
            saving={savingAppearance}
            onChange={handleChangeChatAppearance}
            onClose={() => {
              setAppearanceSheetOpen(false);
              setAppearanceTargetOverride(null);
            }}
          />
        )}
        {streakSheetTarget && activeSheetStreak && (
          <ChatStreakDetailSheet
            streak={activeSheetStreak}
            title={streakSheetTarget.title}
            peerUsername={streakSheetTarget.peerUsername}
            patting={pattingStreak}
            patBurst={Boolean(patBurstByRoom[streakSheetRoomKey!])}
            restoring={restoringStreak}
            restoreError={restoreStreakError}
            onPat={handlePatStreak}
            onRestore={handleRestoreStreak}
            onClose={() => setStreakSheetTarget(null)}
          />
        )}
      </div>
    </div>
  );
};

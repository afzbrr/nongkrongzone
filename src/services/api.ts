import type {
  BorderItem,
  ChatGroup,
  ConversationItem,
  Giveaway,
  Message,
  NobarChatMessage,
  NobarRoom,
  NobarVisibility,
  NotificationItem,
  OwnerBroadcast,
  OwnerPanelStats,
  Player,
  Post,
  PostComment,
  PostView,
  StickerItem,
  Story,
  StoryGroup,
  StoryReact,
  StoryView,
  UsernameAssetListing,
} from '../types';

let activePlayerIdMemory: string | null = null;
let activeSessionTokenMemory: string | null = null;
let noOwnerFallbackMemory = false;
let guestModeMemory = false;

export function isStaticSpaHost(): boolean {
  return false;
}

export function setNoOwnerFallback(enabled: boolean) {
  noOwnerFallbackMemory = enabled;
}

export function setGuestMode(enabled: boolean) {
  guestModeMemory = enabled;
}

export function setActivePlayerId(id: string | null) {
  activePlayerIdMemory = id;
}

export function setActiveSessionToken(token: string | null) {
  activeSessionTokenMemory = token;
}

export function getActivePlayerId(): string | null {
  return activePlayerIdMemory;
}

export interface TelegramWebAppUser {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
  photo_url?: string;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const hasBody = options.body !== undefined && options.body !== null;

  const attempt = async (): Promise<T> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers as Record<string, string> | undefined),
    };
    if (activeSessionTokenMemory) {
      headers['Authorization'] = `Bearer ${activeSessionTokenMemory}`;
    }
    if (activePlayerIdMemory) {
      headers['x-player-id'] = activePlayerIdMemory;
    }
    if (noOwnerFallbackMemory) {
      headers['x-no-owner-fallback'] = '1';
    }
    if (guestModeMemory) {
      headers['x-guest-mode'] = '1';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(url, {
        ...(method === 'GET' ? { cache: 'no-store' as RequestCache } : {}),
        ...options,
        credentials: 'same-origin',
        headers,
        signal: controller.signal,
      });
    } catch (err: any) {
      clearTimeout(timer);
      if (err?.name === 'AbortError') {
        const timeoutErr = new Error('Koneksi timeout. Periksa jaringan lalu coba lagi.') as Error & {
          isRetryable?: boolean;
        };
        timeoutErr.isRetryable = true;
        throw timeoutErr;
      }
      const netErr = new Error(err?.message || 'Gagal terhubung ke server') as Error & {
        isRetryable?: boolean;
      };
      netErr.isRetryable = true;
      throw netErr;
    }
    clearTimeout(timer);

    const rawText = await res.text().catch(() => '');
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const looksLikeHtml = contentType.includes('text/html') || /^\s*</.test(rawText);

    if (looksLikeHtml) {
      const isSpaFallbackHtml =
        rawText.includes('id="root"') || rawText.includes('NONGKRONG ZONE');
      const htmlErr = new Error(
        isSpaFallbackHtml
          ? 'SPA_STATIC_HOST'
          : 'Server sedang menyiapkan koneksi. Coba lagi sebentar.'
      ) as Error & {
        status?: number;
        isProxyHtml?: boolean;
        isSpaFallbackHtml?: boolean;
        isRetryable?: boolean;
      };
      htmlErr.status = res.status;
      htmlErr.isProxyHtml = true;
      htmlErr.isSpaFallbackHtml = isSpaFallbackHtml;
      htmlErr.isRetryable = !isSpaFallbackHtml;
      throw htmlErr;
    }

    let data: any = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
    }

    if (!res.ok) {
      if (
        res.status === 403 &&
        data?.error === 'OWNER_GATE_REQUIRED' &&
        typeof window !== 'undefined'
      ) {
        window.dispatchEvent(
          new CustomEvent('nz:owner-gate-required', {
            detail: {
              follows_owner: Boolean(data?.follows_owner),
              joined_channel: Boolean(data?.joined_channel),
            },
          })
        );
      }
      const serverMsg = data?.message || data?.error;
      const snippet = !serverMsg && rawText.trim() ? rawText.trim().slice(0, 120) : '';
      const message =
        serverMsg || (snippet ? `HTTP ${res.status}: ${snippet}` : `HTTP ${res.status} (${url})`);
      const err = new Error(message) as Error & {
        code?: string;
        status?: number;
        isRetryable?: boolean;
      };
      err.code = data?.error;
      err.status = res.status;
      err.isRetryable = res.status === 502 || res.status === 503 || res.status === 504 || res.status === 429;
      throw err;
    }

    return data as T;
  };

  try {
    return await attempt();
  } catch (firstErr: any) {
    if (method === 'GET' && firstErr?.isRetryable) {
      await new Promise((r) => setTimeout(r, 350));
      return await attempt();
    }
    throw firstErr;
  }
}

function inferMimeFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    heic: 'image/heic',
    heif: 'image/heif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    flac: 'audio/flac',
  };
  return map[ext] || '';
}

function compressChatImageToDataUrl(
  file: File,
  maxSize = 1080,
  preserveAlpha = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file foto'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          if (preserveAlpha) {
            const webpUrl = canvas.toDataURL('image/webp', 0.9);
            if (webpUrl.startsWith('data:image/webp')) {
              resolve(webpUrl);
              return;
            }
            resolve(canvas.toDataURL('image/png'));
            return;
          }
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaFile(file: File): Promise<{ url: string; mediaType: string }> {
  const rawMime = (file.type || inferMimeFromFilename(file.name) || '').trim();
  const lowerMime = rawMime.toLowerCase();
  const isGif = lowerMime === 'image/gif';
  const isTransparentCapable = lowerMime === 'image/png' || lowerMime === 'image/webp';
  const isImage = lowerMime.startsWith('image/');

  let mimeType = rawMime;
  let dataBase64 = '';

  if (isImage && !isGif) {
    const shouldCompress = isTransparentCapable
      ? file.size > 900_000
      : file.size > 380_000 || lowerMime === 'image/heic' || lowerMime === 'image/heif';
    if (shouldCompress) {
      dataBase64 = await compressChatImageToDataUrl(
        file,
        isTransparentCapable ? 512 : 1080,
        isTransparentCapable
      );
      mimeType = dataBase64.startsWith('data:image/webp')
        ? 'image/webp'
        : dataBase64.startsWith('data:image/png')
          ? 'image/png'
          : 'image/jpeg';
    }
  }

  if (!dataBase64) {
    dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.readAsDataURL(file);
    });
    if (!mimeType && dataBase64.startsWith('data:')) {
      const m = dataBase64.match(/^data:([^;]+);/i);
      if (m?.[1]) mimeType = m[1];
    }
  }

  try {
    return await apiFetch<{ url: string; mediaType: string }>(
      '/api/upload',
      {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: mimeType || 'application/octet-stream',
          dataBase64,
        }),
      },
      60000
    );
  } catch (err: any) {
    // Serverless fallback when storage bucket isn't provisioned yet and image is compact
    if (isImage && dataBase64.startsWith('data:image/')) {
      if (dataBase64.length > 1_350_000 && !isGif) {
        dataBase64 = await compressChatImageToDataUrl(file, 720);
      }
      if (dataBase64.length <= 1_350_000) {
        return { url: dataBase64, mediaType: 'image' };
      }
    }
    throw err;
  }
}

export const api = {
  health: () =>
    apiFetch<{
      ok: boolean;
      supabaseConfigured: boolean;
      databaseConfigured?: boolean;
      sqliteConfigured?: boolean;
      missing: string[];
    }>('/api/health', {
      cache: 'no-store',
    }),

  telegramLogin: (payload: { initData?: string; user?: TelegramWebAppUser }) =>
    apiFetch<{ player: Player; sessionToken: string; players: Player[]; ownerPlayer?: Player | null }>(
      '/api/auth/telegram',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      20000
    ),

  telegramLoginGet: (payload: { initData?: string; user?: TelegramWebAppUser }) => {
    const sp = new URLSearchParams();
    if (payload.initData) sp.set('initData', payload.initData);
    if (payload.user?.id) {
      sp.set('tg_id', String(payload.user.id));
      if (payload.user.username) sp.set('username', payload.user.username);
      if (payload.user.first_name) sp.set('first_name', payload.user.first_name);
      if (payload.user.last_name) sp.set('last_name', payload.user.last_name);
      if (payload.user.photo_url) sp.set('photo_url', payload.user.photo_url);
    }
    return apiFetch<{ player: Player; sessionToken: string; players: Player[]; ownerPlayer?: Player | null }>(
      `/api/auth/telegram-login?${sp.toString()}`,
      { cache: 'no-store' },
      20000
    );
  },

  webTelegramUsernameLogin: (username: string) =>
    apiFetch<{
      player: Player;
      sessionToken?: string;
      players: Player[];
      ownerPlayer?: Player | null;
    }>('/api/auth/web-telegram-username', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }),

  webRegister: (payload: {
    name: string;
    username: string;
    avatar_url?: string | null;
    bio?: string;
  }) =>
    apiFetch<{
      player: Player;
      sessionToken?: string;
      players: Player[];
      ownerPlayer?: Player | null;
    }>('/api/auth/web-register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  restoreWebAccount: (payload: {
    id?: string;
    name: string;
    username: string;
    avatar_url?: string | null;
    bio?: string;
    follows_owner?: boolean;
    usernames?: Array<{ username: string; is_listed?: boolean; price_idr?: number; is_primary_active?: boolean } | string>;
  }) =>
    apiFetch<{
      restored: boolean;
      player: Player;
      sessionToken?: string;
      players: Player[];
      ownerPlayer?: Player | null;
    }>('/api/auth/restore-web-account', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  checkUsernameAvailability: (username: string) =>
    apiFetch<{
      username: string;
      valid: boolean;
      available: boolean;
      ownerBypass?: boolean;
      alreadyOwnedByMe?: boolean;
      listedPriceIdr: number | null;
      assetId: string | null;
      reason: string;
    }>(`/api/usernames/check?username=${encodeURIComponent(username)}`, {
      cache: 'no-store',
    }),

  getUsernameMarket: () =>
    apiFetch<{
      listings: UsernameAssetListing[];
      myUsernames: UsernameAssetListing[];
      systemInfo: {
        mode: string;
        currency: string;
        minPriceIdr: number;
        maxPriceIdr: number;
        platformFeePercent: number;
      };
    }>('/api/usernames/market', { cache: 'no-store' }),

  addUsername: (payload: { username: string; equip?: boolean }) =>
    apiFetch<{
      ok: boolean;
      asset: UsernameAssetListing;
      player?: Player;
    }>('/api/usernames/add', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  bulkRestoreUsernames: (payload: {
    items: Array<
      | string
      | {
          username: string;
          is_listed?: boolean;
          price_idr?: number;
          is_primary_active?: boolean;
        }
    >;
    equipFirst?: boolean;
    restorePrimary?: boolean;
    restoreListingState?: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      restoredCount: number;
      skippedCount: number;
      myUsernames: UsernameAssetListing[];
      player?: Player;
    }>('/api/usernames/bulk-restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteUsername: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/usernames/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listUsernameForSale: (payload: { username: string; price_idr: number }) =>
    apiFetch<{ ok: boolean; asset: UsernameAssetListing }>('/api/usernames/list', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUsernameListing: (
    id: string,
    payload: { price_idr?: number; is_listed?: boolean }
  ) =>
    apiFetch<{ ok: boolean; asset: UsernameAssetListing }>(
      `/api/usernames/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  transferUsername: (payload: {
    asset_id?: string;
    username?: string;
    to_player_id?: string;
    to_username: string;
  }) =>
    apiFetch<{
      ok: boolean;
      username: string;
      toPlayer: Player;
      sellerPlayer?: Player;
      sellerReassignedTo: string | null;
      autoEquipped?: boolean;
    }>('/api/usernames/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reorderUsernames: (payload: { ordered_ids?: string[]; ordered_usernames?: string[] }) =>
    apiFetch<{ ok: boolean; myUsernames: UsernameAssetListing[]; player?: Player }>(
      '/api/usernames/reorder',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  equipUsername: (payload: { asset_id?: string; username?: string }) =>
    apiFetch<{ ok: boolean; player: Player; username: string }>('/api/usernames/equip', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () =>
    apiFetch<{ player: Player; sessionToken?: string; players: Player[]; ownerPlayer?: Player | null }>(
      '/api/auth/me',
      {
        cache: 'no-store',
      }
    ),

  updateMe: (payload: {
    full_name?: string;
    name?: string;
    username?: string;
    bio?: string;
    avatar_url?: string | null;
  }) =>
    apiFetch<{ player: Player }>('/api/players/me', {
      method: 'PATCH',
      body: JSON.stringify({
        ...(payload.full_name !== undefined ? { full_name: payload.full_name } : {}),
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.username !== undefined ? { username: payload.username } : {}),
        ...(payload.bio !== undefined ? { bio: payload.bio } : {}),
        ...(payload.avatar_url !== undefined ? { avatar_url: payload.avatar_url } : {}),
      }),
    }),

  updatePresencePrivacy: (show_online_status: boolean) =>
    apiFetch<{ ok: boolean; show_online_status: boolean }>('/api/players/me/presence-privacy', {
      method: 'POST',
      body: JSON.stringify({ show_online_status }),
    }),

  updateProfileSong: (song: {
    song_title: string;
    song_artist: string;
    song_url: string;
    song_cover_url?: string | null;
  }) =>
    apiFetch<{ ok: boolean; profile_song: import('../types').ProfileSong; player: Player }>(
      '/api/players/me/song',
      {
        method: 'PUT',
        body: JSON.stringify(song),
      }
    ),

  deleteProfileSong: () =>
    apiFetch<{ ok: boolean; profile_song: null; player: Player }>('/api/players/me/song', {
      method: 'DELETE',
    }),

  searchMusic: (q = '') =>
    apiFetch<{ tracks: import('../types').MusicTrack[]; error?: string }>(
      `/api/music/search${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      { cache: 'no-store' }
    ),

  getPlayers: (q = '') =>
    apiFetch<{ players: Player[] }>(`/api/players${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  getPlayerUsernames: () =>
    apiFetch<{ usernames: string[] }>('/api/players/usernames'),

  getPlayerProfile: (identifier: string) =>
    apiFetch<{ player: Player }>(`/api/players/${encodeURIComponent(identifier)}`),

  getFollowers: (playerId: string) =>
    apiFetch<{ players: Player[] }>(`/api/players/${playerId}/followers`),

  getFollowing: (playerId: string) =>
    apiFetch<{ players: Player[] }>(`/api/players/${playerId}/following`),

  getBlockedPlayers: () => apiFetch<{ players: Player[] }>('/api/players/me/blocked'),

  follow: (target_player_id: string) =>
    apiFetch<{ ok: boolean; follows_owner?: boolean; joined_channel?: boolean }>('/api/follows', {
      method: 'POST',
      body: JSON.stringify({ target_player_id }),
    }),

  unfollow: (targetId: string) =>
    apiFetch<{ ok: boolean; follows_owner?: boolean; joined_channel?: boolean }>(`/api/follows/${targetId}`, {
      method: 'DELETE',
    }),

  block: (target_player_id: string) =>
    apiFetch<{ ok: boolean; follows_owner?: boolean; joined_channel?: boolean }>('/api/blocks', {
      method: 'POST',
      body: JSON.stringify({ target_player_id }),
    }),

  unblock: (targetId: string) =>
    apiFetch<{ ok: boolean }>(`/api/blocks/${targetId}`, { method: 'DELETE' }),

  verifyChannelJoin: () =>
    apiFetch<{
      ok: boolean;
      joined_channel: boolean;
      follows_owner: boolean;
      status?: string;
      reason?: string;
      error?: string | null;
      channel_url?: string;
      channel_username?: string;
    }>('/api/channel/verify', { method: 'POST' }),

  getGateStatus: (fresh = true) =>
    apiFetch<{
      ok: boolean;
      follows_owner: boolean;
      joined_channel: boolean;
      ownerPlayer?: Player | null;
      channel_check_error?: string | null;
      channel_check_reason?: string | null;
    }>(`/api/gate/status${fresh ? '?fresh=1' : ''}`, { cache: 'no-store' }),

  getPosts: (params?: { playerId?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.playerId) sp.set('playerId', params.playerId);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return apiFetch<{ posts: Post[] }>(`/api/posts${qs ? `?${qs}` : ''}`);
  },

  getPost: (postId: string) => apiFetch<{ post: Post | null }>(`/api/posts/${postId}`),

  createPost: (payload: {
    caption?: string;
    media_urls?: string[];
    media_type?: string;
    text_position?: 'top' | 'bottom';
    tagged_usernames?: string[];
    original_post_id?: string | null;
    repost_caption?: string | null;
    song_title?: string | null;
    song_artist?: string | null;
    song_url?: string | null;
    song_cover_url?: string | null;
  }) =>
    apiFetch<{ post: Post }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deletePost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/posts/${postId}`, { method: 'DELETE' }),

  pinPost: (postId: string, scope?: 'feed' | 'profile', unpin?: boolean) =>
    apiFetch<{
      ok: boolean;
      is_pinned: boolean;
      pinned_at: string | null;
      pinned_scope: 'feed' | 'profile' | null;
    }>(`/api/posts/${postId}/pin`, {
      method: 'POST',
      body: JSON.stringify({
        ...(scope ? { scope } : {}),
        ...(unpin ? { unpin: true } : {}),
      }),
    }),

  togglePostLike: (postId: string) =>
    apiFetch<{ liked: boolean; likes_count: number }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    }),

  viewPost: (postId: string) =>
    apiFetch<{ ok: boolean; views_count: number }>(`/api/posts/${postId}/view`, {
      method: 'POST',
    }),

  viewPostsBatch: (postIds: string[]) =>
    apiFetch<{ views: Record<string, number> }>('/api/posts/views/batch', {
      method: 'POST',
      body: JSON.stringify({ post_ids: postIds }),
    }),

  getPostViews: (postId: string) =>
    apiFetch<{ viewers: PostView[]; views_count: number }>(`/api/posts/${postId}/views`, {
      cache: 'no-store',
    }),

  getComments: (postId: string) =>
    apiFetch<{ comments: PostComment[] }>(`/api/posts/${postId}/comments`),

  addComment: (
    postId: string,
    text: string,
    parent_comment_id?: string | null,
    sticker?: {
      sticker_url: string;
      sticker_id?: string | null;
      sticker_name?: string | null;
      sticker_creator?: string | null;
    } | null
  ) =>
    apiFetch<{ comment: PostComment; comments_count: number }>(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        text,
        parent_comment_id: parent_comment_id || null,
        ...(sticker
          ? {
              sticker_url: sticker.sticker_url,
              sticker_id: sticker.sticker_id || null,
              sticker_name: sticker.sticker_name || null,
              sticker_creator: sticker.sticker_creator || null,
            }
          : {}),
      }),
    }),

  toggleCommentLike: (commentId: string) =>
    apiFetch<{ liked: boolean; likes_count: number }>(`/api/comments/${commentId}/like`, {
      method: 'POST',
    }),

  deleteComment: (commentId: string) =>
    apiFetch<{ ok: boolean }>(`/api/comments/${commentId}`, { method: 'DELETE' }),

  getStories: () => apiFetch<{ storyGroups: StoryGroup[] }>('/api/stories'),

  createStory: (payload: {
    media_url?: string | null;
    media_type: 'text' | 'image' | 'video';
    text?: string;
    caption?: string;
    bg_color?: string;
    duration_hours?: 1 | 6 | 12 | 24;
    song_title?: string;
    song_artist?: string;
    song_url?: string;
    song_cover_url?: string | null;
  }) =>
    apiFetch<{ story: Story }>('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteStory: (storyId: string) =>
    apiFetch<{ ok: boolean }>(`/api/stories/${storyId}`, { method: 'DELETE' }),

  viewStory: (storyId: string) =>
    apiFetch<{ ok: boolean }>(`/api/stories/${storyId}/view`, { method: 'POST' }),

  getStoryViews: (storyId: string) =>
    apiFetch<{ viewers: StoryView[]; reacts: StoryReact[] }>(`/api/stories/${storyId}/views`),

  reactStory: (storyId: string, emoji: string) =>
    apiFetch<{ react: StoryReact }>(`/api/stories/${storyId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),

  replyStory: (storyId: string, text: string) =>
    apiFetch<{ message: Message; peer_id: string }>(`/api/stories/${storyId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  getConversations: () =>
    apiFetch<{ conversations: ConversationItem[] }>('/api/chat/conversations'),

  pinConversation: (target_type: 'dm' | 'group', target_id: string) =>
    apiFetch<{ ok: boolean; is_pinned: boolean; pinned_at: string | null }>('/api/chat/pin', {
      method: 'POST',
      body: JSON.stringify({ target_type, target_id }),
    }),

  getDmMessages: (peerId: string) =>
    apiFetch<{
      peer: Player;
      messages: Message[];
      blocked: boolean;
      appearance?: import('../utils/chatAppearance').ChatAppearanceConfig | null;
      roomKey?: string;
      streak?: import('../types').ChatStreakInfo | null;
    }>(`/api/chat/dm/${peerId}`),

  markDmRead: (peerId: string) =>
    apiFetch<{ ok: boolean }>(`/api/chat/dm/${peerId}/read`, { method: 'POST' }),

  getGroupMessages: (groupId: string) =>
    apiFetch<{
      group: ChatGroup;
      messages: Message[];
      appearance?: import('../utils/chatAppearance').ChatAppearanceConfig | null;
      roomKey?: string;
      streak?: import('../types').ChatStreakInfo | null;
    }>(`/api/chat/groups/${groupId}`),

  getChatAppearance: (targetType: 'dm' | 'group', targetId: string) =>
    apiFetch<{
      appearance: import('../utils/chatAppearance').ChatAppearanceConfig | null;
      roomKey: string;
    }>(
      `/api/chat/appearance?target_type=${encodeURIComponent(targetType)}&target_id=${encodeURIComponent(targetId)}`
    ),

  updateChatAppearance: (payload: {
    target_type: 'dm' | 'group';
    target_id: string;
    chatThemeId: string | null;
    wallpaperId: string | null;
    customWallpaperUrl: string | null;
    wallpaperDim: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      roomKey: string;
      appearance: import('../utils/chatAppearance').ChatAppearanceConfig;
    }>('/api/chat/appearance', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createGroup: (payload: { name: string; avatar_url?: string | null; member_ids: string[] }) =>
    apiFetch<{ group: ChatGroup }>('/api/chat/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addGroupMember: (groupId: string, player_id: string) =>
    apiFetch<{ ok: boolean }>(`/api/chat/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ player_id }),
    }),

  deleteConversation: (targetType: 'dm' | 'group', targetId: string) =>
    apiFetch<{ ok: boolean }>(`/api/chat/conversations/${targetType}/${targetId}`, {
      method: 'DELETE',
    }),

  leaveGroup: (groupId: string) =>
    apiFetch<{ ok: boolean }>(`/api/chat/groups/${groupId}/leave`, {
      method: 'DELETE',
    }),

  sendMessage: (payload: {
    receiver_id?: string | null;
    group_id?: string | null;
    reply_to_id?: string | null;
    text?: string | null;
    media_url?: string | null;
    media_type?: string | null;
  }) =>
    apiFetch<{ message: Message; streak?: import('../types').ChatStreakInfo | null }>('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  restoreChatStreak: (payload: { target_type: 'dm' | 'group'; target_id: string }) =>
    apiFetch<{ ok: boolean; streak: import('../types').ChatStreakInfo }>('/api/chat/streak/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  patChatStreak: (payload: { target_type: 'dm' | 'group'; target_id: string }) =>
    apiFetch<{ ok: boolean; streak: import('../types').ChatStreakInfo }>('/api/chat/streak/pat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  renameChatStreak: (payload: {
    target_type: 'dm' | 'group';
    target_id: string;
    pet_name: string;
  }) =>
    apiFetch<{ ok: boolean; streak: import('../types').ChatStreakInfo }>('/api/chat/streak/rename', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reactMessage: (messageId: string, emoji: string | null) =>
    apiFetch<{ message: Message }>(`/api/chat/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),

  deleteMessage: (messageId: string, scope: 'me' | 'all') =>
    apiFetch<{ ok: boolean; message?: Message; deletedForMeId?: string }>(
      `/api/chat/messages/${messageId}?scope=${scope}`,
      { method: 'DELETE' }
    ),

  getNotifications: () =>
    apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications'),

  markAllNotificationsRead: () =>
    apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  markNotificationRead: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'POST' }),

  getBorders: () =>
    apiFetch<{
      borders: BorderItem[];
      collectionBorders?: BorderItem[];
      ownedIds: string[];
      equippedBorderId: string | null;
      coins: number;
      rawCount?: number;
      rlsHint?: string | null;
    }>('/api/borders'),

  buyBorder: (border_id: string) =>
    apiFetch<{ ok: boolean; coins: number; border: BorderItem }>('/api/borders/buy', {
      method: 'POST',
      body: JSON.stringify({ border_id }),
    }),

  equipBorder: (border_id: string) =>
    apiFetch<{ ok: boolean; border_id: string; player: Player }>('/api/borders/equip', {
      method: 'POST',
      body: JSON.stringify({ border_id }),
    }),

  transferCoins: (payload: {
    to_player_id?: string;
    to_username?: string;
    amount: number;
    nobar_room_id?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      amount: number;
      senderCoins: number;
      recipient: Player;
      transactionRecorded?: boolean;
    }>('/api/coins/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRealtimeConfig: () =>
    apiFetch<{ enabled: boolean; url: string | null; anonKey: string | null }>(
      '/api/realtime-config',
      { cache: 'no-store' }
    ),

  getOwnerPanelState: () =>
    apiFetch<{
      activeBroadcasts: OwnerBroadcast[];
      allBroadcasts?: OwnerBroadcast[];
      stats?: OwnerPanelStats | null;
      giveaways: Giveaway[];
      serverNow: string;
    }>(`/api/owner/panel-state?t=${Date.now()}`, { cache: 'no-store' }),

  getOwnerUsersCoins: (q = '') =>
    apiFetch<{
      users: Player[];
      totalUsers: number;
      totalCoinsCirculating: number;
    }>(`/api/owner/users-coins${q ? `?q=${encodeURIComponent(q)}` : ''}`, { cache: 'no-store' }),

  createOwnerBroadcast: (payload: {
    title?: string;
    message: string;
    scheduled_at?: string;
    is_active?: boolean;
  }) =>
    apiFetch<{ broadcast: OwnerBroadcast }>('/api/owner/broadcasts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOwnerBroadcast: (
    id: string,
    payload: {
      title?: string;
      message?: string;
      scheduled_at?: string;
      is_active?: boolean;
    }
  ) =>
    apiFetch<{ broadcast: OwnerBroadcast | null }>(`/api/owner/broadcasts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteOwnerBroadcast: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/owner/broadcasts/${id}`, { method: 'DELETE' }),

  createGiveaway: (payload: {
    amount_per_user: number;
    max_winners: number;
    scheduled_at: string;
  }) =>
    apiFetch<{ giveaway: Giveaway }>('/api/owner/giveaways', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createBorderGiveaway: (payload: {
    border_id: string;
    max_winners: number;
    scheduled_at: string;
  }) =>
    apiFetch<{ giveaway: Giveaway }>('/api/owner/border-giveaways', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createGiftGiveaway: (payload: {
    gift_id: string;
    max_winners: number;
    scheduled_at: string;
  }) =>
    apiFetch<{ giveaway: Giveaway }>('/api/owner/gift-giveaways', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelGiveaway: (id: string) =>
    apiFetch<{ ok: boolean; giveaway: Giveaway | null }>(
      `/api/owner/giveaways/${id}/cancel`,
      { method: 'PATCH' }
    ),

  deleteGiveaway: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/owner/giveaways/${id}`, { method: 'DELETE' }),

  claimGiveaway: (id: string) =>
    apiFetch<{
      ok: boolean;
      rewardType?: 'coin' | 'border' | 'gift';
      border?: BorderItem | null;
      gift?: import('../types').GiftItem | null;
      amount: number;
      newCoins: number;
      claimedCount: number;
    }>(`/api/giveaways/${id}/claim`, { method: 'POST' }),

  getGiftCatalog: () =>
    apiFetch<{
      gifts?: import('../types').GiftItem[];
      hiddenGiftIds?: string[];
      archivedGiftIds?: string[];
      deletedGiftIds?: string[];
      bagCounts: Record<string, number>;
      coins: number;
    }>('/api/gifts/catalog', { cache: 'no-store' }),

  getOwnerCatalog: () =>
    apiFetch<{
      activeBorders: BorderItem[];
      archivedBorders: BorderItem[];
      activeGifts: import('../types').GiftItem[];
      archivedGifts: import('../types').GiftItem[];
    }>('/api/owner/catalog', { cache: 'no-store' }),

  archiveCatalogItem: (kind: 'border' | 'gift', id: string) =>
    apiFetch<{ ok: boolean; kind: 'border' | 'gift'; id: string; state: 'archived' }>(
      `/api/owner/catalog/${kind}/${encodeURIComponent(id)}/archive`,
      { method: 'POST' }
    ),

  restoreCatalogItem: (kind: 'border' | 'gift', id: string) =>
    apiFetch<{ ok: boolean; kind: 'border' | 'gift'; id: string; state: 'active' }>(
      `/api/owner/catalog/${kind}/${encodeURIComponent(id)}/restore`,
      { method: 'POST' }
    ),

  permanentDeleteCatalogItem: (kind: 'border' | 'gift', id: string) =>
    apiFetch<{ ok: boolean; kind: 'border' | 'gift'; id: string; state: 'deleted' }>(
      `/api/owner/catalog/${kind}/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  deleteCatalogItemPermanently: (kind: 'border' | 'gift', id: string) =>
    apiFetch<{ ok: boolean; kind: 'border' | 'gift'; id: string; state: 'deleted' }>(
      `/api/owner/catalog/${kind}/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  getPlayerGifts: (playerId: string) =>
    apiFetch<{
      receivedCount: number;
      summaryByGift: Record<string, number>;
      recentGifts: import('../types').GiftRecord[];
      giftOrder?: string[];
      bagCounts?: Record<string, number>;
      bagItems?: Array<{
        id: string;
        gift_id: string;
        created_at: string;
        is_pinned?: boolean;
        pinned_at?: string | null;
      }>;
    }>(`/api/players/${encodeURIComponent(playerId)}/gifts`, { cache: 'no-store' }),

  reorderGifts: (orderedIds: string[]) =>
    apiFetch<{ ok: boolean; giftOrder: string[] }>('/api/gifts/reorder', {
      method: 'POST',
      body: JSON.stringify({ ordered_ids: orderedIds }),
    }),

  pinGift: (gift_record_id: string, unpin?: boolean) =>
    apiFetch<{ ok: boolean; is_pinned: boolean; pinned_at: string | null }>('/api/gifts/pin', {
      method: 'POST',
      body: JSON.stringify({ gift_record_id, ...(unpin ? { unpin: true } : {}) }),
    }),

  deleteGift: (gift_record_id: string) =>
    apiFetch<{ ok: boolean; deletedId: string }>(`/api/gifts/${encodeURIComponent(gift_record_id)}`, {
      method: 'DELETE',
    }),

  buyGift: (gift_id: string, quantity = 1) =>
    apiFetch<{
      ok: boolean;
      gift: import('../types').GiftItem;
      quantity: number;
      coins: number;
      bagCounts: Record<string, number>;
    }>('/api/gifts/buy', {
      method: 'POST',
      body: JSON.stringify({ gift_id, quantity }),
    }),

  sendGift: (payload: {
    to_player_id?: string;
    to_username?: string;
    gift_id: string;
    buy_for_friend?: boolean;
    note?: string;
    nobar_room_id?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      gift: import('../types').GiftItem;
      usedFromBag: boolean;
      senderCoins: number;
      bagCounts: Record<string, number>;
      recipient: Player;
      record: import('../types').GiftRecord;
    }>('/api/gifts/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNobarRooms: () =>
    apiFetch<{ rooms: NobarRoom[]; server_now_ms: number }>('/api/nobar/rooms', {
      cache: 'no-store',
    }),

  createNobarRoom: (payload: {
    title: string;
    youtube_url: string;
    visibility: NobarVisibility;
  }) =>
    apiFetch<{ room: NobarRoom; messages: NobarChatMessage[]; server_now_ms: number }>(
      '/api/nobar/rooms',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  joinNobarRoomByCode: (code: string) =>
    apiFetch<{ room: NobarRoom; messages: NobarChatMessage[]; server_now_ms: number }>(
      '/api/nobar/rooms/join-code',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      }
    ),

  getNobarRoom: (roomId: string, hb = false) =>
    apiFetch<{ room: NobarRoom; messages: NobarChatMessage[]; server_now_ms: number }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}${hb ? '?hb=1' : ''}`,
      { cache: 'no-store' }
    ),

  joinNobarRoom: (roomId: string, code?: string) =>
    apiFetch<{ room: NobarRoom; messages: NobarChatMessage[]; server_now_ms: number }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}/join`,
      {
        method: 'POST',
        body: JSON.stringify(code ? { code } : {}),
      }
    ),

  leaveNobarRoom: (roomId: string) =>
    apiFetch<{ ok: boolean }>(`/api/nobar/rooms/${encodeURIComponent(roomId)}/leave`, {
      method: 'POST',
    }),

  controlNobarRoom: (
    roomId: string,
    payload: {
      action: 'play' | 'pause' | 'seek' | 'rate' | 'change_video' | 'visibility';
      position_sec?: number;
      playback_state?: 'playing' | 'paused';
      playback_rate?: number;
      youtube_url?: string;
      title?: string;
      visibility?: NobarVisibility;
    }
  ) =>
    apiFetch<{ ok: boolean; room: NobarRoom; server_now_ms: number }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}/control`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteNobarRoom: (roomId: string) =>
    apiFetch<{ ok: boolean }>(`/api/nobar/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
    }),

  sendNobarMessage: (
    roomId: string,
    text: string,
    reply_to_id?: string | null,
    sticker?: {
      sticker_url: string;
      sticker_id?: string | null;
      sticker_name?: string | null;
      sticker_category?: string | null;
      sticker_creator?: string | null;
    } | null
  ) =>
    apiFetch<{ message: NobarChatMessage }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({
          text,
          reply_to_id: reply_to_id || null,
          ...(sticker || {}),
        }),
      }
    ),

  deleteNobarMessage: (roomId: string, msgId: string) =>
    apiFetch<{ ok: boolean; message_id: string }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(msgId)}`,
      { method: 'DELETE' }
    ),

  reactNobarMessage: (roomId: string, msgId: string, emoji: string) =>
    apiFetch<{ message: NobarChatMessage }>(
      `/api/nobar/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(msgId)}/react`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }
    ),

  getStickers: () =>
    apiFetch<{
      globalStickers: StickerItem[];
      myStickers: StickerItem[];
      savedStickers: StickerItem[];
      globalCategories?: string[];
    }>('/api/stickers', { cache: 'no-store' }),

  createSticker: (payload: { image_url: string; name?: string; emoji?: string }) =>
    apiFetch<{ sticker: StickerItem }>('/api/stickers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSticker: (stickerId: string) =>
    apiFetch<{ ok: boolean }>(`/api/stickers/${encodeURIComponent(stickerId)}`, {
      method: 'DELETE',
    }),

  saveSticker: (payload: {
    image_url: string;
    sticker_id?: string | null;
    name?: string | null;
    emoji?: string | null;
    category?: string | null;
    scope?: 'global' | 'personal';
    created_by_username?: string | null;
  }) =>
    apiFetch<{ ok: boolean; sticker: StickerItem }>('/api/stickers/save', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  unsaveSticker: (imageUrl: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/stickers/save?image_url=${encodeURIComponent(imageUrl)}`,
      { method: 'DELETE' }
    ),

  ownerAddSticker: (payload: {
    image_url: string;
    name?: string;
    emoji?: string;
    category?: string;
  }) =>
    apiFetch<{ sticker: StickerItem }>('/api/owner/stickers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  ownerRenameStickerCategory: (old_category: string, new_category: string) =>
    apiFetch<{ ok: boolean; updated_count: number }>('/api/owner/stickers/category', {
      method: 'PATCH',
      body: JSON.stringify({ old_category, new_category }),
    }),

  ownerDeleteSticker: (stickerId: string) =>
    apiFetch<{ ok: boolean }>(`/api/owner/stickers/${encodeURIComponent(stickerId)}`, {
      method: 'DELETE',
    }),

  exportOwnerBackup: (includeMedia = true) =>
    apiFetch<{
      version: number;
      exported_at: string;
      owner_panel: Record<string, any>;
      tables: Record<string, any[]>;
    }>(`/api/owner/backup-export${includeMedia ? '?include_media=1' : ''}`, { cache: 'no-store' }, 30000),

  importOwnerBackup: (snapshot: { owner_panel?: Record<string, any>; tables: Record<string, any[]> }) =>
    apiFetch<{ ok: boolean; restoredRows: number }>(
      '/api/owner/backup-import',
      {
        method: 'POST',
        body: JSON.stringify(snapshot),
      },
      60000
    ),
};

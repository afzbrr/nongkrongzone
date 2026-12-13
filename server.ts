import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import zlib from 'zlib';
import { spawn } from 'child_process';
import { Readable } from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import { type SupabaseClient } from '@supabase/supabase-js';
import {
  checkpointSqliteDb,
  createSqliteCompatClient,
  getNextUsernameSortOrder,
  getSqliteDb,
  migrateFromSupabaseIfConfigured,
  syncActivePlayerUsernamesToAssets,
  syncSinglePlayerUsernameToAssets,
  syncUploadsAndMediaTable,
} from './src/db/sqliteCompat.ts';

import { fileURLToPath } from 'url';

function resolveCliPortArg(): number | null {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const p = Number(args[i + 1]);
      if (Number.isFinite(p) && p > 0) return p;
    } else if (arg.startsWith('--port=')) {
      const p = Number(arg.slice('--port='.length));
      if (Number.isFinite(p) && p > 0) return p;
    }
  }
  return null;
}

const CLI_PORT_ARG = resolveCliPortArg();
const PORT = CLI_PORT_ARG ?? (Number(process.env.PORT) || 3000);
const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.VERCEL_URL ||
    process.env.NOW_REGION ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.IS_SERVERLESS === 'true'
);
const OWNER_TELEGRAM_ID = 6189849073;
const OWNER_DEFAULT_USERNAME = 'istamina';
const OWNER_NAME = 'Faiz Ganteng';
const OWNER_COINS = 999999999;
const OWNER_BORDER = 'FAIZ_OWNER';
function getTelegramBotToken(): string {
  const raw =
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.BOT_TOKEN ||
    process.env.TG_BOT_TOKEN ||
    process.env.TELEGRAM_TOKEN ||
    '';
  return String(raw).replace(/^['"]|['"]$/g, '').trim();
}
const runtimeSecretSeed = (
  process.env.SESSION_SECRET ||
  getTelegramBotToken() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();
const SESSION_SECRET = runtimeSecretSeed
  ? crypto.createHmac('sha256', runtimeSecretSeed).update('nongkrong-zone-session-v1').digest('hex')
  : crypto.randomBytes(32).toString('hex');

const telegramAvatarMemoryCache = new Map<string, string>();
const telegramHasUsernameCache = new Map<string, boolean>();
const REQUIRED_CHANNEL_USERNAME = '@infonongkrongzone';
const REQUIRED_CHANNEL_URL = 'https://t.me/infonongkrongzone';
const channelMemberCache = new Map<number, { ts: number; joined: boolean; status: string }>();
const gateStatusCache = new Map<string, { ts: number; ok: boolean }>();
let bordersCatalogCache: { ts: number; rows: any[] } | null = null;
let catalogStateCache: { ts: number; states: Map<string, 'archived' | 'deleted'> } | null = null;
let globalStickersCache: { ts: number; stickers: any[] } | null = null;
const playerSongCache = new Map<
  string,
  { ts: number; song: { song_title: string; song_artist: string; song_url: string; song_cover_url: string | null } | null }
>();
let ownerRowCache: { ts: number; row: any | null } | null = null;
const playerAuthRowCache = new Map<string, { ts: number; row: any }>();
const blockedSetCache = new Map<
  string,
  { ts: number; data: { blockedByMe: Set<string>; blockedMe: Set<string>; anyBlocked: Set<string> } }
>();
let homeFeedRawCache: {
  ts: number;
  basePosts: any[];
  viewersByPost: Map<string, Set<string>>;
  likersByPost: Map<string, Set<string>>;
} | null = null;
let storiesRawCache: {
  ts: number;
  stories: any[];
  viewersByStory: Map<string, Set<string>>;
} | null = null;

function invalidatePlayerAuthCache(playerId?: string | null) {
  if (playerId) {
    playerAuthRowCache.delete(String(playerId));
  } else {
    playerAuthRowCache.clear();
  }
}
function invalidateCatalogStateCache() {
  catalogStateCache = null;
  bordersCatalogCache = null;
}
function invalidateGlobalStickersCache() {
  globalStickersCache = null;
}
function invalidateFeedCache() {
  homeFeedRawCache = null;
}
function invalidateStoriesCache() {
  storiesRawCache = null;
}
function invalidateBlockedCache(a?: string | null, b?: string | null) {
  if (a) blockedSetCache.delete(String(a));
  if (b) blockedSetCache.delete(String(b));
  if (!a && !b) blockedSetCache.clear();
}

const schemaCaps = {
  checked: false,
  hasTelegramAvatarCol: false,
  hasProfilesTable: false,
  hasPostViewsTable: false,
  // posts columns
  postsPlayerId: true,
  postsTelegramId: false,
  postsUsername: false,
  postsFullName: false,
  postsAvatarUrl: false,
  postsMediaUrl: false,
  postsMediaUrls: true,
  postsLikes: false,
  postsLikesCount: true,
  postsCommentsCount: true,
  postsViewsCount: false,
  postsIsDeleted: true,
  postsTaggedUsernames: true,
  postsOriginalPostId: true,
  // post_likes columns
  likesId: true,
  likesPlayerId: true,
  likesTelegramId: false,
  // post_comments columns
  commentsPlayerId: true,
  commentsTelegramId: false,
  commentsUsername: false,
  commentsFullName: false,
  commentsAvatarUrl: false,
  commentsText: true,
  commentsComment: false,
  commentsParentId: true,
  commentsIsDeleted: true,
  commentsLikesCount: true,
  // stories columns
  storiesPlayerId: true,
  storiesTelegramId: false,
  storiesUsername: false,
  storiesFullName: false,
  storiesAvatarUrl: false,
  storiesText: false,
  storiesCaption: true,
  storiesBgColor: false,
  storiesDurationHours: false,
  storiesIsDeleted: true,
  storiesSongTitle: true,
};

let schemaCapsPromise: Promise<typeof schemaCaps> | null = null;
let authCapsChecked = false;
let authCapsPromise: Promise<void> | null = null;

function isColumnMissingError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    /column .* does not exist|Could not find the .* column/i.test(msg)
  );
}

async function detectAuthSchemaCaps(sb: SupabaseClient) {
  if (schemaCaps.checked || authCapsChecked) return schemaCaps;
  if (authCapsPromise) {
    await authCapsPromise;
    return schemaCaps;
  }
  authCapsPromise = (async () => {
    let anyTimedOut = false;
    try {
      const quickColProbe = (table: string, col: string, fallback = true) =>
        Promise.race([
          sb.from(table).select(col).limit(1).then(
            (r) => {
              if (!r.error) return true;
              if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
              return fallback;
            },
            () => fallback
          ),
          new Promise<boolean>((resolve) =>
            setTimeout(() => {
              anyTimedOut = true;
              resolve(fallback);
            }, 3500)
          ),
        ]);
      const quickTableProbe = (table: string, fallback = true) =>
        Promise.race([
          sb.from(table).select('id').limit(1).then(
            (r) => {
              if (!r.error) return true;
              if (isMissingRelationError(r.error)) return false;
              return fallback;
            },
            () => fallback
          ),
          new Promise<boolean>((resolve) =>
            setTimeout(() => {
              anyTimedOut = true;
              resolve(fallback);
            }, 3500)
          ),
        ]);
      const [hasTgAv, hasProf] = await Promise.all([
        quickColProbe('players', 'telegram_avatar_url', false),
        quickTableProbe('profiles', false),
      ]);
      schemaCaps.hasTelegramAvatarCol = hasTgAv;
      schemaCaps.hasProfilesTable = hasProf;
      if (!anyTimedOut) {
        authCapsChecked = true;
      }
    } catch {
      // keep defaults
    } finally {
      authCapsPromise = null;
    }
  })();
  await authCapsPromise;
  return schemaCaps;
}

async function detectSchemaCaps(sb: SupabaseClient) {
  if (schemaCaps.checked) return schemaCaps;
  if (schemaCapsPromise) return schemaCapsPromise;
  schemaCapsPromise = (async () => {
    let coreOk = true;
    try {
      const fetchRowKeys = (table: string) =>
        Promise.race([
          sb
            .from(table)
            .select('*')
            .limit(1)
            .then(
              (r) => ({
                ok: !r.error,
                timedOut: false,
                missingTable: isMissingRelationError(r.error),
                keys: !r.error && r.data?.[0] ? new Set(Object.keys(r.data[0])) : null,
              }),
              () => ({ ok: false, timedOut: false, missingTable: false, keys: null as Set<string> | null })
            ),
          new Promise<{ ok: boolean; timedOut: boolean; missingTable: boolean; keys: Set<string> | null }>((resolve) =>
            setTimeout(() => resolve({ ok: false, timedOut: true, missingTable: false, keys: null }), 3500)
          ),
        ]);

      const colProbe = (table: string, col: string, fallback = true) =>
        Promise.race([
          sb.from(table).select(col).limit(1).then(
            (r) => {
              if (!r.error) return true;
              if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
              return fallback;
            },
            () => fallback
          ),
          new Promise<boolean>((resolve) =>
            setTimeout(() => {
              coreOk = false;
              resolve(fallback);
            }, 3500)
          ),
        ]);

      const [playersRow, profilesRow, postsRow, likesRow, commentsRow, storiesRow, postViewsRow] = await Promise.all([
        fetchRowKeys('players'),
        fetchRowKeys('profiles'),
        fetchRowKeys('posts'),
        fetchRowKeys('post_likes'),
        fetchRowKeys('post_comments'),
        fetchRowKeys('stories'),
        fetchRowKeys('post_views'),
      ]);

      if (playersRow.timedOut || postsRow.timedOut || commentsRow.timedOut || storiesRow.timedOut) {
        coreOk = false;
      }

      if (!profilesRow.timedOut) {
        schemaCaps.hasProfilesTable = profilesRow.ok;
      }
      if (!postViewsRow.timedOut) {
        schemaCaps.hasPostViewsTable = postViewsRow.ok;
      }
      if (playersRow.keys) {
        schemaCaps.hasTelegramAvatarCol = playersRow.keys.has('telegram_avatar_url');
      } else if (playersRow.ok) {
        schemaCaps.hasTelegramAvatarCol = await colProbe('players', 'telegram_avatar_url', false);
      }

      if (postsRow.keys) {
        const k = postsRow.keys;
        schemaCaps.postsPlayerId = k.has('player_id');
        schemaCaps.postsTelegramId = k.has('telegram_id');
        schemaCaps.postsUsername = k.has('username');
        schemaCaps.postsFullName = k.has('full_name');
        schemaCaps.postsAvatarUrl = k.has('avatar_url');
        schemaCaps.postsMediaUrl = k.has('media_url');
        schemaCaps.postsMediaUrls = k.has('media_urls');
        schemaCaps.postsLikes = k.has('likes');
        schemaCaps.postsLikesCount = k.has('likes_count');
        schemaCaps.postsCommentsCount = k.has('comments_count');
        schemaCaps.postsViewsCount = k.has('views_count');
        schemaCaps.postsIsDeleted = k.has('is_deleted');
        schemaCaps.postsTaggedUsernames = k.has('tagged_usernames');
        schemaCaps.postsOriginalPostId = k.has('original_post_id');
      } else if (postsRow.ok) {
        const [pPid, pMUrls, pLikesC, pCommsC, pViewsC, pIsDel, pTag, pOrig] = await Promise.all([
          colProbe('posts', 'player_id', true),
          colProbe('posts', 'media_urls', true),
          colProbe('posts', 'likes_count', true),
          colProbe('posts', 'comments_count', true),
          colProbe('posts', 'views_count', true),
          colProbe('posts', 'is_deleted', true),
          colProbe('posts', 'tagged_usernames', true),
          colProbe('posts', 'original_post_id', true),
        ]);
        schemaCaps.postsPlayerId = pPid;
        schemaCaps.postsMediaUrls = pMUrls;
        schemaCaps.postsLikesCount = pLikesC;
        schemaCaps.postsCommentsCount = pCommsC;
        schemaCaps.postsViewsCount = pViewsC;
        schemaCaps.postsIsDeleted = pIsDel;
        schemaCaps.postsTaggedUsernames = pTag;
        schemaCaps.postsOriginalPostId = pOrig;
      }

      if (likesRow.keys) {
        const k = likesRow.keys;
        schemaCaps.likesId = k.has('id');
        schemaCaps.likesPlayerId = k.has('player_id');
        schemaCaps.likesTelegramId = k.has('telegram_id');
      } else if (likesRow.ok) {
        const [lId, lPid, lTgId] = await Promise.all([
          colProbe('post_likes', 'id', true),
          colProbe('post_likes', 'player_id', true),
          colProbe('post_likes', 'telegram_id', true),
        ]);
        schemaCaps.likesId = lId;
        schemaCaps.likesPlayerId = lPid;
        schemaCaps.likesTelegramId = lTgId;
      }

      if (commentsRow.keys) {
        const k = commentsRow.keys;
        schemaCaps.commentsPlayerId = k.has('player_id');
        schemaCaps.commentsTelegramId = k.has('telegram_id');
        schemaCaps.commentsUsername = k.has('username');
        schemaCaps.commentsFullName = k.has('full_name');
        schemaCaps.commentsAvatarUrl = k.has('avatar_url');
        schemaCaps.commentsText = k.has('text');
        schemaCaps.commentsComment = k.has('comment');
        schemaCaps.commentsParentId = k.has('parent_comment_id');
        schemaCaps.commentsIsDeleted = k.has('is_deleted');
        schemaCaps.commentsLikesCount = k.has('likes_count');
      } else if (commentsRow.ok) {
        const [cPid, cText, cParent, cIsDel, cLikesC] = await Promise.all([
          colProbe('post_comments', 'player_id', true),
          colProbe('post_comments', 'text', true),
          colProbe('post_comments', 'parent_comment_id', true),
          colProbe('post_comments', 'is_deleted', true),
          colProbe('post_comments', 'likes_count', true),
        ]);
        schemaCaps.commentsPlayerId = cPid;
        schemaCaps.commentsText = cText;
        schemaCaps.commentsParentId = cParent;
        schemaCaps.commentsIsDeleted = cIsDel;
        schemaCaps.commentsLikesCount = cLikesC;
      }

      if (storiesRow.keys) {
        const k = storiesRow.keys;
        schemaCaps.storiesPlayerId = k.has('player_id');
        schemaCaps.storiesTelegramId = k.has('telegram_id');
        schemaCaps.storiesUsername = k.has('username');
        schemaCaps.storiesFullName = k.has('full_name');
        schemaCaps.storiesAvatarUrl = k.has('avatar_url');
        schemaCaps.storiesText = k.has('text');
        schemaCaps.storiesCaption = k.has('caption');
        schemaCaps.storiesBgColor = k.has('bg_color');
        schemaCaps.storiesDurationHours = k.has('duration_hours');
        schemaCaps.storiesIsDeleted = k.has('is_deleted');
        schemaCaps.storiesSongTitle = k.has('song_title');
      } else if (storiesRow.ok) {
        const [sPid, sCap, sIsDel, sSong] = await Promise.all([
          colProbe('stories', 'player_id', true),
          colProbe('stories', 'caption', true),
          colProbe('stories', 'is_deleted', true),
          colProbe('stories', 'song_title', true),
        ]);
        schemaCaps.storiesPlayerId = sPid;
        schemaCaps.storiesCaption = sCap;
        schemaCaps.storiesIsDeleted = sIsDel;
        schemaCaps.storiesSongTitle = sSong;
      }

      // Always keep critical relational player_id caps enabled (never drop player_id)
      schemaCaps.postsPlayerId = true;
      schemaCaps.commentsPlayerId = true;
      schemaCaps.storiesPlayerId = true;

      if (coreOk) {
        authCapsChecked = true;
        schemaCaps.checked = true;
      }
    } catch {
      // keep safe defaults
    } finally {
      schemaCapsPromise = null;
    }
    return schemaCaps;
  })();
  return schemaCapsPromise;
}

function isOwnerByTelegramId(telegramId: unknown): boolean {
  return Number(telegramId) === OWNER_TELEGRAM_ID;
}

function isUnlimitedOwner(row: any): boolean {
  if (!row) return false;
  return Boolean(
    isOwnerByTelegramId(row.telegram_id) ||
      row.is_owner === true ||
      String(row.role || '').trim().toLowerCase() === 'owner'
  );
}

function resolveRowBalance(row: any): number {
  if (!row) return 0;
  if (isUnlimitedOwner(row)) return OWNER_COINS;
  const hasBal = row.balance !== undefined && row.balance !== null;
  const hasCoins = row.coins !== undefined && row.coins !== null;
  if (hasBal && hasCoins) {
    const b = Number(row.balance || 0);
    const c = Number(row.coins || 0);
    return b === 0 && c > 0 ? c : b;
  }
  return Number(hasBal ? row.balance : row.coins || 0);
}

function formatCoinsId(val: number): string {
  return Math.trunc(val).toLocaleString('id-ID');
}

function getWibTodayStartIso(): string {
  const now = new Date();
  const wibStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }); // YYYY-MM-DD
  return new Date(`${wibStr}T00:00:00+07:00`).toISOString();
}

async function updatePlayerCoinsAndBalance(
  sb: SupabaseClient,
  playerId: string,
  nextAmount: number,
  extraUpdates: Record<string, any> = {}
) {
  const safeVal = Math.max(0, Math.trunc(nextAmount));
  const payload = { ...extraUpdates, coins: safeVal, balance: safeVal };
  let { data, error } = await sb
    .from('players')
    .update(payload)
    .eq('id', playerId)
    .select('*')
    .maybeSingle();

  if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
    const fallbackPayload = { ...extraUpdates, coins: safeVal };
    const retry = await sb
      .from('players')
      .update(fallbackPayload)
      .eq('id', playerId)
      .select('*')
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }
  if (error) throw error;
  invalidatePlayerAuthCache(playerId);
  return data;
}

async function insertNotificationSafe(
  sb: SupabaseClient,
  opts: {
    toPlayerId: string;
    fromPlayerId?: string | null;
    type?: string;
    title: string;
    message?: string | null;
    postId?: string | null;
  }
) {
  const payloads: Array<Record<string, any>> = [
    {
      user_id: opts.toPlayerId,
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: opts.type || 'transfer',
      title: opts.title,
      message: opts.message ?? opts.title,
      post_id: opts.postId ?? null,
      is_read: false,
    },
    {
      user_id: opts.toPlayerId,
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: 'transfer',
      title: opts.title,
      message: opts.message ?? opts.title,
      post_id: opts.postId ?? null,
      is_read: false,
    },
    {
      user_id: opts.toPlayerId,
      title: opts.title,
      message: opts.message ?? opts.title,
      is_read: false,
    },
    {
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: 'transfer',
      title: opts.message || opts.title,
      post_id: opts.postId ?? null,
      is_read: false,
    },
  ];

  for (const payload of payloads) {
    const { data, error } = await sb.from('notifications').insert(payload).select('*').maybeSingle();
    if (!error && data) return data;
    const msg = String(error?.message || '');
    if (!/column|schema cache|PGRST204|null value|check constraint|violates|23514|enum|invalid input/i.test(msg)) {
      console.warn('[notifications] Insert warning:', msg);
      return null;
    }
  }
  return null;
}

async function notifyOwnerGiveawayClaim(
  sb: SupabaseClient,
  opts: {
    ownerPlayerRow: any | null;
    giveawayCreatedBy?: string | null;
    claimer: any;
    title: string;
    message: string;
  }
) {
  const targetOwnerIds = new Set<string>();
  if (opts.ownerPlayerRow?.id && isUuid(opts.ownerPlayerRow.id)) {
    targetOwnerIds.add(String(opts.ownerPlayerRow.id));
  }
  if (opts.giveawayCreatedBy && isUuid(opts.giveawayCreatedBy)) {
    targetOwnerIds.add(String(opts.giveawayCreatedBy));
  }
  try {
    const { data: ownerRows } = await sb
      .from('players')
      .select('id')
      .or('is_owner.eq.true,role.eq.owner')
      .limit(10);
    for (const r of ownerRows || []) {
      if (r?.id && isUuid(r.id)) {
        targetOwnerIds.add(String(r.id));
      }
    }
  } catch {
    // non-fatal owner lookup
  }

  const compactClaimer = compactPlayerForClient(normalizePlayer(opts.claimer));
  const claimerId = String(opts.claimer?.id || '');
  const tasks: Promise<void>[] = [];
  for (const ownerId of targetOwnerIds) {
    if (!ownerId || ownerId === claimerId) continue;
    tasks.push(
      insertNotificationSafe(sb, {
        toPlayerId: ownerId,
        fromPlayerId: claimerId || null,
        type: 'giveaway_claim',
        title: opts.title,
        message: opts.message,
      })
        .catch(() => null)
        .then((ownerNotif) => {
          const payload = ownerNotif
            ? {
                ...ownerNotif,
                type: 'giveaway_claim',
                title: ownerNotif.title || opts.title,
                message: ownerNotif.message || opts.message,
                from_player: compactClaimer,
              }
            : {
                id: crypto.randomUUID(),
                user_id: ownerId,
                to_player_id: ownerId,
                from_player_id: claimerId || null,
                type: 'giveaway_claim',
                title: opts.title,
                message: opts.message,
                is_read: false,
                created_at: new Date().toISOString(),
                from_player: compactClaimer,
              };
          broadcastToPlayer(ownerId, 'notification:new', payload);
        })
    );
  }
  await Promise.allSettled(tasks);
}

async function recordTransferTransaction(
  sb: SupabaseClient,
  opts: {
    senderId: string;
    recipientId: string;
    amount: number;
    senderUsername: string;
    recipientUsername: string;
    txType?: string;
    note?: string;
  }
): Promise<boolean> {
  const txType = opts.txType || 'transfer';
  const noteText = opts.note || `Transfer ke @${opts.recipientUsername}`;
  const payloads: Array<Record<string, any>> = [
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      tx_type: txType,
      note: noteText,
    },
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText,
    },
    {
      from_player_id: opts.senderId,
      to_player_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText,
    },
  ];

  for (const payload of payloads) {
    const { error } = await sb.from('transactions').insert(payload);
    if (!error) return true;
    const msg = String(error.message || '');
    if (/relation .*transactions.* does not exist|Could not find the table/i.test(msg)) {
      console.warn('[transactions] Table `transactions` not found in Supabase:', msg);
      return false;
    }
    if (!/column|schema cache|PGRST204/i.test(msg)) {
      console.warn('[transactions] Insert warning:', msg);
      return false;
    }
  }
  return false;
}

const OWNER_PANEL_DATA_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'nz-data')
  : path.resolve(process.cwd(), 'data');
const OWNER_PANEL_STORE_PATH = path.resolve(OWNER_PANEL_DATA_DIR, 'owner-panel.json');

interface BroadcastRow {
  id: string;
  title: string;
  message: string;
  scheduled_at: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

interface GiveawayRow {
  id: string;
  amount_per_user: number;
  max_winners: number;
  claimed_count: number;
  scheduled_at: string;
  status: string;
  created_by: string | null;
  created_at: string;
}

interface GiveawayClaimRow {
  id: string;
  giveaway_id: string;
  user_id: string;
  amount: number;
  claimed_at: string;
}

interface OwnerPanelFallbackData {
  broadcasts: BroadcastRow[];
  giveaways: GiveawayRow[];
  claims: GiveawayClaimRow[];
  borderMeta?: Record<string, string>;
  giftMeta?: Record<string, string>;
}

function isMissingRelationError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /relation .* does not exist|Could not find the table/i.test(msg)
  );
}

function readOwnerPanelFallback(): OwnerPanelFallbackData {
  const empty: OwnerPanelFallbackData = { broadcasts: [], giveaways: [], claims: [], borderMeta: {}, giftMeta: {} };
  try {
    if (fs.existsSync(OWNER_PANEL_STORE_PATH)) {
      const raw = fs.readFileSync(OWNER_PANEL_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      const hasFileData =
        (Array.isArray(parsed?.broadcasts) && parsed.broadcasts.length > 0) ||
        (Array.isArray(parsed?.giveaways) && parsed.giveaways.length > 0) ||
        (Array.isArray(parsed?.claims) && parsed.claims.length > 0) ||
        (parsed?.borderMeta && Object.keys(parsed.borderMeta).length > 0) ||
        (parsed?.giftMeta && Object.keys(parsed.giftMeta).length > 0);
      if (hasFileData) {
        return {
          broadcasts: Array.isArray(parsed?.broadcasts) ? parsed.broadcasts : [],
          giveaways: Array.isArray(parsed?.giveaways) ? parsed.giveaways : [],
          claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
          borderMeta:
            parsed?.borderMeta && typeof parsed.borderMeta === 'object' ? parsed.borderMeta : {},
          giftMeta:
            parsed?.giftMeta && typeof parsed.giftMeta === 'object' ? parsed.giftMeta : {},
        };
      }
    }
    const db = getSqliteDb();
    const metaRow = db
      .prepare('SELECT value FROM app_meta WHERE key = ? LIMIT 1')
      .get('owner_panel_state_v1') as { value?: string } | undefined;
    if (metaRow?.value) {
      const parsed = JSON.parse(metaRow.value);
      return {
        broadcasts: Array.isArray(parsed?.broadcasts) ? parsed.broadcasts : [],
        giveaways: Array.isArray(parsed?.giveaways) ? parsed.giveaways : [],
        claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
        borderMeta:
          parsed?.borderMeta && typeof parsed.borderMeta === 'object' ? parsed.borderMeta : {},
        giftMeta:
          parsed?.giftMeta && typeof parsed.giftMeta === 'object' ? parsed.giftMeta : {},
      };
    }
    return empty;
  } catch {
    return empty;
  }
}

function writeOwnerPanelFallback(data: OwnerPanelFallbackData) {
  const serialized = JSON.stringify(data, null, 2);
  try {
    fs.mkdirSync(OWNER_PANEL_DATA_DIR, { recursive: true });
    const tmpPath = `${OWNER_PANEL_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, OWNER_PANEL_STORE_PATH);
  } catch {
    // Non-fatal on read-only serverless filesystems
  }
  try {
    const db = getSqliteDb();
    db.prepare('INSERT OR REPLACE INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)').run(
      'owner_panel_state_v1',
      serialized,
      new Date().toISOString()
    );
  } catch {
    // ignore sqlite fallback mirror error
  }
}

const dropLockQueues = new Map<string, Promise<any>>();
function withDropLock<T>(dropId: string, fn: () => Promise<T>): Promise<T> {
  const prev = dropLockQueues.get(dropId) || Promise.resolve();
  const next = prev.then(fn, fn);
  dropLockQueues.set(
    dropId,
    next.catch(() => {})
  );
  return next;
}

function isMissingLocalUpload(url: unknown): boolean {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return false;
  const filename = path.basename(url);
  if (!filename) return true;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return true;
  if (fs.existsSync(resolved)) return false;
  try {
    const db = getSqliteDb();
    const row = db
      .prepare('SELECT id FROM media WHERE filename = ? OR id = ? LIMIT 1')
      .get(filename, filename) as { id?: string } | undefined;
    if (row?.id) return false;
  } catch {
    // ignore media lookup failure
  }
  return true;
}

function isValidRealTelegramPlayerRow(row: any): boolean {
  if (!row || !isUuid(row.id)) return false;
  if (isLegacyDuplicateOwnerRow(row)) return false;
  const tgId = row.telegram_id !== null && row.telegram_id !== undefined ? Number(row.telegram_id) : null;
  const isWebAccount = row.auth_source === 'web' || tgId === null || (Number.isSafeInteger(tgId) && tgId > 0);
  if (!isWebAccount) return false;
  if (tgId !== null && (!Number.isSafeInteger(tgId) || tgId <= 0)) return false;
  const username = String(row.username || '').trim().toLowerCase();
  const displayName = String(row.full_name || row.name || '').trim().toLowerCase();
  if (!username || username === 'user' || username === '-' || username === 'guest') return false;
  if (
    !displayName ||
    displayName === 'pengguna' ||
    displayName === 'user' ||
    displayName === 'guest' ||
    displayName === 'anonymous' ||
    displayName === 'anonim'
  ) {
    return false;
  }
  return true;
}

function normalizePlayer(row: any): any {
  if (!row) return row;
  const isOwner = isUnlimitedOwner(row);
  const fullName = String(row.full_name || row.name || row.username || '').trim();
  const rawTgAvatar =
    row.telegram_avatar_url !== undefined
      ? row.telegram_avatar_url
      : telegramAvatarMemoryCache.get(String(row.id)) ?? null;
  const tgAvatar = isMissingLocalUpload(rawTgAvatar) ? null : rawTgAvatar;
  if (tgAvatar && row.id) {
    telegramAvatarMemoryCache.set(String(row.id), tgAvatar);
  }
  const cleanAvatarUrl = isMissingLocalUpload(row.avatar_url) ? tgAvatar || null : row.avatar_url;
  const cachedHasTgUsername = row.id ? telegramHasUsernameCache.get(String(row.id)) : undefined;
  const hasTelegramUsername =
    cachedHasTgUsername !== undefined
      ? cachedHasTgUsername
      : isOwner
        ? true
        : !/^tg_\d+/.test(String(row.username || ''));
  const resolvedBalance = resolveRowBalance(row);
  return {
    ...row,
    avatar_url: cleanAvatarUrl,
    name: fullName,
    full_name: fullName,
    telegram_avatar_url: tgAvatar,
    is_owner: isOwner,
    role: isOwner ? 'owner' : String(row.role || 'user'),
    has_telegram_username: hasTelegramUsername,
    coins: resolvedBalance,
    balance: resolvedBalance,
  };
}

function compactHash(input: string): string {
  return crypto.createHash('sha1').update(input).digest('hex').slice(0, 10);
}

function toCompactMediaRef(rawUrl: unknown, fallbackPath: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:') && trimmed.length > 1024) {
    return `${fallbackPath}?v=${trimmed.length}_${compactHash(trimmed.slice(0, 256) + trimmed.slice(-128))}`;
  }
  return trimmed;
}

function parseDataUrlBuffer(dataUrl: unknown): { mime: string; buffer: Buffer } | null {
  if (typeof dataUrl !== 'string') return null;
  const trimmed = dataUrl.trim();
  const match = trimmed.match(/^data:([^;,]+)(?:;[^,]+)*;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const mime = match[1].trim().toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buffer.byteLength === 0) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}

function compactPlayerForClient(player: any, opts?: { includePrivate?: boolean }): any {
  if (!player) return player;
  const compactAvatar = isUuid(player.id)
    ? toCompactMediaRef(player.avatar_url, `/api/media/avatar/${player.id}`)
    : player.avatar_url || null;
  if (opts?.includePrivate) {
    const { telegram_avatar_url: _omitTgAv, ...rest } = player;
    return {
      ...rest,
      avatar_url: compactAvatar,
    };
  }
  return {
    id: player.id,
    telegram_id: player.telegram_id ?? null,
    auth_source: player.auth_source || (player.telegram_id ? 'telegram' : 'web'),
    name: player.name,
    full_name: player.full_name || player.name,
    username: player.username,
    avatar_url: compactAvatar,
    bio: player.bio || '',
    coins: player.coins ?? 0,
    balance: player.balance ?? player.coins ?? 0,
    role: player.role || (player.is_owner ? 'owner' : 'user'),
    is_owner: Boolean(player.is_owner),
    is_banned: Boolean(player.is_banned),
    border_id: player.border_id ?? null,
    created_at: player.created_at,
    has_telegram_username: player.has_telegram_username,
    ...(player.is_online !== undefined ? { is_online: player.is_online } : {}),
    ...(player.last_seen_at !== undefined ? { last_seen_at: player.last_seen_at } : {}),
    ...(player.show_online_status !== undefined ? { show_online_status: player.show_online_status } : {}),
    ...(player.online_status_hidden !== undefined ? { online_status_hidden: player.online_status_hidden } : {}),
    ...(player.followers_count !== undefined ? { followers_count: player.followers_count } : {}),
    ...(player.following_count !== undefined ? { following_count: player.following_count } : {}),
    ...(player.posts_count !== undefined ? { posts_count: player.posts_count } : {}),
    ...(player.is_following !== undefined ? { is_following: player.is_following } : {}),
    ...(player.follows_me !== undefined ? { follows_me: player.follows_me } : {}),
    ...(player.is_blocked_by_me !== undefined ? { is_blocked_by_me: player.is_blocked_by_me } : {}),
    ...(player.has_blocked_me !== undefined ? { has_blocked_me: player.has_blocked_me } : {}),
    ...(player.follows_owner !== undefined ? { follows_owner: player.follows_owner } : {}),
    ...(player.joined_channel !== undefined ? { joined_channel: player.joined_channel } : {}),
    ...(player.channel_check_reason !== undefined ? { channel_check_reason: player.channel_check_reason } : {}),
    ...(player.channel_check_error !== undefined ? { channel_check_error: player.channel_check_error } : {}),
    ...(player.profile_song !== undefined ? { profile_song: player.profile_song } : {}),
    ...(Array.isArray(player.collectible_usernames)
      ? { collectible_usernames: player.collectible_usernames }
      : {}),
  };
}

const SYNTHETIC_ROCKSTAR_BORDER = {
  id: 'ROCKSTAR',
  name: 'ROCKSTAR GUITAR',
  category: 'Musik',
  price_coins: 4500,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #09090B, #EF4444, #FACC15, #F97316)',
  icon_emoji: '🎸',
};

const SYNTHETIC_ROCKSTAR_PINK_BORDER = {
  id: 'ROCKSTAR_PINK',
  name: 'PINK ROCKSTAR',
  category: 'Musik',
  price_coins: 4500,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #FB7185)',
  icon_emoji: '🎸',
};

const SYNTHETIC_SAKURA_PINK_BORDER = {
  id: 'SAKURA_PINK',
  name: 'SAKURA PINK',
  category: 'Lucu',
  price_coins: 3800,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #FFF1F2, #FBCFE8, #F472B6, #FDA4AF, #FFF1F2)',
  icon_emoji: '🌸',
};

const SYNTHETIC_KUCING_PITA_PINK_BORDER = {
  id: 'KUCING_PITA_PINK',
  name: 'KUCING PITA PINK',
  category: 'Lucu',
  price_coins: 3800,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #FDF2F8, #F472B6, #EC4899, #FBCFE8, #F9A8D4)',
  icon_emoji: '🎀',
};

const SYNTHETIC_PETIR_COOL_BORDER = {
  id: 'PETIR_COOL',
  name: 'PETIR STORM',
  category: 'Toko 3D',
  price_coins: 4200,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #090D16, #38BDF8, #00F0FF, #2563EB, #E0F2FE, #090D16)',
  icon_emoji: '⚡',
};

const SYNTHETIC_SAMURAI_COOL_BORDER = {
  id: 'SAMURAI_COOL',
  name: 'SAMURAI SHOGUN',
  category: 'Toko 3D',
  price_coins: 4600,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #09090B, #DC2626, #FACC15, #991B1B, #FDE047, #09090B)',
  icon_emoji: '⚔️',
};

const SYNTHETIC_ELANG_EMAS_BORDER = {
  id: 'ELANG_EMAS',
  name: 'ELANG EMAS',
  category: 'Toko 3D',
  price_coins: 4800,
  is_owner_only: false,
  css_ring: 'conic-gradient(from 0deg, #1C1917, #D4AF37, #FEF08A, #F59E0B, #B45309, #1C1917)',
  icon_emoji: '🦅',
};

function findSyntheticBorderById(borderId: string): any | null {
  const upper = String(borderId || '').trim().toUpperCase();
  if (upper === 'ROCKSTAR') return SYNTHETIC_ROCKSTAR_BORDER;
  if (upper === 'ROCKSTAR_PINK') return SYNTHETIC_ROCKSTAR_PINK_BORDER;
  if (upper === 'SAKURA_PINK') return SYNTHETIC_SAKURA_PINK_BORDER;
  if (upper === 'KUCING_PITA_PINK') return SYNTHETIC_KUCING_PITA_PINK_BORDER;
  if (upper === 'PETIR_COOL') return SYNTHETIC_PETIR_COOL_BORDER;
  if (upper === 'SAMURAI_COOL') return SYNTHETIC_SAMURAI_COOL_BORDER;
  if (upper === 'ELANG_EMAS') return SYNTHETIC_ELANG_EMAS_BORDER;
  return null;
}

async function fetchCatalogStateMap(sb: SupabaseClient): Promise<Map<string, 'archived' | 'deleted'>> {
  if (catalogStateCache && Date.now() - catalogStateCache.ts < 30_000) {
    return catalogStateCache.states;
  }
  const { data: rows } = await sb
    .from('notifications')
    .select('title, message, created_at')
    .eq('type', 'catalog_item_state')
    .order('created_at', { ascending: false })
    .limit(500);
  const states = new Map<string, 'archived' | 'deleted'>();
  for (const r of rows || []) {
    const key = typeof r.title === 'string' ? r.title.trim() : '';
    const val = typeof r.message === 'string' ? r.message.trim() : '';
    if (!key || states.has(key)) continue;
    if (val === 'archived' || val === 'deleted') {
      states.set(key, val);
    }
  }
  catalogStateCache = { ts: Date.now(), states };
  return states;
}

async function setCatalogItemState(
  sb: SupabaseClient,
  ownerId: string,
  kind: 'border' | 'gift',
  itemId: string,
  state: 'archived' | 'deleted'
) {
  const key = `${kind}:${itemId}`;
  await sb.from('notifications').delete().eq('type', 'catalog_item_state').eq('title', key);
  const { error } = await sb.from('notifications').insert({
    user_id: null,
    to_player_id: null,
    from_player_id: ownerId,
    type: 'catalog_item_state',
    title: key,
    message: state,
    post_id: null,
    is_read: true,
  });
  if (error) throw error;
  invalidateCatalogStateCache();
}

async function clearCatalogItemState(sb: SupabaseClient, kind: 'border' | 'gift', itemId: string) {
  const key = `${kind}:${itemId}`;
  await sb.from('notifications').delete().eq('type', 'catalog_item_state').eq('title', key);
  invalidateCatalogStateCache();
}

interface StickerRecord {
  id: string;
  name: string;
  image_url: string;
  emoji: string;
  category: string;
  scope: 'global' | 'personal';
  created_by: string | null;
  created_by_username?: string | null;
  created_at: string;
}

function parseStickerRow(row: any, fallbackScope: 'global' | 'personal' = 'personal'): StickerRecord | null {
  if (!row || typeof row.message !== 'string') return null;
  try {
    const parsed = JSON.parse(row.message);
    const imageUrl = sanitizeUrl(parsed?.image_url);
    if (!imageUrl) return null;
    const id =
      typeof parsed?.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : typeof row.title === 'string' && row.title.trim()
          ? row.title.trim()
          : String(row.id || crypto.randomUUID());
    const resolvedScope: 'global' | 'personal' =
      parsed?.scope === 'global' || fallbackScope === 'global' ? 'global' : 'personal';
    const rawCategory =
      typeof parsed?.category === 'string' && parsed.category.trim()
        ? parsed.category.trim().slice(0, 36)
        : '';
    const category =
      rawCategory || (resolvedScope === 'global' ? 'Stiker Bawaan' : 'Stiker Buatan Kamu');
    return {
      id,
      name:
        typeof parsed?.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 48)
          : 'Stiker',
      image_url: imageUrl,
      emoji:
        typeof parsed?.emoji === 'string' && parsed.emoji.trim()
          ? parsed.emoji.trim().slice(0, 16)
          : '✨',
      category,
      scope: resolvedScope,
      created_by:
        typeof parsed?.created_by === 'string' && parsed.created_by.trim()
          ? parsed.created_by.trim()
          : row.from_player_id || null,
      created_by_username:
        typeof parsed?.created_by_username === 'string' && parsed.created_by_username.trim()
          ? parsed.created_by_username.trim()
          : null,
      created_at:
        typeof parsed?.created_at === 'string' && parsed.created_at
          ? parsed.created_at
          : row.created_at || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function fetchGlobalStickers(sb: SupabaseClient): Promise<StickerRecord[]> {
  if (globalStickersCache && Date.now() - globalStickersCache.ts < 30_000) {
    return globalStickersCache.stickers;
  }
  const { data: rows } = await sb
    .from('notifications')
    .select('id, title, message, from_player_id, created_at')
    .eq('type', 'sticker_global')
    .order('created_at', { ascending: false })
    .limit(300);

  const list: StickerRecord[] = [];
  const seen = new Set<string>();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, 'global');
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    list.push(parsed);
  }
  globalStickersCache = { ts: Date.now(), stickers: list };
  return list;
}

async function fetchUserStickers(sb: SupabaseClient, playerId: string): Promise<StickerRecord[]> {
  const { data: rows } = await sb
    .from('notifications')
    .select('id, title, message, from_player_id, created_at')
    .eq('type', 'sticker_user')
    .eq('from_player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(200);

  const list: StickerRecord[] = [];
  const seen = new Set<string>();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, 'personal');
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    list.push(parsed);
  }
  return list;
}

async function fetchSavedStickers(sb: SupabaseClient, playerId: string): Promise<StickerRecord[]> {
  const { data: rows } = await sb
    .from('notifications')
    .select('id, title, message, from_player_id, created_at')
    .eq('type', 'sticker_saved')
    .eq('from_player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(250);

  const list: StickerRecord[] = [];
  const seenUrls = new Set<string>();
  for (const r of rows || []) {
    const parsed = parseStickerRow(r, 'personal');
    if (!parsed || seenUrls.has(parsed.image_url)) continue;
    seenUrls.add(parsed.image_url);
    list.push(parsed);
  }
  return list;
}

function sanitizeProfileSongPayload(raw: any): {
  song_title: string;
  song_artist: string;
  song_url: string;
  song_cover_url: string | null;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const url = sanitizeUrl(raw.song_url);
  if (!url) return null;
  const title =
    typeof raw.song_title === 'string' && raw.song_title.trim()
      ? raw.song_title.trim().slice(0, 120)
      : 'Lagu Pilihan';
  const artist =
    typeof raw.song_artist === 'string' && raw.song_artist.trim()
      ? raw.song_artist.trim().slice(0, 100)
      : 'Nongkrong Zone';
  const cover = sanitizeUrl(raw.song_cover_url);
  return {
    song_title: title,
    song_artist: artist,
    song_url: url,
    song_cover_url: cover,
  };
}

async function fetchPlayerSong(sb: SupabaseClient, playerId: string) {
  const cached = playerSongCache.get(playerId);
  if (cached && Date.now() - cached.ts < 60_000) {
    return cached.song;
  }
  const { data: row } = await sb
    .from('notifications')
    .select('message, created_at')
    .eq('type', 'player_song')
    .eq('from_player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let parsedSong: ReturnType<typeof sanitizeProfileSongPayload> = null;
  if (row && typeof row.message === 'string') {
    try {
      parsedSong = sanitizeProfileSongPayload(JSON.parse(row.message));
    } catch {
      parsedSong = null;
    }
  }
  playerSongCache.set(playerId, { ts: Date.now(), song: parsedSong });
  return parsedSong;
}

async function getRawBorders(sb: SupabaseClient): Promise<{ data: any[]; error: any }> {
  if (bordersCatalogCache && Date.now() - bordersCatalogCache.ts < 60_000) {
    return { data: bordersCatalogCache.rows, error: null };
  }
  const [res, catalogStates] = await Promise.all([
    sb.from('borders').select('*').order('price_coins', { ascending: true }),
    fetchCatalogStateMap(sb),
  ]);
  let rows = Array.isArray(res.data) ? [...res.data] : [];
  if (!res.error) {
    const ensureSyntheticBorder = async (synth: typeof SYNTHETIC_ROCKSTAR_BORDER) => {
      if (catalogStates.get(`border:${synth.id}`) === 'deleted') {
        return;
      }
      const exists = rows.some(
        (b: any) =>
          String(b?.id || '').toUpperCase() === synth.id ||
          String(b?.name || '').toUpperCase() === synth.name
      );
      if (!exists) {
        try {
          const up = await sb.from('borders').upsert(synth, { onConflict: 'id' }).select('*').maybeSingle();
          if (up.data) {
            rows.push(up.data);
          } else {
            rows.push(synth);
          }
        } catch {
          rows.push(synth);
        }
      }
    };
    await ensureSyntheticBorder(SYNTHETIC_ROCKSTAR_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_ROCKSTAR_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_SAKURA_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_KUCING_PITA_PINK_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_PETIR_COOL_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_SAMURAI_COOL_BORDER);
    await ensureSyntheticBorder(SYNTHETIC_ELANG_EMAS_BORDER);
    bordersCatalogCache = { ts: Date.now(), rows };
  }
  return { data: rows, error: res.error };
}

async function getCachedBorders(sb: SupabaseClient): Promise<{ data: any[]; error: any }> {
  const [rawRes, catalogStates] = await Promise.all([getRawBorders(sb), fetchCatalogStateMap(sb)]);
  const filtered = (rawRes.data || []).filter((b: any) => {
    const bid = String(b?.id || '').trim();
    const st = catalogStates.get(`border:${bid}`);
    return st !== 'archived' && st !== 'deleted';
  });
  return { data: filtered, error: rawRes.error };
}

async function getCachedOwnerRow(sb: SupabaseClient): Promise<any | null> {
  if (ownerRowCache && Date.now() - ownerRowCache.ts < 60_000 && ownerRowCache.row) {
    return ownerRowCache.row;
  }
  const { data: ownerRow } = await sb
    .from('players')
    .select('*')
    .eq('telegram_id', OWNER_TELEGRAM_ID)
    .maybeSingle();
  if (ownerRow) {
    ownerRowCache = { ts: Date.now(), row: ownerRow };
  }
  return ownerRow || null;
}

async function syncProfilesTable(sb: SupabaseClient, playerRow: any) {
  const caps = await detectAuthSchemaCaps(sb);
  if (!caps.hasProfilesTable || !playerRow) return;
  try {
    const norm = normalizePlayer(playerRow);
    await sb.from('profiles').upsert(
      {
        id: norm.id,
        telegram_id: norm.telegram_id,
        username: norm.username,
        full_name: norm.full_name,
        bio: norm.bio || '',
        avatar_url: norm.avatar_url || null,
        telegram_avatar_url: norm.telegram_avatar_url || null,
        is_owner: norm.is_owner,
        coins: norm.coins,
      },
      { onConflict: 'telegram_id' }
    );
  } catch {
    // non-fatal sync
  }
}

function signSessionToken(
  playerId: string,
  hasTgUser?: boolean,
  authMode: 'telegram' | 'web' = 'telegram'
): string {
  const payloadObj: Record<string, unknown> = { pid: playerId, iat: Date.now(), authMode };
  if (typeof hasTgUser === 'boolean') {
    payloadObj.hasTgUser = hasTgUser;
  }
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string
): { pid: string; hasTgUser?: boolean; authMode?: 'telegram' | 'web' } | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!isUuid(decoded?.pid)) return null;
    return {
      pid: decoded.pid,
      hasTgUser: typeof decoded.hasTgUser === 'boolean' ? decoded.hasTgUser : undefined,
      authMode: decoded.authMode === 'web' ? 'web' : 'telegram',
    };
  } catch {
    return null;
  }
}

const SESSION_COOKIE_NAME = 'nz_session';

function parseSessionCookie(req: Request): string | null {
  const raw = req.header('cookie') || '';
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps =
    req.secure ||
    String(req.header('x-forwarded-proto') || '')
      .toLowerCase()
      .includes('https');
  const attrs = isHttps
    ? 'HttpOnly; Path=/; Max-Age=2592000; SameSite=None; Secure; Partitioned'
    : 'HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs}`);
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps =
    req.secure ||
    String(req.header('x-forwarded-proto') || '')
      .toLowerCase()
      .includes('https');
  const attrs = isHttps
    ? 'HttpOnly; Path=/; Max-Age=0; SameSite=None; Secure; Partitioned'
    : 'HttpOnly; Path=/; Max-Age=0; SameSite=Lax';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; ${attrs}`);
}

const RESERVED_USERNAMES = new Set([
  'afz',
  'istamina',
  'admin',
  'administrator',
  'owner',
  'system',
  'guest',
  'user',
  'nongkrongzone',
  'infonongkrongzone',
  'support',
  'official',
  'moderator',
  'bot',
]);

function sanitizeHandleInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .toLowerCase()
    .slice(0, 30);
}

function parseTelegramUserFromInitData(initData: string): any | undefined {
  try {
    const params = new URLSearchParams(initData);
    const rawUser = params.get('user');
    return rawUser ? JSON.parse(rawUser) : undefined;
  } catch {
    return undefined;
  }
}

function verifyTelegramInitData(initData: string, rawBotToken: string): { ok: boolean; user?: any } {
  try {
    const botToken = rawBotToken.replace(/^['"]|['"]$/g, '').trim();
    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    const params = new URLSearchParams(initData);
    const hash = (params.get('hash') || '').trim().toLowerCase();
    if (!hash) return { ok: false };
    const entries: [string, string][] = [];
    params.forEach((value, key) => {
      if (key !== 'hash') entries.push([key, value]);
    });
    entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex').toLowerCase();
    const a = Buffer.from(hash, 'utf8');
    const b = Buffer.from(computedHash, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    return { ok: true, user: parseTelegramUserFromInitData(initData) };
  } catch {
    return { ok: false };
  }
}

const UPLOADS_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'nz-uploads')
  : path.resolve(process.cwd(), 'uploads');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
  // Ignore on read-only environments
}

const tgAvatarFetchCache = new Map<number, { ts: number; url: string | null }>();

async function fetchTelegramAvatarFromBotApi(
  sb: SupabaseClient,
  tgId: number
): Promise<string | null> {
  if (!Number.isSafeInteger(tgId) || tgId <= 0) return null;
  const cached = tgAvatarFetchCache.get(tgId);
  if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
    return cached.url;
  }

  const rawBotToken = getTelegramBotToken();
  if (!/^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken)) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const photosRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getUserProfilePhotos?user_id=${tgId}&limit=1`,
      { signal: controller.signal }
    );
    if (!photosRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const photosData: any = await photosRes.json().catch(() => null);
    const sizes = photosData?.result?.photos?.[0];
    if (!Array.isArray(sizes) || sizes.length === 0) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const bestPhoto = sizes[sizes.length - 1];
    const fileId = bestPhoto?.file_id;
    if (typeof fileId !== 'string' || !fileId) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }

    const fileRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: controller.signal }
    );
    if (!fileRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const fileData: any = await fileRes.json().catch(() => null);
    const filePath = fileData?.result?.file_path;
    if (typeof filePath !== 'string' || !filePath || filePath.includes('..')) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }

    const imgRes = await fetch(
      `https://api.telegram.org/file/bot${rawBotToken}/${filePath.replace(/^\/+/, '')}`,
      { signal: controller.signal }
    );
    if (!imgRes.ok) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const arrayBuf = await imgRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.byteLength === 0 || buffer.byteLength > 5 * 1024 * 1024) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }

    const filename = `tg_avatar_${tgId}.jpg`;
    let publicUrl: string | null = null;
    try {
      const storagePath = `avatars/${filename}`;
      const { error: upErr } = await sb.storage
        .from('media')
        .upload(storagePath, buffer, { contentType: 'image/jpeg', upsert: true });
      if (!upErr) {
        const { data: pubData } = sb.storage.from('media').getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          publicUrl = pubData.publicUrl;
        }
      }
    } catch {
      // fall back to local /uploads
    }

    if (!publicUrl && !IS_SERVERLESS) {
      try {
        const targetPath = path.resolve(UPLOADS_DIR, filename);
        if (targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          fs.writeFileSync(targetPath, buffer);
          publicUrl = `/uploads/${filename}`;
        }
      } catch {
        // Ignore local fallback write failures
      }
    }

    tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: publicUrl });
    return publicUrl;
  } catch {
    tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function getSupabaseConfig() {
  return { url: 'sqlite://local', key: 'sqlite-persistent' };
}

let cachedClient: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createSqliteCompatClient();
  }
  return cachedClient;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

function sanitizeUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/api/music/stream/')
  ) {
    return trimmed;
  }
  if (
    trimmed.length <= 1_400_000 &&
    /^data:(image\/(png|jpe?g|webp|gif)|audio\/(webm|ogg|mp4|mpeg|mp3|wav|aac|x-m4a|flac)(;[^;,]+)?);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed
    )
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_]+)/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

// WebSocket client registry mapped by player_id
const wsClients = new Map<string, Set<WebSocket>>();
const playerLastSeenMap = new Map<string, string>();
const playerHideOnlineCache = new Map<string, boolean>();
let presenceCachesLoadedAt = 0;

function safeWsSend(ws: WebSocket, data: string) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(data, (err) => {
      if (err) {
        // Ignore broken pipe / closed socket write errors
      }
    });
  } catch {
    // Ignore synchronous socket send error
  }
}

function broadcastToPlayer(playerId: string, event: string, payload: unknown) {
  const sockets = wsClients.get(playerId);
  if (!sockets) return;
  const msg = JSON.stringify({ event, payload });
  for (const ws of sockets) {
    safeWsSend(ws, msg);
  }
}

function broadcastToAll(event: string, payload: unknown) {
  const msg = JSON.stringify({ event, payload });
  for (const sockets of wsClients.values()) {
    for (const ws of sockets) {
      safeWsSend(ws, msg);
    }
  }
}

function isPlayerOnline(playerId: string): boolean {
  const sockets = wsClients.get(playerId);
  if (!sockets || sockets.size === 0) return false;
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

// =========================================================================
// NOBAR (SYNCHRONIZED YOUTUBE WATCH-PARTY) ENGINE
// =========================================================================
interface ServerNobarRoom {
  id: string;
  code: string;
  title: string;
  host_player_id: string;
  visibility: 'public' | 'private';
  video_id: string;
  youtube_url: string;
  playback_state: 'playing' | 'paused';
  anchor_position_sec: number;
  anchor_server_ms: number;
  playback_rate: number;
  created_at: string;
  updated_at: string;
  is_closed?: boolean;
  authorized_player_ids?: string[];
  active_viewers?: Record<string, number>;
}

interface ServerNobarMessage {
  id: string;
  room_id: string;
  player_id: string;
  text: string;
  kind: 'chat' | 'sticker' | 'gift' | 'coin' | 'system';
  sticker_url?: string | null;
  sticker_id?: string | null;
  sticker_name?: string | null;
  sticker_category?: string | null;
  sticker_creator?: string | null;
  gift_id?: string | null;
  gift_name?: string | null;
  coin_amount?: number | null;
  recipient_username?: string | null;
  reply_to_id?: string | null;
  created_at: string;
}

const nobarRooms = new Map<string, ServerNobarRoom>();
const nobarCodeToRoomId = new Map<string, string>();
const nobarMessagesByRoom = new Map<string, ServerNobarMessage[]>();
const nobarReactionsByMsg = new Map<string, Map<string, Set<string>>>();
const nobarRoomViewers = new Map<string, Set<string>>();
const nobarRoomSockets = new Map<string, Set<WebSocket>>();
const nobarAuthorizedPrivateAccess = new Map<string, Set<string>>();
const nobarHeartbeatLastPersist = new Map<string, number>();
const nobarRecentlyDeletedMsgIds = new Map<string, number>();
const nobarRecentLocalReactMs = new Map<string, number>();
const NOBAR_VIEWER_TTL_MS = 35_000;
let nobarHydrated = false;
let nobarLastSyncMs = 0;
let nobarHydratingPromise: Promise<void> | null = null;

function parseYouTubeVideoUrl(rawUrl: string): { videoId: string; canonicalUrl: string } | null {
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

function generateNobarRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    if (!nobarCodeToRoomId.has(code)) return code;
  }
  return `NZ${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function computeNobarPositionSec(room: ServerNobarRoom, nowMs = Date.now()): number {
  const base = Number.isFinite(room.anchor_position_sec) ? room.anchor_position_sec : 0;
  if (room.playback_state !== 'playing') return Math.max(0, Math.round(base * 1000) / 1000);
  const elapsedSec = Math.max(0, (nowMs - room.anchor_server_ms) / 1000);
  const rate = Number.isFinite(room.playback_rate) && room.playback_rate > 0 ? room.playback_rate : 1;
  return Math.max(0, Math.round((base + elapsedSec * rate) * 1000) / 1000);
}

function getEffectiveNobarViewerIds(room: ServerNobarRoom, nowMs = Date.now()): string[] {
  const merged = new Set<string>();
  const wsSet = nobarRoomViewers.get(room.id);
  if (wsSet) {
    for (const vid of wsSet) {
      if (isUuid(vid)) merged.add(vid);
    }
  }
  if (room.active_viewers && typeof room.active_viewers === 'object') {
    for (const [vid, ts] of Object.entries(room.active_viewers)) {
      if (!isUuid(vid) || typeof ts !== 'number') continue;
      if (nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
        merged.add(vid);
      } else {
        delete room.active_viewers[vid];
      }
    }
  }
  if (merged.size === 0 && isUuid(room.host_player_id)) {
    merged.add(room.host_player_id);
  }
  return Array.from(merged);
}

function markNobarViewerActive(room: ServerNobarRoom, playerId: string, nowMs = Date.now()): boolean {
  if (!isUuid(playerId)) return false;
  const before = getEffectiveNobarViewerIds(room, nowMs);
  if (!nobarRoomViewers.has(room.id)) nobarRoomViewers.set(room.id, new Set());
  nobarRoomViewers.get(room.id)!.add(playerId);
  if (!room.active_viewers || typeof room.active_viewers !== 'object') {
    room.active_viewers = {};
  }
  room.active_viewers[playerId] = nowMs;
  const after = getEffectiveNobarViewerIds(room, nowMs);
  return before.length !== after.length || !before.includes(playerId);
}

function removeNobarViewerActive(room: ServerNobarRoom, playerId: string): boolean {
  let changed = false;
  if (nobarRoomViewers.get(room.id)?.delete(playerId)) changed = true;
  if (room.active_viewers && playerId in room.active_viewers) {
    delete room.active_viewers[playerId];
    changed = true;
  }
  return changed;
}

async function syncNobarFromDb(sb: SupabaseClient, maxAgeMs = 1500): Promise<void> {
  if (nobarHydrated && Date.now() - nobarLastSyncMs < maxAgeMs) return;
  if (nobarHydratingPromise) return nobarHydratingPromise;
  nobarHydratingPromise = (async () => {
    try {
      const { data: rows, error } = await sb
        .from('notifications')
        .select('id, type, title, message, from_player_id, created_at')
        .in('type', ['nobar_room', 'nobar_msg', 'nobar_msg_react'])
        .order('created_at', { ascending: true })
        .limit(2500);
      if (error) return;

      const nowMs = Date.now();
      for (const [delId, delTs] of nobarRecentlyDeletedMsgIds.entries()) {
        if (nowMs - delTs > 20_000) nobarRecentlyDeletedMsgIds.delete(delId);
      }

      const dbMsgsByRoom = new Map<string, ServerNobarMessage[]>();
      const dbReactsByMsg = new Map<string, Map<string, Set<string>>>();

      for (const r of rows || []) {
        const type = String(r.type || '');
        if (type === 'nobar_room') {
          try {
            const parsed = JSON.parse(String(r.message || '{}')) as ServerNobarRoom;
            if (!parsed || !parsed.id || !parsed.video_id) continue;
            if (parsed.is_closed) {
              nobarRooms.delete(parsed.id);
              if (parsed.code) nobarCodeToRoomId.delete(parsed.code.toUpperCase());
              continue;
            }
            const existing = nobarRooms.get(parsed.id);
            let mergedRoom: ServerNobarRoom = parsed;
            if (existing) {
              const existingUpd = new Date(existing.updated_at || 0).getTime();
              const parsedUpd = new Date(parsed.updated_at || 0).getTime();
              mergedRoom = existingUpd > parsedUpd ? { ...existing } : { ...parsed };
              const authUnion = new Set<string>([
                ...(Array.isArray(existing.authorized_player_ids) ? existing.authorized_player_ids : []),
                ...(Array.isArray(parsed.authorized_player_ids) ? parsed.authorized_player_ids : []),
              ]);
              if (authUnion.size > 0) {
                mergedRoom.authorized_player_ids = Array.from(authUnion).slice(-250);
              }
              const mergedViewers: Record<string, number> = {};
              for (const [vid, ts] of Object.entries(existing.active_viewers || {})) {
                if (typeof ts === 'number' && nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
                  mergedViewers[vid] = ts;
                }
              }
              for (const [vid, ts] of Object.entries(parsed.active_viewers || {})) {
                if (typeof ts === 'number' && nowMs - ts <= NOBAR_VIEWER_TTL_MS) {
                  mergedViewers[vid] = Math.max(mergedViewers[vid] || 0, ts);
                }
              }
              mergedRoom.active_viewers = mergedViewers;
            }
            if (Array.isArray(mergedRoom.authorized_player_ids)) {
              if (!nobarAuthorizedPrivateAccess.has(mergedRoom.id)) {
                nobarAuthorizedPrivateAccess.set(mergedRoom.id, new Set());
              }
              const authSet = nobarAuthorizedPrivateAccess.get(mergedRoom.id)!;
              for (const pid of mergedRoom.authorized_player_ids) {
                if (pid) authSet.add(pid);
              }
            }
            nobarRooms.set(mergedRoom.id, mergedRoom);
            if (mergedRoom.code) nobarCodeToRoomId.set(mergedRoom.code.toUpperCase(), mergedRoom.id);
          } catch {
            // ignore malformed row
          }
        } else if (type === 'nobar_msg') {
          try {
            const parsed = JSON.parse(String(r.message || '{}')) as ServerNobarMessage & {
              is_deleted?: boolean;
            };
            if (!parsed || !parsed.id || !parsed.room_id || parsed.is_deleted) continue;
            if (nobarRecentlyDeletedMsgIds.has(parsed.id)) continue;
            if (parsed.sticker_url) {
              parsed.sticker_url = sanitizeUrl(parsed.sticker_url);
            }
            const arr = dbMsgsByRoom.get(parsed.room_id) || [];
            if (!arr.some((m) => m.id === parsed.id)) {
              arr.push(parsed);
              if (arr.length > 250) arr.shift();
              dbMsgsByRoom.set(parsed.room_id, arr);
            }
          } catch {
            // ignore malformed msg row
          }
        } else if (type === 'nobar_msg_react') {
          try {
            const msgId = String(r.title || '').trim();
            const parsed = JSON.parse(String(r.message || '{}')) as {
              reactions?: Record<string, string[]>;
            };
            if (!msgId || !parsed?.reactions) continue;
            const emojiMap = new Map<string, Set<string>>();
            for (const [emoji, pids] of Object.entries(parsed.reactions)) {
              if (Array.isArray(pids) && pids.length > 0) {
                emojiMap.set(emoji, new Set(pids.map(String)));
              }
            }
            if (emojiMap.size > 0) {
              dbReactsByMsg.set(msgId, emojiMap);
            }
          } catch {
            // ignore malformed react row
          }
        }
      }

      // Merge messages per active room (preserves brand-new local messages <5s while propagating remote additions & deletions)
      for (const roomId of nobarRooms.keys()) {
        const dbList = dbMsgsByRoom.get(roomId) || [];
        const localList = nobarMessagesByRoom.get(roomId) || [];
        const dbIds = new Set(dbList.map((m) => m.id));
        const merged = [...dbList];
        for (const lm of localList) {
          if (!dbIds.has(lm.id)) {
            const age = nowMs - new Date(lm.created_at || 0).getTime();
            if (age < 6000) merged.push(lm);
          }
        }
        merged.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        nobarMessagesByRoom.set(roomId, merged.slice(-250));
      }

      // Sync reactions (preserve very recent local reaction <4s)
      for (const [msgId, reactMap] of dbReactsByMsg.entries()) {
        const recentTs = nobarRecentLocalReactMs.get(msgId) || 0;
        if (nowMs - recentTs > 4000) {
          nobarReactionsByMsg.set(msgId, reactMap);
        }
      }
      for (const msgId of Array.from(nobarReactionsByMsg.keys())) {
        if (!dbReactsByMsg.has(msgId)) {
          const recentTs = nobarRecentLocalReactMs.get(msgId) || 0;
          if (nowMs - recentTs > 4000) {
            nobarReactionsByMsg.delete(msgId);
          }
        }
      }

      nobarLastSyncMs = Date.now();
      nobarHydrated = true;
    } finally {
      nobarHydratingPromise = null;
    }
  })();
  return nobarHydratingPromise;
}

async function ensureNobarLoaded(sb: SupabaseClient): Promise<void> {
  return syncNobarFromDb(sb, Infinity);
}

async function persistNobarRoom(sb: SupabaseClient, room: ServerNobarRoom) {
  try {
    const serialized = JSON.stringify(room);
    const { data: updated } = await sb
      .from('notifications')
      .update({ message: serialized })
      .eq('type', 'nobar_room')
      .eq('title', room.id)
      .select('id');
    if (!updated || updated.length === 0) {
      await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: isUuid(room.host_player_id) ? room.host_player_id : null,
        type: 'nobar_room',
        title: room.id,
        message: serialized,
        post_id: null,
        is_read: true,
      });
    }
  } catch {
    // Non-fatal
  }
}

async function persistNobarMessage(sb: SupabaseClient, msg: ServerNobarMessage) {
  try {
    await sb.from('notifications').insert({
      user_id: null,
      to_player_id: null,
      from_player_id: isUuid(msg.player_id) ? msg.player_id : null,
      type: 'nobar_msg',
      title: msg.id,
      message: JSON.stringify(msg),
      post_id: null,
      is_read: true,
    });
  } catch {
    // Non-fatal
  }
}

async function deletePersistedNobarMessage(sb: SupabaseClient, msgId: string) {
  try {
    await Promise.all([
      sb.from('notifications').delete().eq('type', 'nobar_msg').eq('title', msgId),
      sb.from('notifications').delete().eq('type', 'nobar_msg_react').eq('title', msgId),
    ]);
  } catch {
    // Non-fatal
  }
}

async function persistNobarMsgReactionState(sb: SupabaseClient, msgId: string, roomId: string) {
  try {
    const map = nobarReactionsByMsg.get(msgId);
    const reactionsObj: Record<string, string[]> = {};
    if (map) {
      for (const [emoji, set] of map.entries()) {
        if (set.size > 0) reactionsObj[emoji] = Array.from(set);
      }
    }
    await sb.from('notifications').delete().eq('type', 'nobar_msg_react').eq('title', msgId);
    if (Object.keys(reactionsObj).length > 0) {
      await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: null,
        type: 'nobar_msg_react',
        title: msgId,
        message: JSON.stringify({ room_id: roomId, reactions: reactionsObj }),
        post_id: null,
        is_read: true,
      });
    }
  } catch {
    // Non-fatal
  }
}

function broadcastToNobarRoom(roomId: string, event: string, payload: unknown) {
  const msg = JSON.stringify({ event, payload });
  const targetSockets = new Set<WebSocket>();
  const roomSockets = nobarRoomSockets.get(roomId);
  if (roomSockets) {
    for (const ws of roomSockets) targetSockets.add(ws);
  }
  const viewers = nobarRoomViewers.get(roomId);
  if (viewers) {
    for (const pid of viewers) {
      const pSockets = wsClients.get(pid);
      if (pSockets) {
        for (const ws of pSockets) targetSockets.add(ws);
      }
    }
  }
  for (const ws of targetSockets) {
    safeWsSend(ws, msg);
  }
}

async function fetchNobarPlayerMap(
  sb: SupabaseClient,
  playerIds: string[],
  viewer?: { id?: string | null; is_owner?: boolean | null; telegram_id?: unknown; username?: string | null } | null
): Promise<Map<string, any>> {
  const uniqueIds = Array.from(new Set(playerIds.filter((id) => isUuid(id))));
  const map = new Map<string, any>();
  if (uniqueIds.length === 0) return map;
  try {
    const [{ data: rows }] = await Promise.all([
      sb.from('players').select('*').in('id', uniqueIds),
      ensurePresenceCaches(sb),
    ]);
    for (const row of rows || []) {
      const compact = compactPlayerForClient(normalizePlayer(row));
      map.set(row.id, attachPresenceToPlayer(compact, viewer));
    }
  } catch {
    // Non-fatal
  }
  return map;
}

async function serializeNobarRooms(
  sb: SupabaseClient,
  rooms: ServerNobarRoom[],
  viewer?: { id?: string | null; is_owner?: boolean | null; telegram_id?: unknown; username?: string | null } | null,
  includeViewerList = false
) {
  const nowMs = Date.now();
  const ids: string[] = [];
  const effectiveMap = new Map<string, string[]>();
  for (const room of rooms) {
    ids.push(room.host_player_id);
    const effIds = getEffectiveNobarViewerIds(room, nowMs);
    effectiveMap.set(room.id, effIds);
    if (includeViewerList) {
      for (const vid of effIds) ids.push(vid);
    }
  }
  const playerMap = await fetchNobarPlayerMap(sb, ids, viewer);
  return rooms.map((room) => {
    const effIds = effectiveMap.get(room.id) || [];
    const viewerList = includeViewerList
      ? effIds.map((vid) => playerMap.get(vid)).filter(Boolean)
      : undefined;
    const isHostOrOwner = Boolean(
      viewer && (viewer.id === room.host_player_id || viewer.is_owner)
    );
    const exposeCode =
      room.visibility === 'public' ||
      isHostOrOwner ||
      Boolean(viewer?.id && nobarAuthorizedPrivateAccess.get(room.id)?.has(String(viewer.id))) ||
      Boolean(viewer?.id && room.authorized_player_ids?.includes(String(viewer.id)));
    return {
      id: room.id,
      code: exposeCode ? room.code : '',
      title: room.title,
      host_player_id: room.host_player_id,
      host: playerMap.get(room.host_player_id) || null,
      visibility: room.visibility,
      video_id: room.video_id,
      youtube_url: room.youtube_url,
      playback_state: room.playback_state,
      anchor_position_sec: room.anchor_position_sec,
      anchor_server_ms: room.anchor_server_ms,
      current_position_sec: computeNobarPositionSec(room, nowMs),
      playback_rate: room.playback_rate,
      viewer_count: Math.max(effIds.length, 1),
      ...(includeViewerList ? { viewers: viewerList } : {}),
      created_at: room.created_at,
      updated_at: room.updated_at,
    };
  });
}

async function serializeNobarMessages(
  sb: SupabaseClient,
  roomId: string,
  viewer?: { id?: string | null; is_owner?: boolean | null; telegram_id?: unknown; username?: string | null } | null
) {
  const rawMsgs = nobarMessagesByRoom.get(roomId) || [];
  const pIds: string[] = [];
  for (const m of rawMsgs) {
    pIds.push(m.player_id);
    const reacts = nobarReactionsByMsg.get(m.id);
    if (reacts) {
      for (const pidSet of reacts.values()) {
        for (const pid of pidSet) pIds.push(pid);
      }
    }
  }
  const playerMap = await fetchNobarPlayerMap(sb, pIds, viewer);
  const byId = new Map(rawMsgs.map((m) => [m.id, m]));

  return rawMsgs.map((m) => {
    const sender = playerMap.get(m.player_id) || null;
    const replyOrig = m.reply_to_id ? byId.get(m.reply_to_id) : null;
    const replySender = replyOrig ? playerMap.get(replyOrig.player_id) : null;
    const reactMap = nobarReactionsByMsg.get(m.id);
    const reactions: Array<{ emoji: string; player_id: string; player?: any }> = [];
    if (reactMap) {
      for (const [emoji, pidSet] of reactMap.entries()) {
        for (const pid of pidSet) {
          reactions.push({
            emoji,
            player_id: pid,
            player: playerMap.get(pid) || null,
          });
        }
      }
    }
    return {
      id: m.id,
      room_id: m.room_id,
      player_id: m.player_id,
      sender,
      text: m.text,
      kind: m.kind || 'chat',
      sticker_url: m.sticker_url ? sanitizeUrl(m.sticker_url) : null,
      sticker_id: m.sticker_id || null,
      sticker_name: m.sticker_name || null,
      sticker_category: m.sticker_category || null,
      sticker_creator: m.sticker_creator || null,
      gift_id: m.gift_id || null,
      gift_name: m.gift_name || null,
      coin_amount: m.coin_amount ?? null,
      recipient_username: m.recipient_username || null,
      reply_to_id: m.reply_to_id || null,
      reply_to: replyOrig
        ? {
            id: replyOrig.id,
            player_id: replyOrig.player_id,
            sender_name: replySender?.name || 'Pengguna',
            sender_username: replySender?.username || 'user',
            text: replyOrig.text || (replyOrig.kind === 'sticker' ? 'Stiker' : ''),
            sticker_url: replyOrig.sticker_url ? sanitizeUrl(replyOrig.sticker_url) : null,
          }
        : null,
      reactions,
      created_at: m.created_at,
    };
  });
}

async function applyNobarControlAction(
  sb: SupabaseClient,
  room: ServerNobarRoom,
  callerId: string,
  body: Record<string, any>
): Promise<{ ok: true; room: any; server_now_ms: number } | { ok: false; status: number; error: string }> {
  if (room.host_player_id !== callerId) {
    return { ok: false, status: 403, error: 'Hanya host room yang dapat mengontrol pemutaran' };
  }
  const action = String(body?.action || '').trim().toLowerCase();
  const nowMs = Date.now();
  const currentComputed = computeNobarPositionSec(room, nowMs);
  const sanitizePos = (val: unknown, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.min(86400, Math.round(n * 1000) / 1000);
  };

  if (action === 'play') {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    room.playback_state = 'playing';
  } else if (action === 'pause') {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    room.playback_state = 'paused';
  } else if (action === 'seek') {
    room.anchor_position_sec = sanitizePos(body?.position_sec, currentComputed);
    room.anchor_server_ms = nowMs;
    if (body?.playback_state === 'playing' || body?.playback_state === 'paused') {
      room.playback_state = body.playback_state;
    }
  } else if (action === 'rate') {
    const rate = Number(body?.playback_rate);
    const allowedRates = [0.5, 0.75, 1, 1.25, 1.5, 2];
    if (!allowedRates.includes(rate)) {
      return { ok: false, status: 400, error: 'Kecepatan putar tidak valid' };
    }
    room.anchor_position_sec = currentComputed;
    room.anchor_server_ms = nowMs;
    room.playback_rate = rate;
  } else if (action === 'change_video') {
    const parsedYt = parseYouTubeVideoUrl(String(body?.youtube_url || ''));
    if (!parsedYt) {
      return { ok: false, status: 400, error: 'Hanya link YouTube yang didukung untuk Nobar' };
    }
    room.video_id = parsedYt.videoId;
    room.youtube_url = parsedYt.canonicalUrl;
    room.anchor_position_sec = 0;
    room.anchor_server_ms = nowMs;
    room.playback_state = body?.playback_state === 'paused' ? 'paused' : 'playing';
    if (typeof body?.title === 'string' && body.title.trim().length > 0) {
      room.title = body.title.trim().slice(0, 80);
    }
  } else if (action === 'visibility') {
    const nextVis = body?.visibility === 'private' ? 'private' : 'public';
    room.visibility = nextVis;
  } else {
    return { ok: false, status: 400, error: 'Aksi kontrol tidak dikenal' };
  }

  room.updated_at = new Date(nowMs).toISOString();
  await persistNobarRoom(sb, room);

  const [serializedRoom] = await serializeNobarRooms(sb, [room], { id: callerId }, true);
  broadcastToNobarRoom(room.id, 'nobar:sync', {
    room: serializedRoom,
    server_now_ms: nowMs,
    actor_id: callerId,
    action,
  });
  if (room.visibility === 'public' || action === 'visibility') {
    broadcastToAll('nobar:lobby_updated', { room_id: room.id });
  }
  return { ok: true, room: serializedRoom, server_now_ms: nowMs };
}

async function triggerNobarSupportAnnouncement(
  sb: SupabaseClient,
  opts: {
    roomId: string;
    kind: 'gift' | 'coin';
    senderRow: any;
    recipientRow: any;
    gift?: any;
    coinAmount?: number;
    note?: string | null;
  }
) {
  await ensureNobarLoaded(sb);
  const room = nobarRooms.get(opts.roomId);
  if (!room || room.is_closed) return;

  const senderCompact = attachPresenceToPlayer(
    compactPlayerForClient(normalizePlayer(opts.senderRow)),
    null
  );
  const recipientCompact = attachPresenceToPlayer(
    compactPlayerForClient(normalizePlayer(opts.recipientRow)),
    null
  );
  const nowIso = new Date().toISOString();

  const text =
    opts.kind === 'gift'
      ? `Mengirim gift ${opts.gift?.name || 'Hadiah'} ke @${recipientCompact.username}${
          opts.note ? ` — "${opts.note}"` : ''
        }`
      : `Mengirim ${formatCoinsId(Number(opts.coinAmount || 0))} Coin ke @${recipientCompact.username}`;

  const msg: ServerNobarMessage = {
    id: crypto.randomUUID(),
    room_id: room.id,
    player_id: senderCompact.id,
    text,
    kind: opts.kind,
    gift_id: opts.gift?.id || null,
    gift_name: opts.gift?.name || null,
    coin_amount: opts.kind === 'coin' ? Number(opts.coinAmount || 0) : null,
    recipient_username: recipientCompact.username,
    reply_to_id: null,
    created_at: nowIso,
  };
  const arr = nobarMessagesByRoom.get(room.id) || [];
  arr.push(msg);
  if (arr.length > 250) arr.shift();
  nobarMessagesByRoom.set(room.id, arr);
  await persistNobarMessage(sb, msg);

  broadcastToNobarRoom(room.id, 'nobar:message:new', {
    room_id: room.id,
    message: {
      ...msg,
      sender: senderCompact,
      reply_to: null,
      reactions: [],
    },
  });

  broadcastToNobarRoom(room.id, 'nobar:support_alert', {
    id: msg.id,
    room_id: room.id,
    kind: opts.kind,
    sender: senderCompact,
    recipient: recipientCompact,
    gift: opts.gift || null,
    coin_amount: opts.kind === 'coin' ? Number(opts.coinAmount || 0) : undefined,
    note: opts.note || null,
    created_at: nowIso,
  });
}

async function ensurePresenceCaches(sb: SupabaseClient, force = false) {
  if (!force && presenceCachesLoadedAt && Date.now() - presenceCachesLoadedAt < 30_000) {
    return;
  }
  try {
    const [seenRes, privRes] = await Promise.all([
      sb
        .from('notifications')
        .select('from_player_id, title, created_at')
        .eq('type', 'presence_seen')
        .order('created_at', { ascending: false })
        .limit(1000),
      sb
        .from('notifications')
        .select('from_player_id, title, created_at')
        .eq('type', 'presence_privacy')
        .order('created_at', { ascending: false })
        .limit(1000),
    ]);
    if (seenRes.data) {
      for (const r of seenRes.data) {
        const pid = String(r.from_player_id || '');
        const ts = String(r.title || r.created_at || '');
        if (pid && ts && !playerLastSeenMap.has(pid)) {
          playerLastSeenMap.set(pid, ts);
        }
      }
    }
    if (privRes.data) {
      const seenPriv = new Set<string>();
      for (const r of privRes.data) {
        const pid = String(r.from_player_id || '');
        if (!pid || seenPriv.has(pid)) continue;
        seenPriv.add(pid);
        playerHideOnlineCache.set(pid, String(r.title || '') === '0');
      }
    }
    presenceCachesLoadedAt = Date.now();
  } catch {
    // Non-fatal
  }
}

async function persistLastSeen(sb: SupabaseClient, playerId: string, isoTime?: string) {
  if (!isUuid(playerId)) return;
  const ts = isoTime || new Date().toISOString();
  playerLastSeenMap.set(playerId, ts);
  try {
    await sb
      .from('notifications')
      .delete()
      .eq('type', 'presence_seen')
      .eq('from_player_id', playerId);
    await sb.from('notifications').insert({
      user_id: null,
      to_player_id: null,
      from_player_id: playerId,
      type: 'presence_seen',
      title: ts,
      message: 'last_seen',
      post_id: null,
      is_read: true,
    });
  } catch {
    // Non-fatal
  }
}

async function persistPresencePrivacy(sb: SupabaseClient, playerId: string, showOnline: boolean) {
  playerHideOnlineCache.set(playerId, !showOnline);
  await sb
    .from('notifications')
    .delete()
    .eq('type', 'presence_privacy')
    .eq('from_player_id', playerId);
  const { error } = await sb.from('notifications').insert({
    user_id: null,
    to_player_id: null,
    from_player_id: playerId,
    type: 'presence_privacy',
    title: showOnline ? '1' : '0',
    message: showOnline ? 'show' : 'hide',
    post_id: null,
    is_read: true,
  });
  if (error) throw error;
}

const lastSeenPersistThrottleMap = new Map<string, number>();

function touchPlayerLastSeen(sb: SupabaseClient, playerId?: string | null) {
  if (!playerId || !isUuid(playerId)) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  playerLastSeenMap.set(playerId, nowIso);
  const lastPersisted = lastSeenPersistThrottleMap.get(playerId) || 0;
  if (nowMs - lastPersisted >= 120_000) {
    lastSeenPersistThrottleMap.set(playerId, nowMs);
    void persistLastSeen(sb, playerId, nowIso);
  }
}

function resolvePresenceForViewer(
  targetId: string,
  viewer?: { id?: string | null; is_owner?: boolean | null; telegram_id?: unknown; username?: string | null } | null,
  fallbackIso?: string | null
): {
  is_online: boolean;
  last_seen_at: string | null;
  show_online_status: boolean;
  online_status_hidden: boolean;
} {
  if (!targetId) {
    return { is_online: false, last_seen_at: null, show_online_status: true, online_status_hidden: false };
  }
  const liveOnline = isPlayerOnline(targetId);
  const lastSeen = playerLastSeenMap.get(targetId) || fallbackIso || null;
  const isHidden = playerHideOnlineCache.get(targetId) === true;
  const showOnlineStatus = !isHidden;
  const viewerIsOwner = Boolean(viewer && isUnlimitedOwner(viewer));
  const viewerIsSelf = Boolean(viewer?.id && String(viewer.id) === String(targetId));

  if (!isHidden || viewerIsOwner || viewerIsSelf) {
    return {
      is_online: liveOnline,
      last_seen_at: lastSeen,
      show_online_status: showOnlineStatus,
      online_status_hidden: false,
    };
  }
  return {
    is_online: false,
    last_seen_at: null,
    show_online_status: false,
    online_status_hidden: true,
  };
}

function attachPresenceToPlayer<T extends Record<string, any>>(
  player: T,
  viewer?: { id?: string | null; is_owner?: boolean | null; telegram_id?: unknown; username?: string | null } | null
): T {
  if (!player || !player.id) return player;
  const fallbackIso = player.last_seen_at || player.updated_at || player.created_at || null;
  const presence = resolvePresenceForViewer(String(player.id), viewer, fallbackIso);
  return {
    ...player,
    ...presence,
  };
}

async function broadcastPresenceUpdate(sb: SupabaseClient, targetId: string) {
  if (!isUuid(targetId)) return;
  await ensurePresenceCaches(sb);
  const isHidden = playerHideOnlineCache.get(targetId) === true;
  const liveOnline = isPlayerOnline(targetId);
  const lastSeen = playerLastSeenMap.get(targetId) || null;
  const ownerRow = await getCachedOwnerRow(sb);
  const ownerId = ownerRow?.id ? String(ownerRow.id) : null;

  for (const [viewerId, sockets] of wsClients.entries()) {
    const isViewerOwner = Boolean(ownerId && viewerId === ownerId);
    const isViewerSelf = viewerId === targetId;
    const payload =
      !isHidden || isViewerOwner || isViewerSelf
        ? {
            player_id: targetId,
            is_online: liveOnline,
            last_seen_at: lastSeen,
            show_online_status: !isHidden,
            online_status_hidden: false,
          }
        : {
            player_id: targetId,
            is_online: false,
            last_seen_at: null,
            show_online_status: false,
            online_status_hidden: true,
          };
    const msg = JSON.stringify({ event: 'presence:updated', payload });
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }
}

async function fetchCachedPlayerById(sb: SupabaseClient, playerId: string) {
  const cached = playerAuthRowCache.get(playerId);
  if (cached && Date.now() - cached.ts < 15_000) {
    return cached.row;
  }
  const { data } = await sb
    .from('players')
    .select('*')
    .eq('id', playerId)
    .eq('is_banned', false)
    .maybeSingle();
  if (data) {
    const norm = normalizePlayer(data);
    playerAuthRowCache.set(playerId, { ts: Date.now(), row: norm });
    return norm;
  }
  return null;
}

async function resolveAuthenticatedPlayerOnly(sb: SupabaseClient, req: Request) {
  const authHeader = req.header('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = !bearerToken ? parseSessionCookie(req) || '' : '';
  const activeToken = bearerToken || cookieToken;

  if (activeToken) {
    const tokenPayload = verifySessionToken(activeToken);
    if (tokenPayload?.pid) {
      if (tokenPayload.hasTgUser !== undefined) {
        telegramHasUsernameCache.set(tokenPayload.pid, tokenPayload.hasTgUser);
      }
      const foundByToken = await fetchCachedPlayerById(sb, tokenPayload.pid);
      if (foundByToken) {
        touchPlayerLastSeen(sb, foundByToken.id);
        return {
          ...foundByToken,
          _authMode: tokenPayload.authMode || (foundByToken.auth_source === 'web' ? 'web' : 'telegram'),
        };
      }
    }
  }

  const requestedId = req.header('x-player-id');
  if (requestedId && isUuid(requestedId)) {
    const found = await fetchCachedPlayerById(sb, requestedId);
    if (found) {
      touchPlayerLastSeen(sb, found.id);
      return {
        ...found,
        _authMode: found.auth_source === 'web' || !found.telegram_id ? 'web' : 'telegram',
      };
    }
  }

  return null;
}

async function ensureOwnerAndResolvePlayer(sb: SupabaseClient, req: Request) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;

  if (req.header('x-no-owner-fallback') === '1') {
    const authErr = new Error('Silakan buka aplikasi langsung lewat Bot Telegram.') as Error & {
      status?: number;
      code?: string;
    };
    authErr.status = 401;
    authErr.code = 'TELEGRAM_AUTH_REQUIRED';
    throw authErr;
  }

  const { data: existingOwner, error: selectErr } = await sb
    .from('players')
    .select('*')
    .eq('telegram_id', OWNER_TELEGRAM_ID)
    .maybeSingle();

  if (selectErr) throw selectErr;
  if (existingOwner) {
    if (!existingOwner.avatar_url || isMissingLocalUpload(existingOwner.avatar_url)) {
      const fetchedAv = await Promise.race([
        fetchTelegramAvatarFromBotApi(sb, OWNER_TELEGRAM_ID),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 650)),
      ]);
      if (fetchedAv) {
        const updatePayload: Record<string, any> = { avatar_url: fetchedAv };
        const caps = await detectAuthSchemaCaps(sb);
        if (caps.hasTelegramAvatarCol) {
          updatePayload.telegram_avatar_url = fetchedAv;
        }
        const { data: updatedOwner } = await sb
          .from('players')
          .update(updatePayload)
          .eq('id', existingOwner.id)
          .select('*')
          .maybeSingle();
        if (updatedOwner) {
          const norm = normalizePlayer(updatedOwner);
          telegramAvatarMemoryCache.set(String(norm.id), fetchedAv);
          await syncProfilesTable(sb, norm);
          return norm;
        }
      }
    }
    return normalizePlayer(existingOwner);
  }

  const ownerPayload = {
    telegram_id: OWNER_TELEGRAM_ID,
    name: OWNER_NAME,
    username: OWNER_DEFAULT_USERNAME,
    coins: OWNER_COINS,
    is_owner: true,
    border_id: OWNER_BORDER,
    has_followed_owner: true,
  };

  let { data: insertedOwner, error: insertErr } = await sb
    .from('players')
    .upsert(ownerPayload, { onConflict: 'telegram_id' })
    .select('*')
    .single();

  if (insertErr && /has_followed_owner/i.test(insertErr.message || '')) {
    const { has_followed_owner: _omit, ...fallbackPayload } = ownerPayload;
    const retry = await sb
      .from('players')
      .upsert(fallbackPayload, { onConflict: 'telegram_id' })
      .select('*')
      .single();
    insertedOwner = retry.data;
    insertErr = retry.error;
  }

  if (insertErr) {
    const { data: raceOwner } = await sb
      .from('players')
      .select('*')
      .eq('telegram_id', OWNER_TELEGRAM_ID)
      .maybeSingle();
    if (raceOwner) return normalizePlayer(raceOwner);
    throw insertErr;
  }
  return normalizePlayer(insertedOwner);
}

async function resolveViewerOrGuest(sb: SupabaseClient, req: Request) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;
  if (req.header('x-guest-mode') === '1' || req.header('x-no-owner-fallback') === '1') {
    return null;
  }
  return ensureOwnerAndResolvePlayer(sb, req);
}

async function getBlockedSet(sb: SupabaseClient, playerId: string): Promise<{
  blockedByMe: Set<string>;
  blockedMe: Set<string>;
  anyBlocked: Set<string>;
}> {
  const cached = blockedSetCache.get(playerId);
  if (cached && Date.now() - cached.ts < 20_000) {
    return cached.data;
  }
  const { data: rows } = await sb
    .from('blocks')
    .select('blocker_id, blocked_id')
    .or(`blocker_id.eq.${playerId},blocked_id.eq.${playerId}`);

  const blockedByMe = new Set<string>();
  const blockedMe = new Set<string>();
  const anyBlocked = new Set<string>();

  for (const r of rows || []) {
    if (r.blocker_id === playerId) {
      blockedByMe.add(r.blocked_id);
      anyBlocked.add(r.blocked_id);
    }
    if (r.blocked_id === playerId) {
      blockedMe.add(r.blocker_id);
      anyBlocked.add(r.blocker_id);
    }
  }
  const result = { blockedByMe, blockedMe, anyBlocked };
  blockedSetCache.set(playerId, { ts: Date.now(), data: result });
  return result;
}

async function getPlayersMap(sb: SupabaseClient, ids: string[], telegramIds: number[] = []) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const uniqueTgIds = Array.from(new Set(telegramIds.filter((n) => Number.isFinite(n) && n > 0)));
  const map = new Map<string, any>();
  const [byIdRes, byTgRes] = await Promise.all([
    uniqueIds.length > 0 ? sb.from('players').select('*').in('id', uniqueIds) : Promise.resolve({ data: [] as any[] }),
    uniqueTgIds.length > 0 ? sb.from('players').select('*').in('telegram_id', uniqueTgIds) : Promise.resolve({ data: [] as any[] }),
  ]);
  for (const p of [...(byIdRes.data || []), ...(byTgRes.data || [])]) {
    const norm = normalizePlayer(p);
    if (norm.id) map.set(norm.id, norm);
    if (norm.telegram_id) map.set(`tg:${norm.telegram_id}`, norm);
  }
  return map;
}

function resolveAuthorFromRow(row: any, playersMap: Map<string, any>) {
  const byId = row.player_id ? playersMap.get(row.player_id) : null;
  const byTg = row.telegram_id ? playersMap.get(`tg:${row.telegram_id}`) : null;
  const found = byId || byTg;
  if (found) {
    return isValidRealTelegramPlayerRow(found) ? found : null;
  }
  const tgId = row.telegram_id ? Number(row.telegram_id) : null;
  const rawUsername = typeof row.username === 'string' ? row.username.trim() : '';
  const rawFullName = typeof row.full_name === 'string' ? row.full_name.trim() : '';
  if (
    isUuid(row.player_id) &&
    rawUsername &&
    !['user', '-', 'guest', 'anonymous', 'anonim'].includes(rawUsername.toLowerCase()) &&
    rawFullName &&
    !['pengguna', 'user', 'guest', 'anonymous', 'anonim'].includes(rawFullName.toLowerCase())
  ) {
    const validTg = tgId && Number.isSafeInteger(tgId) && tgId > 0 ? tgId : null;
    const isOwner = validTg ? isOwnerByTelegramId(validTg) : false;
    return {
      id: row.player_id,
      telegram_id: validTg,
      name: rawFullName,
      full_name: rawFullName,
      username: rawUsername,
      avatar_url: row.avatar_url || null,
      is_owner: isOwner,
      is_banned: false,
      coins: isOwner ? OWNER_COINS : 0,
      border_id: isOwner ? OWNER_BORDER : null,
      created_at: row.created_at || new Date().toISOString(),
    };
  }
  return null;
}

async function hydrateMessages(sb: SupabaseClient, rows: any[], myId: string) {
  const visible = rows.filter((m) => {
    if (m.is_deleted_for_all) return false;
    const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
    return !deletedFor.includes(myId);
  });

  const msgMap = new Map<string, any>();
  for (const m of visible) msgMap.set(m.id, m);

  const visibleIds = visible.map((m) => m.id).filter(Boolean);
  const replyIds = visible
    .map((m) => m.reply_to_id)
    .filter((id): id is string => Boolean(id) && !msgMap.has(id));

  const [extraRepliesRes, reactRowsRes] = await Promise.all([
    replyIds.length > 0 ? sb.from('messages').select('*').in('id', replyIds) : Promise.resolve({ data: [] as any[] }),
    visibleIds.length > 0
      ? sb
          .from('notifications')
          .select('id, title, message, from_player_id, created_at')
          .eq('type', 'msg_react')
          .in('title', visibleIds)
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  for (const r of extraRepliesRes.data || []) {
    if (!r.is_deleted_for_all) {
      msgMap.set(r.id, r);
    }
  }

  const reactRows = reactRowsRes.data || [];
  const personIds: string[] = [];
  for (const m of msgMap.values()) {
    if (m.sender_id) personIds.push(m.sender_id);
    if (m.react_by) personIds.push(m.react_by);
  }
  for (const rr of reactRows) {
    if (rr.from_player_id) personIds.push(rr.from_player_id);
  }
  const playersMap = await getPlayersMap(sb, personIds);

  const reactionsByMsg = new Map<string, any[]>();
  for (const rr of reactRows) {
    const mid = String(rr.title || '');
    const emoji = String(rr.message || '');
    const pid = String(rr.from_player_id || '');
    if (!mid || !emoji || !pid) continue;
    if (!reactionsByMsg.has(mid)) reactionsByMsg.set(mid, []);
    const reactor = playersMap.get(pid) || null;
    reactionsByMsg.get(mid)!.push({
      emoji,
      player_id: pid,
      player: reactor ? compactPlayerForClient(reactor) : null,
      created_at: rr.created_at,
    });
  }

  const formatMsg = (m: any): any => {
    const msgReacts = [...(reactionsByMsg.get(m.id) || [])];
    if (m.react_emoji && m.react_by) {
      const alreadyHas = msgReacts.some((r) => r.player_id === m.react_by);
      if (!alreadyHas) {
        const legacyP = playersMap.get(m.react_by) || null;
        msgReacts.push({
          emoji: m.react_emoji,
          player_id: m.react_by,
          player: legacyP ? compactPlayerForClient(legacyP) : null,
        });
      }
    }
    return {
      ...m,
      sender: playersMap.get(m.sender_id) || null,
      reactions: msgReacts,
      delivered: m.is_read || (m.receiver_id ? isPlayerOnline(m.receiver_id) : true),
    };
  };

  return visible.map((m) => {
    const formatted = formatMsg(m);
    const replyRaw = m.reply_to_id ? msgMap.get(m.reply_to_id) : null;
    return {
      ...formatted,
      reply_to: replyRaw ? formatMsg(replyRaw) : null,
    };
  });
}

function getOwnedCollectibleUsernames(playerId: string, activeUsername?: string | null): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const pushHandle = (raw?: string | null) => {
    const clean = String(raw || '').trim().replace(/^@+/, '');
    if (!clean || clean === '-' || /^tg_\d+$/.test(clean)) return;
    const lower = clean.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    ordered.push(clean);
  };
  pushHandle(activeUsername);
  try {
    const db = getSqliteDb();
    const rows = db
      .prepare(
        `SELECT username FROM username_assets
         WHERE owner_id = ?
         ORDER BY sort_order ASC, created_at ASC, rowid ASC`
      )
      .all(playerId) as Array<{ username?: string }>;
    for (const r of rows) pushHandle(r.username);
  } catch {
    // ignore sqlite read fallback
  }
  return ordered;
}

async function enrichPlayerStats(sb: SupabaseClient, targetPlayer: any, viewerId: string | null) {
  const normalizedTarget = normalizePlayer(targetPlayer);
  const [{ count: followersCount }, { count: followingCount }, { count: postsCount }, followRes, followsMeRes, blocks] =
    await Promise.all([
      sb.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', normalizedTarget.id),
      sb.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', normalizedTarget.id),
      sb
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('player_id', normalizedTarget.id)
        .eq('is_deleted', false)
        .is('original_post_id', null),
      viewerId
        ? sb
            .from('follows')
            .select('id')
            .eq('follower_id', viewerId)
            .eq('following_id', normalizedTarget.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      viewerId && viewerId !== normalizedTarget.id
        ? sb
            .from('follows')
            .select('id')
            .eq('follower_id', normalizedTarget.id)
            .eq('following_id', viewerId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      viewerId
        ? getBlockedSet(sb, viewerId)
        : Promise.resolve({
            blockedByMe: new Set<string>(),
            blockedMe: new Set<string>(),
            anyBlocked: new Set<string>(),
          }),
    ]);

  if (viewerId && viewerId !== normalizedTarget.id && blocks.blockedMe.has(normalizedTarget.id)) {
    return {
      ...normalizedTarget,
      name: 'Pengguna tidak ditemukan',
      full_name: 'Pengguna tidak ditemukan',
      avatar_url: null,
      telegram_avatar_url: null,
      bio: '',
      border_id: null,
      is_owner: false,
      role: 'user',
      coins: 0,
      balance: 0,
      followers_count: 0,
      following_count: 0,
      posts_count: 0,
      is_following: false,
      follows_me: false,
      is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
      has_blocked_me: true,
      collectible_usernames: [],
    };
  }

  const profileSong = await fetchPlayerSong(sb, normalizedTarget.id).catch(() => null);
  const collectibleUsernames = getOwnedCollectibleUsernames(normalizedTarget.id, normalizedTarget.username);
  return {
    ...normalizedTarget,
    followers_count: followersCount || 0,
    following_count: followingCount || 0,
    posts_count: postsCount || 0,
    is_following: Boolean(followRes?.data),
    follows_me: Boolean(followsMeRes?.data),
    is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
    has_blocked_me: blocks.blockedMe.has(normalizedTarget.id),
    profile_song: profileSong,
    collectible_usernames: collectibleUsernames,
  };
}

async function checkTelegramChannelMembership(
  telegramId: unknown,
  forceRefresh = false
): Promise<{ joined: boolean; status: string; reason: string; error: string | null }> {
  const tgId = Number(telegramId);
  if (isOwnerByTelegramId(tgId)) {
    return { joined: true, status: 'creator', reason: 'OWNER_BYPASS', error: null };
  }
  if (!Number.isSafeInteger(tgId) || tgId <= 0) {
    return {
      joined: false,
      status: 'invalid',
      reason: 'INVALID_TELEGRAM_ID',
      error: 'ID Telegram tidak valid untuk mengecek keanggotaan channel.',
    };
  }

  const cached = !forceRefresh ? channelMemberCache.get(tgId) : undefined;
  if (cached && cached.joined && Date.now() - cached.ts < 60 * 1000) {
    return { joined: true, status: cached.status || 'member', reason: 'CACHE_OK', error: null };
  }

  const rawBotToken = getTelegramBotToken();
  if (!/^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken)) {
    return {
      joined: false,
      status: 'unverified',
      reason: 'BOT_TOKEN_MISSING',
      error:
        'Verifikasi channel belum aktif karena Token Bot Telegram belum diatur di pengaturan Environment Variables hosting (TELEGRAM_BOT_TOKEN).',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), forceRefresh ? 2400 : 1600);
  try {
    const apiRes = await fetch(
      `https://api.telegram.org/bot${rawBotToken}/getChatMember?chat_id=${encodeURIComponent(
        REQUIRED_CHANNEL_USERNAME
      )}&user_id=${tgId}`,
      { signal: controller.signal }
    );
    const data: any = await apiRes.json().catch(() => null);
    if (data?.ok && data?.result) {
      const memberStatus = String(data.result.status || '').toLowerCase();
      const isJoined =
        memberStatus === 'creator' ||
        memberStatus === 'administrator' ||
        memberStatus === 'member' ||
        (memberStatus === 'restricted' && data.result.is_member === true);

      if (isJoined) {
        channelMemberCache.set(tgId, { ts: Date.now(), joined: true, status: memberStatus });
        return { joined: true, status: memberStatus, reason: 'OK', error: null };
      }

      channelMemberCache.delete(tgId);
      return {
        joined: false,
        status: memberStatus || 'left',
        reason: 'NOT_JOINED',
        error: 'Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status.',
      };
    }

    const desc = String(data?.description || '');
    channelMemberCache.delete(tgId);

    if (/user not found|participant_id_invalid|user_not_participant/i.test(desc)) {
      return {
        joined: false,
        status: 'left',
        reason: 'NOT_JOINED',
        error: 'Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status.',
      };
    }

    if (/member list is inaccessible|chat not found|bot is not a member|kicked|forbidden/i.test(desc)) {
      return {
        joined: false,
        status: 'bot_error',
        reason: 'BOT_NOT_ADMIN',
        error: 'Bot Telegram belum dijadikan Admin di channel @infonongkrongzone agar pengecekan join berfungsi.',
      };
    }

    return {
      joined: false,
      status: 'error',
      reason: 'TELEGRAM_API_ERROR',
      error: desc || 'Gagal memeriksa keanggotaan channel @infonongkrongzone. Coba lagi.',
    };
  } catch {
    return {
      joined: false,
      status: 'error',
      reason: 'NETWORK_ERROR',
      error: 'Gagal terhubung ke Telegram untuk mengecek channel. Coba klik Cek Status lagi.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function resolveOwnerAndFollowStatus(
  sb: SupabaseClient,
  viewer: any,
  opts?: { forceChannelRefresh?: boolean }
) {
  let ownerRow = await getCachedOwnerRow(sb);

  if (!ownerRow) {
    const ownerPayload = {
      telegram_id: OWNER_TELEGRAM_ID,
      name: OWNER_NAME,
      username: OWNER_DEFAULT_USERNAME,
      coins: OWNER_COINS,
      is_owner: true,
      border_id: OWNER_BORDER,
    };
    const { data: insertedOwner } = await sb
      .from('players')
      .upsert(ownerPayload, { onConflict: 'telegram_id' })
      .select('*')
      .maybeSingle();
    ownerRow = insertedOwner || null;
    if (ownerRow) {
      ownerRowCache = { ts: Date.now(), row: ownerRow };
    }
  }

  const normalizedOwner = ownerRow ? normalizePlayer(ownerRow) : null;
  const isOwnerViewer = Boolean(viewer?.is_owner || isOwnerByTelegramId(viewer?.telegram_id));
  const isWebSession =
    viewer?._authMode === 'web' ||
    (viewer?.auth_source === 'web' && !viewer?.telegram_id);
  let followsOwner = isOwnerViewer;

  const [followQueryRes, channelRes] = await Promise.all([
    !followsOwner && normalizedOwner?.id && viewer?.id
      ? sb
          .from('follows')
          .select('id')
          .eq('follower_id', viewer.id)
          .eq('following_id', normalizedOwner.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    isOwnerViewer
      ? Promise.resolve({ joined: true, status: 'creator', reason: 'OWNER_BYPASS', error: null })
      : isWebSession
        ? Promise.resolve({ joined: true, status: 'web_bypass', reason: 'WEB_BROWSER_MODE', error: null })
        : viewer?.telegram_id
          ? checkTelegramChannelMembership(viewer.telegram_id, Boolean(opts?.forceChannelRefresh))
          : Promise.resolve({
              joined: false,
              status: 'invalid',
              reason: 'INVALID_TELEGRAM_ID',
              error: 'ID Telegram tidak ditemukan.',
            }),
  ]);

  if (!followsOwner && followQueryRes?.data) {
    followsOwner = true;
  }

  return {
    ownerPlayer: normalizedOwner,
    followsOwner,
    joinedChannel: channelRes.joined,
    channelCheckStatus: channelRes.status,
    channelCheckReason: channelRes.reason,
    channelCheckError: channelRes.error,
    channelUrl: REQUIRED_CHANNEL_URL,
    channelUsername: 'infonongkrongzone',
  };
}

async function requireOwnerAndChannelGate(
  sb: SupabaseClient,
  player: any
): Promise<
  | { ok: true }
  | {
      ok: false;
      follows_owner: boolean;
      joined_channel: boolean;
      message: string;
    }
> {
  if (!player || isUnlimitedOwner(player)) {
    return { ok: true };
  }
  const playerId = String(player.id || '');
  const isWebSession =
    player?._authMode === 'web' ||
    (player?.auth_source === 'web' && !player?.telegram_id);
  const cacheKey = playerId ? `${playerId}:${isWebSession ? 'web' : 'tg'}` : '';
  const cached = cacheKey ? gateStatusCache.get(cacheKey) : undefined;
  if (cached && cached.ok && Date.now() - cached.ts < 30 * 1000) {
    return { ok: true };
  }

  const gate = await resolveOwnerAndFollowStatus(sb, player, { forceChannelRefresh: false });
  if (gate.followsOwner && gate.joinedChannel) {
    if (cacheKey) {
      gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
    }
    return { ok: true };
  }

  if (cacheKey) {
    gateStatusCache.delete(cacheKey);
  }
  return {
    ok: false,
    follows_owner: gate.followsOwner,
    joined_channel: gate.joinedChannel,
    message: !gate.followsOwner
      ? 'Kamu wajib follow akun Owner Faiz terlebih dahulu untuk menggunakan Nongkrong Zone.'
      : 'Kamu wajib bergabung ke channel @infonongkrongzone terlebih dahulu untuk menggunakan Nongkrong Zone.',
  };
}

let legacyOwnerCleanupPromise: Promise<void> | null = null;
let legacyOwnerCleaned = false;

function isLegacyDuplicateOwnerRow(row: any): boolean {
  if (!row) return false;
  const hasTg =
    row.telegram_id !== null &&
    row.telegram_id !== undefined &&
    Number(row.telegram_id) > 0;
  if (hasTg) return false;
  const uname = String(row.username || '').trim().toLowerCase();
  const name = String(row.name || '').trim().toLowerCase();
  return uname === 'afz' || name === 'faiz owner';
}

async function cleanupLegacyDuplicateOwnerAccount(sb: SupabaseClient): Promise<void> {
  if (legacyOwnerCleaned) return;
  if (legacyOwnerCleanupPromise) return legacyOwnerCleanupPromise;

  legacyOwnerCleanupPromise = (async () => {
    try {
      const [{ data: realOwner }, { data: legacyRows }] = await Promise.all([
        sb.from('players').select('*').eq('telegram_id', OWNER_TELEGRAM_ID).maybeSingle(),
        sb
          .from('players')
          .select('*')
          .is('telegram_id', null)
          .or('username.ilike.afz,name.ilike.Faiz Owner'),
      ]);

      if (!realOwner || !legacyRows || legacyRows.length === 0) {
        legacyOwnerCleaned = true;
        return;
      }

      const targetOwnerId = realOwner.id;
      for (const legacy of legacyRows) {
        if (!legacy?.id || legacy.id === targetOwnerId || !isLegacyDuplicateOwnerRow(legacy)) {
          continue;
        }
        const legacyId = legacy.id;

        const safeUpdate = async (table: string, col: string) => {
          try {
            await sb.from(table).update({ [col]: targetOwnerId }).eq(col, legacyId);
          } catch {
            // ignore missing tables or unique conflicts
          }
        };
        const safeDelete = async (table: string, col: string) => {
          try {
            await sb.from(table).delete().eq(col, legacyId);
          } catch {
            // ignore missing tables or constraint checks
          }
        };

        await Promise.allSettled([
          safeUpdate('posts', 'player_id'),
          safeUpdate('post_comments', 'player_id'),
          safeUpdate('stories', 'player_id'),
          safeUpdate('messages', 'sender_id'),
          safeUpdate('messages', 'receiver_id'),
          safeUpdate('notifications', 'user_id'),
          safeUpdate('notifications', 'to_player_id'),
          safeUpdate('notifications', 'from_player_id'),
          safeUpdate('transactions', 'sender_id'),
          safeUpdate('transactions', 'receiver_id'),
          safeUpdate('transactions', 'from_player_id'),
          safeUpdate('transactions', 'to_player_id'),
          safeUpdate('broadcasts', 'created_by'),
          safeUpdate('giveaways', 'created_by'),
          safeUpdate('follows', 'following_id'),
          safeUpdate('follows', 'follower_id'),
          safeUpdate('post_likes', 'player_id'),
          safeUpdate('story_views', 'player_id'),
          safeUpdate('story_reacts', 'player_id'),
          safeUpdate('player_borders', 'player_id'),
          safeUpdate('group_members', 'player_id'),
          safeUpdate('giveaway_claims', 'user_id'),
          safeUpdate('giveaway_claims', 'player_id'),
        ]);

        // Prevent accidental self-follow if legacy followed realOwner
        try {
          await sb
            .from('follows')
            .delete()
            .eq('follower_id', targetOwnerId)
            .eq('following_id', targetOwnerId);
        } catch {
          // ignore
        }

        // Remove any remaining conflicting/junction rows still pointing to legacyId
        await Promise.allSettled([
          safeDelete('post_likes', 'player_id'),
          safeDelete('story_views', 'player_id'),
          safeDelete('story_reacts', 'player_id'),
          safeDelete('follows', 'follower_id'),
          safeDelete('follows', 'following_id'),
          safeDelete('blocks', 'blocker_id'),
          safeDelete('blocks', 'blocked_id'),
          safeDelete('group_members', 'player_id'),
          safeDelete('player_borders', 'player_id'),
          safeDelete('giveaway_claims', 'user_id'),
          safeDelete('giveaway_claims', 'player_id'),
          safeDelete('profiles', 'id'),
        ]);

        try {
          await sb.from('profiles').delete().is('telegram_id', null).ilike('username', 'afz');
        } catch {
          // ignore
        }

        const { error: delErr } = await sb.from('players').delete().eq('id', legacyId);
        if (delErr) {
          console.warn('[cleanupLegacyDuplicateOwnerAccount] Failed deleting legacy owner row:', delErr.message);
        }
      }
      legacyOwnerCleaned = true;
    } catch (err: any) {
      console.warn('[cleanupLegacyDuplicateOwnerAccount] Warning:', err?.message || err);
    } finally {
      legacyOwnerCleanupPromise = null;
    }
  })();

  return legacyOwnerCleanupPromise;
}

let cachedAppPromise: Promise<express.Express> | null = null;

export async function createApp(): Promise<express.Express> {
  if (cachedAppPromise) return cachedAppPromise;
  cachedAppPromise = (async () => {
  try {
    getSqliteDb();
    syncUploadsAndMediaTable(UPLOADS_DIR);
    void migrateFromSupabaseIfConfigured()
      .then((syncRes) => {
        if (syncRes?.totalImported > 0) {
          invalidatePlayerAuthCache();
          invalidateCatalogStateCache();
          invalidateGlobalStickersCache();
          invalidateFeedCache();
          invalidateStoriesCache();
          ownerRowCache = null;
        }
      })
      .catch(() => {});
  } catch (err) {
    console.error('[db] SQLite init failed:', err);
  }
  const startupSb = getSupabase();
  if (startupSb) {
    void cleanupLegacyDuplicateOwnerAccount(startupSb).catch(() => {});
    void Promise.allSettled([detectSchemaCaps(startupSb), getCachedBorders(startupSb), getCachedOwnerRow(startupSb)]);
  }
  const app = express();
  app.set('trust proxy', 1);

  // Lightweight gzip compression for JSON/text responses > 1KB
  app.use((req: Request, res: Response, next: (e?: any) => void) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (
      !/\bgzip\b/i.test(acceptEnc) ||
      req.path.startsWith('/api/media/') ||
      req.path.startsWith('/api/music/stream/') ||
      req.path.startsWith('/uploads/')
    ) {
      return next();
    }
    const origJson = res.json.bind(res);
    (res as any).json = (body: any) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (jsonStr.length < 1024 || res.headersSent) {
          return origJson(body);
        }
        const gz = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'));
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        return res.send(gz);
      } catch {
        return origJson(body);
      }
    };
    return next();
  });

  app.use((req: any, _res: Response, next: (e?: any) => void) => {
    if (req.body !== undefined && !req._body) {
      req._body = true;
    }
    return next();
  });
  app.use(express.json({ limit: '75mb' }));
  app.use((err: any, _req: Request, res: Response, next: (e?: any) => void) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Format JSON tidak valid' });
    }
    return next(err);
  });

  app.use('/api', (req: Request, res: Response, next: (e?: any) => void) => {
    if (req.path.startsWith('/media/') || req.path.startsWith('/music/stream/')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // CSRF defense-in-depth for cookie-only mutating requests
    const method = req.method.toUpperCase();
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
      !req.path.startsWith('/auth/') &&
      req.path !== '/upload'
    ) {
      const hasBearer = Boolean((req.header('authorization') || '').startsWith('Bearer '));
      const hasCookie = Boolean(parseSessionCookie(req));
      if (!hasBearer && hasCookie) {
        const hasXhr = req.header('x-requested-with') === 'XMLHttpRequest';
        const host = String(req.header('host') || '').toLowerCase();
        const origin = String(req.header('origin') || '').toLowerCase();
        const referer = String(req.header('referer') || '').toLowerCase();
        const matchesHost = Boolean(
          host && ((origin && origin.includes(host)) || (referer && referer.includes(host)))
        );
        if (!hasXhr && !matchesHost) {
          return res.status(403).json({ error: 'CSRF validation failed' });
        }
      }
    }
    return next();
  });

  // Cached binary media endpoints for stored base64 avatars/posts/stories (prevents 500KB+ JSON polls)
  app.get('/api/media/avatar/:playerId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).end();
    const playerId = String(req.params.playerId || '').trim();
    if (!isUuid(playerId)) return res.status(400).end();
    try {
      const caps = await detectAuthSchemaCaps(sb);
      const selectCols = caps.hasTelegramAvatarCol ? 'avatar_url, telegram_avatar_url' : 'avatar_url';
      const { data: row } = await sb
        .from('players')
        .select(selectCols)
        .eq('id', playerId)
        .maybeSingle();
      const raw = (row as any)?.avatar_url || (row as any)?.telegram_avatar_url || null;
      const parsed = parseDataUrlBuffer(raw);
      if (parsed) {
        res.setHeader('Content-Type', parsed.mime);
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
        return res.send(parsed.buffer);
      }
      if (typeof raw === 'string' && /^https?:\/\//i.test(raw)) {
        return res.redirect(302, raw);
      }
      return res.status(404).end();
    } catch {
      return res.status(500).end();
    }
  });

  app.get('/api/media/post/:postId/:idx', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).end();
    const postId = String(req.params.postId || '').trim();
    const idx = Math.max(0, Math.min(20, Number(req.params.idx) || 0));
    if (!isUuid(postId)) return res.status(400).end();
    try {
      const caps = await detectSchemaCaps(sb);
      const selectCols =
        [caps.postsMediaUrls ? 'media_urls' : '', caps.postsMediaUrl ? 'media_url' : '']
          .filter(Boolean)
          .join(', ') || 'media_urls';
      const { data: row } = await sb
        .from('posts')
        .select(selectCols)
        .eq('id', postId)
        .maybeSingle();
      const urls =
        Array.isArray((row as any)?.media_urls) && (row as any).media_urls.length > 0
          ? (row as any).media_urls
          : (row as any)?.media_url
            ? [(row as any).media_url]
            : [];
      const raw = urls[idx] || null;
      const parsed = parseDataUrlBuffer(raw);
      if (parsed) {
        res.setHeader('Content-Type', parsed.mime);
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
        return res.send(parsed.buffer);
      }
      if (typeof raw === 'string' && /^https?:\/\//i.test(raw)) {
        return res.redirect(302, raw);
      }
      return res.status(404).end();
    } catch {
      return res.status(500).end();
    }
  });

  app.get('/api/media/story/:storyId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).end();
    const storyId = String(req.params.storyId || '').trim();
    if (!isUuid(storyId)) return res.status(400).end();
    try {
      const { data: row } = await sb
        .from('stories')
        .select('media_url')
        .eq('id', storyId)
        .maybeSingle();
      const raw = row?.media_url || null;
      const parsed = parseDataUrlBuffer(raw);
      if (parsed) {
        res.setHeader('Content-Type', parsed.mime);
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
        return res.send(parsed.buffer);
      }
      if (typeof raw === 'string' && /^https?:\/\//i.test(raw)) {
        return res.redirect(302, raw);
      }
      return res.status(404).end();
    } catch {
      return res.status(500).end();
    }
  });

  // Serve uploaded files safely with path traversal confinement + SQLite media fallback
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(req.params.filename);
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (fs.existsSync(resolved)) {
      return res.sendFile(resolved);
    }
    try {
      const db = getSqliteDb();
      const row = db
        .prepare('SELECT mime_type, data_base64 FROM media WHERE filename = ? OR id = ? LIMIT 1')
        .get(filename, filename) as { mime_type?: string; data_base64?: string } | undefined;
      if (row?.data_base64) {
        const parsed = parseDataUrlBuffer(row.data_base64);
        if (parsed) {
          res.setHeader('Content-Type', parsed.mime || row.mime_type || 'application/octet-stream');
          res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
          return res.send(parsed.buffer);
        }
      }
    } catch {
      // ignore SQLite media lookup errors
    }
    return res.status(404).json({ error: 'File not found' });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      supabaseConfigured: true,
      databaseConfigured: true,
      storageMode: 'sqlite',
      missing: [],
    });
  });

  // Upload photo/video/audio -> local /uploads + SQLite media persistence
  app.post('/api/upload', async (req: Request, res: Response) => {
    try {
      const { mimeType, dataBase64 } = req.body || {};
      if (typeof mimeType !== 'string' || typeof dataBase64 !== 'string') {
        return res.status(400).json({ error: 'Invalid upload payload' });
      }
      const allowedMimes: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/heic': 'heic',
        'image/heif': 'heif',
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/quicktime': 'mov',
        'video/x-m4v': 'm4v',
        'video/3gpp': '3gp',
        'audio/mpeg': 'mp3',
        'audio/mp3': 'mp3',
        'audio/mp4': 'm4a',
        'audio/x-m4a': 'm4a',
        'audio/aac': 'aac',
        'audio/wav': 'wav',
        'audio/ogg': 'ogg',
        'audio/opus': 'ogg',
        'audio/webm': 'webm',
        'audio/flac': 'flac',
      };
      const baseMime = mimeType.split(';')[0].trim().toLowerCase();
      const ext = allowedMimes[baseMime];
      if (!ext) {
        return res.status(400).json({ error: 'Tipe file tidak didukung' });
      }
      const cleaned = dataBase64.replace(/^data:[^;]+(?:;[^;,]+)*;base64,/i, '');
      const buffer = Buffer.from(cleaned, 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 50 * 1024 * 1024) {
        return res.status(400).json({ error: 'Ukuran file maksimal 50MB' });
      }

      const fileName = `${crypto.randomUUID()}.${ext}`;
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      const targetPath = path.resolve(UPLOADS_DIR, fileName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid filename' });
      }
      fs.writeFileSync(targetPath, buffer);

      if (IS_SERVERLESS || buffer.byteLength <= 15 * 1024 * 1024) {
        try {
          const db = getSqliteDb();
          db.prepare(
            'INSERT OR REPLACE INTO media (id, filename, mime_type, data_base64, url, created_at) VALUES (?, ?, ?, ?, ?, ?)'
          ).run(
            fileName,
            fileName,
            baseMime,
            `data:${baseMime};base64,${buffer.toString('base64')}`,
            `/uploads/${fileName}`,
            new Date().toISOString()
          );
        } catch {
          // non-fatal if disk upload already succeeded
        }
      }

      return res.json({
        url: `/uploads/${fileName}`,
        mediaType: baseMime.split('/')[0],
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Upload gagal' });
    }
  });

  // Borders (read directly from Supabase `borders` and `player_borders`)
  app.get('/api/borders', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await resolveViewerOrGuest(sb, req);
      const [bordersRes, pbRes, ownedMetaRes, catalogStates] = await Promise.all([
        getCachedBorders(sb),
        me?.id
          ? sb.from('player_borders').select('*, borders(*)').eq('player_id', me.id)
          : Promise.resolve({ data: [] as any[], error: null }),
        me?.id
          ? sb
              .from('notifications')
              .select('title')
              .eq('type', 'border_owned')
              .eq('from_player_id', me.id)
          : Promise.resolve({ data: [] as any[], error: null }),
        fetchCatalogStateMap(sb),
      ]);

      if (bordersRes.error) {
        console.error('[GET /api/borders] borders table query failed:', bordersRes.error);
        return res.status(500).json({
          error: bordersRes.error.message || 'Gagal membaca tabel borders',
          details: bordersRes.error,
        });
      }
      if (pbRes.error) {
        console.error('[GET /api/borders] player_borders query failed:', pbRes.error);
      }

      const allRawBorders = bordersRes.data || [];
      const bannedNames = new Set(['RAJIN CHECK-IN', 'MISI SELESAI']);

      const allBorders = allRawBorders.filter((b: any) => {
        const upperName = String(b.name || '').trim().toUpperCase();
        const upperId = String(b.id || '').trim().toUpperCase();
        if (bannedNames.has(upperName)) return false;
        if (upperName.includes('NOBAR')) return false;
        const st = catalogStates.get(`border:${String(b.id || '').trim()}`);
        if (st === 'archived' || st === 'deleted') return false;
        const isFaizOwnerCard = upperId === 'FAIZ_OWNER' || upperName === 'FAIZ GANTENG';
        if (isFaizOwnerCard && !me?.is_owner) return false;
        // FAIZ_SPIDERMAN stays visible to everyone so regular users see "KHUSUS OWNER" and Owner gets it free
        return true;
      });

      const ownedRows = pbRes.data || [];
      const activeBorderIdSet = new Set<string>(allBorders.map((b: any) => String(b.id)));
      const ownedSet = new Set<string>(
        ownedRows
          .map((r: any) => String(r.border_id))
          .filter((id: string) => {
            const st = catalogStates.get(`border:${id}`);
            return st !== 'deleted' && st !== 'archived' && activeBorderIdSet.has(id);
          })
      );
      for (const meta of ownedMetaRes.data || []) {
        if (meta?.title) {
          const id = String(meta.title);
          const st = catalogStates.get(`border:${id}`);
          if (st !== 'deleted' && st !== 'archived' && activeBorderIdSet.has(id)) {
            ownedSet.add(id);
          }
        }
      }
      if (me?.is_owner) {
        for (const b of allBorders) {
          ownedSet.add(String(b.id));
        }
      }

      const borders = allBorders.map((b: any) => {
        const upperName = String(b.name || '').trim().toUpperCase();
        const upperId = String(b.id || '').trim().toUpperCase();
        const isOwnerOnly =
          Boolean(b.is_owner_only) ||
          upperId === 'FAIZ_OWNER' ||
          upperId === 'FAIZ_SPIDERMAN' ||
          upperName === 'FAIZ GANTENG' ||
          upperName === 'FAIZ SPIDERMAN';
        return {
          ...b,
          is_owner_only: isOwnerOnly,
          owned: ownedSet.has(String(b.id)),
        };
      });

      const collectionMap = new Map<string, any>();
      if (me?.is_owner) {
        for (const b of borders) {
          collectionMap.set(String(b.id), b);
        }
      } else {
        for (const r of ownedRows) {
          const item = allBorders.find((b: any) => String(b.id) === String(r.border_id));
          if (item) collectionMap.set(String(item.id), { ...item, owned: true });
        }
        for (const bid of ownedSet) {
          if (!collectionMap.has(bid)) {
            const item = allBorders.find((b: any) => String(b.id) === bid);
            if (item) collectionMap.set(String(item.id), { ...item, owned: true });
          }
        }
      }
      const collectionBorders = Array.from(collectionMap.values());

      return res.json({
        borders,
        collectionBorders,
        ownedIds: Array.from(ownedSet),
        equippedBorderId:
          me?.border_id && activeBorderIdSet.has(String(me.border_id)) ? me.border_id : null,
        coins: me?.is_owner ? OWNER_COINS : Number(me?.coins || 0),
        rawCount: allRawBorders.length,
        rlsHint:
          allRawBorders.length === 0 && !process.env.SUPABASE_SERVICE_ROLE_KEY
            ? 'Tabel borders mengembalikan 0 baris ke anon key. Pastikan RLS tabel borders dimatikan atau buat policy SELECT using (true).'
            : null,
      });
    } catch (err: any) {
      console.error('[GET /api/borders ERROR]', err);
      return res.status(500).json({ error: err?.message || 'Gagal memuat border' });
    }
  });

  app.post('/api/borders/buy', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const borderId = typeof req.body?.border_id === 'string' ? req.body.border_id.trim() : '';
      if (!borderId) return res.status(400).json({ error: 'Border tidak valid' });

      const catalogStates = await fetchCatalogStateMap(sb);
      const bState = catalogStates.get(`border:${borderId}`);
      if (bState === 'archived' || bState === 'deleted') {
        return res.status(404).json({ error: 'Border sedang diarsipkan atau sudah dihapus' });
      }
      let { data: border, error: bErr } = await sb
        .from('borders')
        .select('*')
        .eq('id', borderId)
        .maybeSingle();
      if (bErr) throw bErr;
      if (!border) {
        border = findSyntheticBorderById(borderId);
      }
      if (!border) return res.status(404).json({ error: 'Border tidak ditemukan' });

      const upperName = String(border.name || '').trim().toUpperCase();
      const upperId = String(border.id || '').trim().toUpperCase();
      const isOwnerOnly =
        Boolean(border.is_owner_only) ||
        upperId === 'FAIZ_OWNER' ||
        upperId === 'FAIZ_SPIDERMAN' ||
        upperName === 'FAIZ GANTENG' ||
        upperName === 'FAIZ SPIDERMAN';
      if (isOwnerOnly && !me.is_owner) {
        return res.status(403).json({ error: 'Khusus Owner' });
      }
      if (upperName === 'RAJIN CHECK-IN' || upperName === 'MISI SELESAI' || upperName.includes('NOBAR')) {
        return res.status(400).json({ error: 'Border tidak tersedia' });
      }

      // Owner never pays coins; free access to all borders
      if (me.is_owner) {
        return res.json({
          ok: true,
          coins: OWNER_COINS,
          border,
        });
      }

      const [{ data: existingOwned }, { data: existingMetaOwned }] = await Promise.all([
        sb
          .from('player_borders')
          .select('border_id')
          .eq('player_id', me.id)
          .eq('border_id', border.id)
          .maybeSingle(),
        sb
          .from('notifications')
          .select('id')
          .eq('type', 'border_owned')
          .eq('from_player_id', me.id)
          .eq('title', border.id)
          .maybeSingle(),
      ]);

      if (existingOwned || existingMetaOwned) {
        return res.status(400).json({ error: 'Border sudah dimiliki' });
      }

      const price = Number(border.price_coins || 0);
      const currentCoins = resolveRowBalance(me);
      if (currentCoins < price) {
        return res.status(400).json({ error: 'Coin tidak cukup' });
      }

      const newCoins = currentCoins - price;
      const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, newCoins);
      if (!updatedPlayer) {
        return res.status(400).json({ error: 'Coin tidak cukup' });
      }

      const { error: insErr } = await sb
        .from('player_borders')
        .upsert(
          { player_id: me.id, border_id: border.id },
          { onConflict: 'player_id,border_id' }
        );
      if (insErr) {
        // Fallback if synthetic border ID isn't in `borders` table FK
        await sb.from('notifications').insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'border_owned',
          title: border.id,
          message: border.name,
          post_id: null,
          is_read: true,
        });
      }

      await syncProfilesTable(sb, updatedPlayer);

      return res.json({
        ok: true,
        coins: resolveRowBalance(updatedPlayer),
        border,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal membeli border' });
    }
  });

  app.post('/api/borders/equip', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const borderId = typeof req.body?.border_id === 'string' ? req.body.border_id.trim() : '';
      if (!borderId) return res.status(400).json({ error: 'Border tidak valid' });

      let { data: border } = await sb
        .from('borders')
        .select('*')
        .eq('id', borderId)
        .maybeSingle();
      if (!border) {
        border = findSyntheticBorderById(borderId);
      }
      if (!border) return res.status(404).json({ error: 'Border tidak ditemukan' });

      const upperName = String(border.name || '').trim().toUpperCase();
      const upperId = String(border.id || '').trim().toUpperCase();
      const isOwnerOnly =
        Boolean(border.is_owner_only) ||
        upperId === 'FAIZ_OWNER' ||
        upperId === 'FAIZ_SPIDERMAN' ||
        upperName === 'FAIZ GANTENG' ||
        upperName === 'FAIZ SPIDERMAN';
      if (isOwnerOnly && !me.is_owner) {
        return res.status(403).json({ error: 'Khusus Owner' });
      }

      if (!me.is_owner) {
        const [{ data: ownedRow }, { data: ownedMeta }] = await Promise.all([
          sb
            .from('player_borders')
            .select('border_id')
            .eq('player_id', me.id)
            .eq('border_id', border.id)
            .maybeSingle(),
          sb
            .from('notifications')
            .select('id')
            .eq('type', 'border_owned')
            .eq('from_player_id', me.id)
            .eq('title', border.id)
            .maybeSingle(),
        ]);
        if (!ownedRow && !ownedMeta) {
          return res.status(403).json({ error: 'Kamu belum memiliki border ini' });
        }
      }

      const { data: updated, error: uErr } = await sb
        .from('players')
        .update({ border_id: border.id })
        .eq('id', me.id)
        .select('*')
        .single();
      if (uErr) throw uErr;

      invalidatePlayerAuthCache(me.id);
      invalidateFeedCache();
      invalidateStoriesCache();
      if (isUnlimitedOwner(updated)) {
        ownerRowCache = { ts: Date.now(), row: updated };
      }
      const enrichedPlayer = await enrichPlayerStats(sb, updated, me.id);
      broadcastToAll('player:updated', { player: enrichedPlayer });

      return res.json({
        ok: true,
        border_id: updated.border_id,
        player: enrichedPlayer,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memakai border' });
    }
  });

  // Transfer Coins between users with Owner Infinity rule, transactions log, & real-time notification
  app.post('/api/coins/transfer', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const rawAmount = Number(req.body?.amount);
      if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount <= 0) {
        return res.status(400).json({ error: 'Jumlah coin harus lebih dari 0' });
      }
      if (rawAmount > 1_000_000_000) {
        return res.status(400).json({ error: 'Jumlah coin melebihi batas maksimal' });
      }
      const amount = Math.trunc(rawAmount);

      const rawToId = typeof req.body?.to_player_id === 'string' ? req.body.to_player_id.trim() : '';
      const rawToUsername =
        typeof req.body?.to_username === 'string'
          ? req.body.to_username.trim().replace(/^@/, '')
          : '';

      if (!rawToId && !rawToUsername) {
        return res.status(400).json({ error: 'Pilih penerima transfer terlebih dahulu' });
      }

      let recipientRow: any = null;
      if (rawToId) {
        if (!isUuid(rawToId)) {
          return res.status(400).json({ error: 'ID penerima tidak valid' });
        }
        const { data } = await sb
          .from('players')
          .select('*')
          .eq('id', rawToId)
          .eq('is_banned', false)
          .maybeSingle();
        recipientRow = data;
      } else {
        const { data } = await sb
          .from('players')
          .select('*')
          .ilike('username', rawToUsername)
          .eq('is_banned', false)
          .maybeSingle();
        recipientRow = data;
      }

      if (!recipientRow) {
        return res.status(404).json({ error: 'Pengguna tujuan tidak ditemukan' });
      }

      if (recipientRow.id === me.id) {
        return res.status(400).json({ error: 'Tidak boleh transfer ke diri sendiri' });
      }

      const { data: freshSender, error: senderFetchErr } = await sb
        .from('players')
        .select('*')
        .eq('id', me.id)
        .eq('is_banned', false)
        .maybeSingle();
      if (senderFetchErr) throw senderFetchErr;
      if (!freshSender) {
        return res.status(404).json({ error: 'Akun pengirim tidak ditemukan' });
      }

      const senderIsOwner = isUnlimitedOwner(freshSender);
      const recipientIsOwner = isUnlimitedOwner(recipientRow);

      let senderCoinsAfter = OWNER_COINS;
      let updatedSenderRow = freshSender;

      if (!senderIsOwner) {
        const currentSenderCoins = resolveRowBalance(freshSender);
        if (currentSenderCoins < amount) {
          return res.status(400).json({ error: 'Saldo tidak cukup' });
        }
        const nextSenderCoins = currentSenderCoins - amount;
        const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextSenderCoins);
        if (!deductedSender) {
          return res.status(400).json({ error: 'Saldo tidak cukup' });
        }
        updatedSenderRow = deductedSender;
        senderCoinsAfter = resolveRowBalance(deductedSender);
      }

      let recipientCoinsAfter = OWNER_COINS;
      let updatedRecipientRow = recipientRow;

      if (!recipientIsOwner) {
        const currentRecipientCoins = resolveRowBalance(recipientRow);
        const nextRecipientCoins = currentRecipientCoins + amount;
        let creditedRecipient: any = null;
        try {
          creditedRecipient = await updatePlayerCoinsAndBalance(sb, recipientRow.id, nextRecipientCoins);
        } catch (creditErr: any) {
          if (!senderIsOwner) {
            await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {});
          }
          throw creditErr;
        }
        if (!creditedRecipient) {
          if (!senderIsOwner) {
            await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {});
          }
          throw new Error('Gagal menambahkan saldo penerima');
        }
        updatedRecipientRow = creditedRecipient;
        recipientCoinsAfter = resolveRowBalance(creditedRecipient);
      }

      await Promise.all([
        !senderIsOwner ? syncProfilesTable(sb, updatedSenderRow) : Promise.resolve(),
        !recipientIsOwner ? syncProfilesTable(sb, updatedRecipientRow) : Promise.resolve(),
      ]);

      const transactionRecorded = await recordTransferTransaction(sb, {
        senderId: me.id,
        recipientId: recipientRow.id,
        amount,
        senderUsername: me.username,
        recipientUsername: recipientRow.username,
        txType: 'transfer',
        note: `Transfer ke @${recipientRow.username}`,
      });

      const notifMessage = `Kamu menerima ${formatCoinsId(amount)} coin dari @${me.username}`;
      const notif = await insertNotificationSafe(sb, {
        toPlayerId: recipientRow.id,
        fromPlayerId: me.id,
        type: 'transfer',
        title: 'Terima Coin',
        message: notifMessage,
      });

      const normSender = normalizePlayer(updatedSenderRow);
      if (notif) {
        broadcastToPlayer(recipientRow.id, 'notification:new', {
          ...notif,
          title: notif.title || 'Terima Coin',
          message: notif.message || notifMessage,
          from_player: normSender,
        });
      }
      broadcastToPlayer(recipientRow.id, 'coin:transfer_received', {
        amount,
        from_player: normSender,
        new_coins: recipientCoinsAfter,
        notification_id: notif?.id || null,
        title: 'Terima Coin',
        message: notifMessage,
      });

      const nobarRoomId =
        typeof req.body?.nobar_room_id === 'string' ? req.body.nobar_room_id.trim() : '';
      if (nobarRoomId) {
        try {
          await triggerNobarSupportAnnouncement(sb, {
            roomId: nobarRoomId,
            kind: 'coin',
            senderRow: updatedSenderRow,
            recipientRow: updatedRecipientRow,
            coinAmount: amount,
          });
        } catch {
          // non-fatal
        }
      }

      return res.json({
        ok: true,
        amount,
        senderCoins: senderCoinsAfter,
        recipient: normalizePlayer(updatedRecipientRow),
        transactionRecorded,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal mengirim coin' });
    }
  });

  // Public Realtime config (disabled cleanly now that DB runs on SQLite + built-in /ws WebSocket)
  app.get('/api/realtime-config', (_req: Request, res: Response) => {
    return res.json({ enabled: false, url: null, anonKey: null });
  });

  // =========================================================================
  // OWNER PANEL: Broadcasts, Giveaways (Bagi-Bagi Coin WIB), & Stats
  // =========================================================================
  async function fetchAllBroadcasts(sb: SupabaseClient): Promise<BroadcastRow[]> {
    const { data, error } = await sb
      .from('broadcasts')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      return data.map((b: any) => ({
        id: b.id,
        title: String(b.title || 'Pengumuman Owner'),
        message: String(b.message || ''),
        scheduled_at: b.scheduled_at || b.created_at,
        is_active: Boolean(b.is_active),
        created_by: b.created_by ?? null,
        created_at: b.created_at,
      }));
    }
    if (error && !isMissingRelationError(error)) {
      throw error;
    }
    return readOwnerPanelFallback().broadcasts.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  async function fetchAllGiveaways(sb: SupabaseClient): Promise<{
    giveaways: GiveawayRow[];
    claims: GiveawayClaimRow[];
  }> {
    const [gRes, cRes] = await Promise.all([
      sb.from('giveaways').select('*').order('scheduled_at', { ascending: true }),
      sb.from('giveaway_claims').select('*').order('claimed_at', { ascending: false }),
    ]);

    if (!gRes.error && !cRes.error && Array.isArray(gRes.data) && Array.isArray(cRes.data)) {
      return {
        giveaways: gRes.data.map((g: any) => ({
          id: g.id,
          amount_per_user: Number(g.amount_per_user || 0),
          max_winners: Number(g.max_winners || 0),
          claimed_count: Number(g.claimed_count || 0),
          scheduled_at: g.scheduled_at,
          status: String(g.status || 'scheduled'),
          created_by: g.created_by ?? null,
          created_at: g.created_at,
        })),
        claims: cRes.data.map((c: any) => ({
          id: c.id,
          giveaway_id: c.giveaway_id,
          user_id: c.user_id,
          amount: Number(c.amount || 0),
          claimed_at: c.claimed_at || c.created_at,
        })),
      };
    }

    if (gRes.error && !isMissingRelationError(gRes.error)) {
      throw gRes.error;
    }
    if (cRes.error && !isMissingRelationError(cRes.error)) {
      throw cRes.error;
    }

    const fb = readOwnerPanelFallback();
    return {
      giveaways: [...fb.giveaways].sort(
        (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      ),
      claims: [...fb.claims].sort(
        (a, b) => new Date(b.claimed_at).getTime() - new Date(a.claimed_at).getTime()
      ),
    };
  }

  async function fetchOwnerStats(sb: SupabaseClient) {
    const todayStartIso = getWibTodayStartIso();
    const [playersRes, txRes] = await Promise.all([
      sb.from('players').select('id, username, role, is_owner, telegram_id, coins, balance, is_banned'),
      sb
        .from('transactions')
        .select('amount, tx_type, created_at')
        .gte('created_at', todayStartIso),
    ]);

    const playerRows = (playersRes.data || []).filter(
      (p: any) => !p.is_banned && !isLegacyDuplicateOwnerRow(p)
    );
    const totalUsers = playerRows.length;
    const totalCoinsCirculating = playerRows.reduce((sum: number, p: any) => {
      if (isUnlimitedOwner(p)) return sum;
      return sum + resolveRowBalance(p);
    }, 0);

    const txRows = (txRes.data || []).filter(
      (t: any) => !t.tx_type || String(t.tx_type).toLowerCase() === 'transfer'
    );
    const todayTransfersCount = txRows.length;
    const todayTransfersVolume = txRows.reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

    return {
      totalUsers,
      totalCoinsCirculating,
      todayTransfersCount,
      todayTransfersVolume,
    };
  }

  async function fetchBorderDropMetaMap(sb: SupabaseClient): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const fb = readOwnerPanelFallback();
    if (fb.borderMeta) {
      for (const [gid, bid] of Object.entries(fb.borderMeta)) {
        if (gid && bid) map.set(gid, String(bid));
      }
    }
    const { data } = await sb
      .from('notifications')
      .select('title, message')
      .eq('type', 'border_drop_meta')
      .limit(500);
    for (const row of data || []) {
      const rawTitle = String(row.title || '').trim();
      const rawMsg = String(row.message || '').trim();
      if (rawTitle.includes('::')) {
        const [gid, bid] = rawTitle.split('::');
        if (gid && (rawMsg || bid)) {
          map.set(gid, rawMsg || bid);
        }
      } else if (rawTitle && rawMsg) {
        map.set(rawTitle, rawMsg);
      }
    }
    return map;
  }

  async function saveBorderDropMeta(sb: SupabaseClient, ownerPlayerId: string, giveawayId: string, borderId: string) {
    const fb = readOwnerPanelFallback();
    fb.borderMeta = { ...(fb.borderMeta || {}), [giveawayId]: borderId };
    writeOwnerPanelFallback(fb);

    const payloads: Array<Record<string, any>> = [
      {
        user_id: ownerPlayerId,
        to_player_id: ownerPlayerId,
        from_player_id: ownerPlayerId,
        type: 'border_drop_meta',
        title: `${giveawayId}::${borderId}`,
        message: borderId,
        is_read: true,
      },
      {
        to_player_id: ownerPlayerId,
        from_player_id: ownerPlayerId,
        type: 'border_drop_meta',
        title: `${giveawayId}::${borderId}`,
        is_read: true,
      },
    ];
    for (const payload of payloads) {
      const { error } = await sb.from('notifications').insert(payload);
      if (!error) return;
      const msg = String(error.message || '');
      if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
    }
  }

  async function fetchGiftDropMetaMap(sb: SupabaseClient): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const fb = readOwnerPanelFallback();
    if (fb.giftMeta) {
      for (const [gid, giftId] of Object.entries(fb.giftMeta)) {
        if (gid && giftId) map.set(gid, String(giftId));
      }
    }
    const { data } = await sb
      .from('notifications')
      .select('title, message')
      .eq('type', 'gift_drop_meta')
      .limit(500);
    for (const row of data || []) {
      const rawTitle = String(row.title || '').trim();
      const rawMsg = String(row.message || '').trim();
      if (rawTitle.includes('::')) {
        const [gid, giftId] = rawTitle.split('::');
        if (gid && (rawMsg || giftId)) {
          map.set(gid, rawMsg || giftId);
        }
      } else if (rawTitle && rawMsg) {
        map.set(rawTitle, rawMsg);
      }
    }
    return map;
  }

  async function saveGiftDropMeta(sb: SupabaseClient, ownerPlayerId: string, giveawayId: string, giftId: string) {
    const fb = readOwnerPanelFallback();
    fb.giftMeta = { ...(fb.giftMeta || {}), [giveawayId]: giftId };
    writeOwnerPanelFallback(fb);

    const payloads: Array<Record<string, any>> = [
      {
        user_id: ownerPlayerId,
        to_player_id: ownerPlayerId,
        from_player_id: ownerPlayerId,
        type: 'gift_drop_meta',
        title: `${giveawayId}::${giftId}`,
        message: giftId,
        is_read: true,
      },
      {
        to_player_id: ownerPlayerId,
        from_player_id: ownerPlayerId,
        type: 'gift_drop_meta',
        title: `${giveawayId}::${giftId}`,
        is_read: true,
      },
    ];
    for (const payload of payloads) {
      const { error } = await sb.from('notifications').insert(payload);
      if (!error) return;
      const msg = String(error.message || '');
      if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
    }
  }

  async function cleanupGiveawayById(sb: SupabaseClient, id: string) {
    if (!id) return;
    await Promise.allSettled([
      sb.from('notifications').delete().eq('type', 'border_drop_meta').like('title', `${id}::%`),
      sb.from('notifications').delete().eq('type', 'border_drop_meta').eq('title', id),
      sb.from('notifications').delete().eq('type', 'gift_drop_meta').like('title', `${id}::%`),
      sb.from('notifications').delete().eq('type', 'gift_drop_meta').eq('title', id),
      sb.from('giveaway_claims').delete().eq('giveaway_id', id),
      sb.from('giveaways').delete().eq('id', id),
    ]);
    try {
      const fb = readOwnerPanelFallback();
      const prevLen = fb.giveaways.length + fb.claims.length;
      fb.giveaways = fb.giveaways.filter((g) => g.id !== id);
      fb.claims = fb.claims.filter((c) => c.giveaway_id !== id);
      let metaRemoved = false;
      if (fb.borderMeta && fb.borderMeta[id]) {
        delete fb.borderMeta[id];
        metaRemoved = true;
      }
      if (fb.giftMeta && fb.giftMeta[id]) {
        delete fb.giftMeta[id];
        metaRemoved = true;
      }
      if (fb.giveaways.length + fb.claims.length !== prevLen || metaRemoved) {
        writeOwnerPanelFallback(fb);
      }
    } catch {
      // ignore fallback cleanup error
    }
  }

  async function buildHydratedOwnerPanelState(sb: SupabaseClient, me: any | null) {
    const nowMs = Date.now();
    const isOwnerCaller = isUnlimitedOwner(me);
    const [allBroadcasts, { giveaways, claims }, borderMetaMap, giftMetaMap, bordersRes, ownedBordersRes, stats] =
      await Promise.all([
        fetchAllBroadcasts(sb),
        fetchAllGiveaways(sb),
        fetchBorderDropMetaMap(sb),
        fetchGiftDropMetaMap(sb),
        getCachedBorders(sb),
        me?.id && !isOwnerCaller
          ? sb.from('player_borders').select('border_id').eq('player_id', me.id)
          : Promise.resolve({ data: [] as any[] }),
        isOwnerCaller ? fetchOwnerStats(sb).catch(() => null) : Promise.resolve(null),
      ]);

    const bordersById = new Map<string, any>();
    for (const b of bordersRes?.data || []) {
      if (b?.id) bordersById.set(String(b.id), b);
    }
    const ownedBorderSet = new Set<string>(
      (ownedBordersRes?.data || []).map((r: any) => String(r.border_id))
    );

    const activeBroadcasts = allBroadcasts.filter((b) => {
      if (!b.is_active) return false;
      const schedMs = new Date(b.scheduled_at).getTime();
      return Number.isFinite(schedMs) && schedMs <= nowMs;
    });

    const claimsByGiveaway = new Map<string, GiveawayClaimRow[]>();
    for (const c of claims) {
      const list = claimsByGiveaway.get(c.giveaway_id) || [];
      list.push(c);
      claimsByGiveaway.set(c.giveaway_id, list);
    }

    let claimerMap = new Map<string, any>();
    if (isOwnerCaller && claims.length > 0) {
      const claimerIds = Array.from(new Set(claims.map((c) => c.user_id).filter(Boolean)));
      if (claimerIds.length > 0) {
        const { data: pRows } = await sb.from('players').select('*').in('id', claimerIds);
        for (const p of pRows || []) {
          claimerMap.set(p.id, normalizePlayer(p));
        }
      }
    }

    const staleIdsToCleanup: string[] = [];
    const hydratedGiveaways = giveaways
      .map((g) => {
        const gClaims = claimsByGiveaway.get(g.id) || [];
        const effectiveClaimed = Math.max(g.claimed_count || 0, gClaims.length);
        let effectiveStatus = g.status;
        const schedMs = new Date(g.scheduled_at).getTime();
        if (effectiveStatus !== 'cancelled' && effectiveStatus !== 'ended') {
          if (effectiveClaimed >= g.max_winners) {
            effectiveStatus = 'ended';
          } else if (Number.isFinite(schedMs) && schedMs <= nowMs) {
            effectiveStatus = 'live';
          } else {
            effectiveStatus = 'scheduled';
          }
        }
        const isDepletedOrEnded =
          effectiveStatus === 'cancelled' ||
          effectiveStatus === 'ended' ||
          effectiveClaimed >= g.max_winners;
        if (isDepletedOrEnded) {
          staleIdsToCleanup.push(g.id);
          return null;
        }
        const borderId = borderMetaMap.get(g.id) || null;
        const borderObj = borderId ? bordersById.get(borderId) || null : null;
        const giftId = !borderId ? giftMetaMap.get(g.id) || null : null;
        const giftObj = giftId ? SERVER_GIFT_BY_ID.get(giftId) || null : null;
        return {
          ...g,
          reward_type: borderId ? ('border' as const) : giftId ? ('gift' as const) : ('coin' as const),
          border_id: borderId,
          border: borderObj,
          gift_id: giftId,
          gift: giftObj,
          already_owned: Boolean(borderId && (isOwnerCaller || ownedBorderSet.has(borderId))),
          claimed_count: effectiveClaimed,
          status: effectiveStatus,
          claimed_by_me: me ? gClaims.some((c) => c.user_id === me.id) : false,
          ...(isOwnerCaller
            ? {
                claims: gClaims.map((c) => ({
                  ...c,
                  player: claimerMap.get(c.user_id),
                })),
              }
            : {}),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (staleIdsToCleanup.length > 0) {
      void Promise.allSettled(staleIdsToCleanup.map((id) => cleanupGiveawayById(sb, id)));
    }

    return {
      activeBroadcasts,
      ...(isOwnerCaller ? { allBroadcasts, stats } : {}),
      giveaways: hydratedGiveaways,
      serverNow: new Date(nowMs).toISOString(),
    };
  }

  app.get('/api/owner/panel-state', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await resolveViewerOrGuest(sb, req);
      const state = await buildHydratedOwnerPanelState(sb, me);
      return res.json(state);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat data panel owner' });
    }
  });

  // Owner-only: inspect live coin balances of all mini-app users
  app.get('/api/owner/users-coins', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await cleanupLegacyDuplicateOwnerAccount(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat melihat daftar coin pengguna' });
      }

      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      let query = sb
        .from('players')
        .select('*')
        .order('is_owner', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1000);

      if (q) {
        const safeQ = q.replace(/[%_,()]/g, '');
        if (safeQ) {
          query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
        }
      }

      const { data: rows, error } = await query;
      if (error) throw error;

      const users = (rows || [])
        .filter((p) => !isLegacyDuplicateOwnerRow(p))
        .map((p) => normalizePlayer(p))
        .sort((a, b) => {
          const aOwner = a.is_owner ? 1 : 0;
          const bOwner = b.is_owner ? 1 : 0;
          if (aOwner !== bOwner) return bOwner - aOwner;
          return Number(b.coins || 0) - Number(a.coins || 0);
        });

      const activeUsers = users.filter((u) => !u.is_banned);
      const totalUsers = activeUsers.length;
      const totalCoinsCirculating = activeUsers.reduce((sum, u) => {
        if (u.is_owner) return sum;
        return sum + Number(u.coins || 0);
      }, 0);

      return res.json({
        users,
        totalUsers,
        totalCoinsCirculating,
      });
    } catch (err: any) {
      if (err?.status === 401) {
        return res.status(401).json({ error: err.message });
      }
      return res.status(500).json({ error: err?.message || 'Gagal memuat daftar coin pengguna' });
    }
  });

  app.post('/api/owner/broadcasts', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat membuat broadcast' });
      }

      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 80)
          : 'Pengumuman Owner';
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!message || message.length > 240) {
        return res.status(400).json({ error: 'Isi pesan broadcast wajib diisi (maks. 240 karakter)' });
      }

      const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
      const scheduledAtIso = Number.isFinite(rawSched)
        ? new Date(rawSched).toISOString()
        : new Date().toISOString();
      const isActive = req.body?.is_active !== false;

      const newRow: BroadcastRow = {
        id: crypto.randomUUID(),
        title,
        message,
        scheduled_at: scheduledAtIso,
        is_active: isActive,
        created_by: me.id,
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insErr } = await sb
        .from('broadcasts')
        .insert(newRow)
        .select('*')
        .maybeSingle();

      let saved = inserted as BroadcastRow | null;
      if (insErr) {
        if (!isMissingRelationError(insErr)) throw insErr;
        const fb = readOwnerPanelFallback();
        fb.broadcasts.unshift(newRow);
        writeOwnerPanelFallback(fb);
        saved = newRow;
      }

      broadcastToAll('owner_panel:updated', { reason: 'broadcast_created', id: saved?.id || newRow.id });
      return res.json({ broadcast: saved || newRow });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membuat broadcast', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.patch('/api/owner/broadcasts/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat mengedit broadcast' });
      }
      const id = String(req.params.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID broadcast tidak valid' });

      const updates: Record<string, any> = {};
      if (typeof req.body?.title === 'string') {
        updates.title = req.body.title.trim().slice(0, 80) || 'Pengumuman Owner';
      }
      if (typeof req.body?.message === 'string') {
        const msg = req.body.message.trim();
        if (!msg || msg.length > 240) {
          return res.status(400).json({ error: 'Isi pesan broadcast wajib diisi (maks. 240 karakter)' });
        }
        updates.message = msg;
      }
      if (req.body?.scheduled_at) {
        const ms = new Date(String(req.body.scheduled_at)).getTime();
        if (!Number.isFinite(ms)) {
          return res.status(400).json({ error: 'Waktu jadwal WIB tidak valid' });
        }
        updates.scheduled_at = new Date(ms).toISOString();
      }
      if (typeof req.body?.is_active === 'boolean') {
        updates.is_active = req.body.is_active;
      }

      const { data: updated, error: updErr } = await sb
        .from('broadcasts')
        .update(updates)
        .eq('id', id)
        .select('*')
        .maybeSingle();

      let saved = updated as BroadcastRow | null;
      if (updErr) {
        if (!isMissingRelationError(updErr)) throw updErr;
        const fb = readOwnerPanelFallback();
        fb.broadcasts = fb.broadcasts.map((b) => (b.id === id ? { ...b, ...updates } : b));
        writeOwnerPanelFallback(fb);
        saved = fb.broadcasts.find((b) => b.id === id) || null;
      }

      broadcastToAll('owner_panel:updated', { reason: 'broadcast_updated', id });
      return res.json({ broadcast: saved });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memperbarui broadcast', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.delete('/api/owner/broadcasts/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat menghapus broadcast' });
      }
      const id = String(req.params.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID broadcast tidak valid' });

      const { error: delErr } = await sb.from('broadcasts').delete().eq('id', id);
      if (delErr) {
        if (!isMissingRelationError(delErr)) throw delErr;
        const fb = readOwnerPanelFallback();
        fb.broadcasts = fb.broadcasts.filter((b) => b.id !== id);
        writeOwnerPanelFallback(fb);
      }

      broadcastToAll('owner_panel:updated', { reason: 'broadcast_deleted', id });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus broadcast', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.post('/api/owner/giveaways', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat membuat event bagi-bagi coin' });
      }

      const amountPerUser = Number(req.body?.amount_per_user);
      const maxWinners = Number(req.body?.max_winners);
      if (!Number.isInteger(amountPerUser) || amountPerUser <= 0 || amountPerUser > 1_000_000_000) {
        return res.status(400).json({ error: 'Jumlah coin per orang harus lebih dari 0' });
      }
      if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 10_000) {
        return res.status(400).json({ error: 'Jumlah penerima minimal 1 dan maksimal 10.000 orang' });
      }

      const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
      if (!Number.isFinite(rawSched)) {
        return res.status(400).json({ error: 'Waktu bagi-bagi coin WIB tidak valid' });
      }
      const isLiveNow = rawSched <= Date.now();

      const newRow: GiveawayRow = {
        id: crypto.randomUUID(),
        amount_per_user: Math.trunc(amountPerUser),
        max_winners: Math.trunc(maxWinners),
        claimed_count: 0,
        scheduled_at: new Date(rawSched).toISOString(),
        status: isLiveNow ? 'live' : 'scheduled',
        created_by: me.id,
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insErr } = await sb
        .from('giveaways')
        .insert(newRow)
        .select('*')
        .maybeSingle();

      let saved = inserted as GiveawayRow | null;
      if (insErr) {
        if (!isMissingRelationError(insErr)) throw insErr;
        const fb = readOwnerPanelFallback();
        fb.giveaways.unshift(newRow);
        writeOwnerPanelFallback(fb);
        saved = newRow;
      }

      broadcastToAll('owner_panel:updated', {
        reason: 'giveaway_created',
        id: saved?.id || newRow.id,
      });

      return res.json({
        giveaway: {
          ...(saved || newRow),
          claimed_by_me: false,
          claims: [],
        },
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membuat event bagi-bagi coin', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.post('/api/owner/border-giveaways', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat membuat event bagi-bagi border' });
      }

      const borderId = typeof req.body?.border_id === 'string' ? req.body.border_id.trim() : '';
      const maxWinners = Number(req.body?.max_winners);
      if (!borderId) {
        return res.status(400).json({ error: 'Pilih border terlebih dahulu' });
      }
      if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 10_000) {
        return res.status(400).json({ error: 'Jumlah penerima minimal 1 dan maksimal 10.000 orang' });
      }

      const catalogStates = await fetchCatalogStateMap(sb);
      const bState = catalogStates.get(`border:${borderId}`);
      if (bState === 'archived' || bState === 'deleted') {
        return res.status(404).json({ error: 'Border sedang diarsipkan atau sudah dihapus' });
      }
      let { data: border, error: bErr } = await sb
        .from('borders')
        .select('*')
        .eq('id', borderId)
        .maybeSingle();
      if (bErr) throw bErr;
      if (!border) {
        border = findSyntheticBorderById(borderId);
      }
      if (!border) return res.status(404).json({ error: 'Border tidak ditemukan' });

      const upperName = String(border.name || '').trim().toUpperCase();
      const upperId = String(border.id || '').trim().toUpperCase();
      const isOwnerOnly =
        Boolean(border.is_owner_only) ||
        upperId === 'FAIZ_OWNER' ||
        upperId === 'FAIZ_SPIDERMAN' ||
        upperName === 'FAIZ GANTENG' ||
        upperName === 'FAIZ SPIDERMAN';
      if (isOwnerOnly || upperName === 'RAJIN CHECK-IN' || upperName === 'MISI SELESAI' || upperName.includes('NOBAR')) {
        return res.status(400).json({ error: 'Border ini tidak bisa dibagikan ke member' });
      }

      const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
      if (!Number.isFinite(rawSched)) {
        return res.status(400).json({ error: 'Waktu bagi-bagi border WIB tidak valid' });
      }
      const isLiveNow = rawSched <= Date.now();

      const newRow: GiveawayRow = {
        id: crypto.randomUUID(),
        amount_per_user: Math.max(1, Math.trunc(Number(border.price_coins || 1))),
        max_winners: Math.trunc(maxWinners),
        claimed_count: 0,
        scheduled_at: new Date(rawSched).toISOString(),
        status: isLiveNow ? 'live' : 'scheduled',
        created_by: me.id,
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insErr } = await sb
        .from('giveaways')
        .insert(newRow)
        .select('*')
        .maybeSingle();

      let saved = inserted as GiveawayRow | null;
      if (insErr) {
        if (!isMissingRelationError(insErr)) throw insErr;
        const fb = readOwnerPanelFallback();
        fb.giveaways.unshift(newRow);
        writeOwnerPanelFallback(fb);
        saved = newRow;
      }

      const giveawayId = saved?.id || newRow.id;
      await saveBorderDropMeta(sb, me.id, giveawayId, border.id);

      broadcastToAll('owner_panel:updated', {
        reason: 'border_giveaway_created',
        id: giveawayId,
      });

      return res.json({
        giveaway: {
          ...(saved || newRow),
          reward_type: 'border',
          border_id: border.id,
          border,
          already_owned: true,
          claimed_by_me: false,
          claims: [],
        },
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membuat event bagi-bagi border', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.post('/api/owner/gift-giveaways', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat membuat event bagi-bagi gift' });
      }

      const giftId = typeof req.body?.gift_id === 'string' ? req.body.gift_id.trim() : '';
      const maxWinners = Number(req.body?.max_winners);
      if (!giftId) {
        return res.status(400).json({ error: 'Pilih gift terlebih dahulu' });
      }
      const gift = SERVER_GIFT_BY_ID.get(giftId);
      const catalogStates = await fetchCatalogStateMap(sb);
      const gState = catalogStates.get(`gift:${giftId}`);
      if (!gift || gState === 'archived' || gState === 'deleted') {
        return res.status(404).json({ error: 'Gift tidak tersedia' });
      }
      if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 10_000) {
        return res.status(400).json({ error: 'Jumlah penerima minimal 1 dan maksimal 10.000 orang' });
      }

      const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
      if (!Number.isFinite(rawSched)) {
        return res.status(400).json({ error: 'Waktu bagi-bagi gift WIB tidak valid' });
      }
      const isLiveNow = rawSched <= Date.now();

      const newRow: GiveawayRow = {
        id: crypto.randomUUID(),
        amount_per_user: Math.max(1, Math.trunc(Number(gift.price_coins || 1))),
        max_winners: Math.trunc(maxWinners),
        claimed_count: 0,
        scheduled_at: new Date(rawSched).toISOString(),
        status: isLiveNow ? 'live' : 'scheduled',
        created_by: me.id,
        created_at: new Date().toISOString(),
      };

      const { data: inserted, error: insErr } = await sb
        .from('giveaways')
        .insert(newRow)
        .select('*')
        .maybeSingle();

      let saved = inserted as GiveawayRow | null;
      if (insErr) {
        if (!isMissingRelationError(insErr)) throw insErr;
        const fb = readOwnerPanelFallback();
        fb.giveaways.unshift(newRow);
        writeOwnerPanelFallback(fb);
        saved = newRow;
      }

      const giveawayId = saved?.id || newRow.id;
      await saveGiftDropMeta(sb, me.id, giveawayId, gift.id);

      broadcastToAll('owner_panel:updated', {
        reason: 'gift_giveaway_created',
        id: giveawayId,
      });

      return res.json({
        giveaway: {
          ...(saved || newRow),
          reward_type: 'gift',
          gift_id: gift.id,
          gift,
          claimed_by_me: false,
          claims: [],
        },
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membuat event bagi-bagi gift', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.post('/api/owner/resync-supabase', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat menjalankan sinkronisasi ulang' });
      }
      const syncRes = await migrateFromSupabaseIfConfigured(true);
      if (!syncRes.configured) {
        return res.status(400).json({
          ok: false,
          configured: false,
          error: 'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY belum terpasang di Secrets server.',
        });
      }
      invalidatePlayerAuthCache();
      invalidateCatalogStateCache();
      invalidateGlobalStickersCache();
      invalidateFeedCache();
      invalidateStoriesCache();
      ownerRowCache = null;
      return res.json({ ok: true, ...syncRes });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal sinkronisasi dari Supabase' });
    }
  });

  // Owner-only full database snapshot export & merge/restore across updates/redeployments
  const BACKUP_TABLES = [
    'borders',
    'players',
    'profiles',
    'player_borders',
    'username_assets',
    'posts',
    'post_likes',
    'post_views',
    'post_comments',
    'comment_likes',
    'stories',
    'story_views',
    'story_reacts',
    'chat_groups',
    'group_members',
    'messages',
    'notifications',
    'follows',
    'blocks',
    'broadcasts',
    'giveaways',
    'giveaway_claims',
    'transactions',
    'app_meta',
  ] as const;

  app.get('/api/owner/backup-export', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat mengekspor backup' });
      }
      const db = getSqliteDb();
      checkpointSqliteDb('TRUNCATE');
      const tables: Record<string, any[]> = {};
      for (const table of BACKUP_TABLES) {
        try {
          tables[table] = db.prepare(`SELECT * FROM "${table}"`).all() as any[];
        } catch {
          tables[table] = [];
        }
      }
      const includeMedia = req.query.include_media === '1';
      if (includeMedia) {
        try {
          tables.media = db.prepare('SELECT * FROM media').all() as any[];
        } catch {
          tables.media = [];
        }
      }
      return res.json({
        version: 1,
        exported_at: new Date().toISOString(),
        owner_panel: readOwnerPanelFallback(),
        tables,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengekspor backup database' });
    }
  });

  app.post('/api/owner/backup-import', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat memulihkan backup' });
      }
      const payload = req.body || {};
      const tablesInput = payload.tables;
      if (!tablesInput || typeof tablesInput !== 'object') {
        return res.status(400).json({ error: 'Format file backup tidak valid' });
      }

      const db = getSqliteDb();
      const allowedTables = new Set<string>([...BACKUP_TABLES, 'media']);
      let restoredRows = 0;

      db.exec('BEGIN IMMEDIATE');
      try {
        for (const [tableName, rows] of Object.entries(tablesInput)) {
          if (!allowedTables.has(tableName) || !Array.isArray(rows) || rows.length === 0) continue;
          const colInfo = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ name: string }>;
          const validCols = new Set(colInfo.map((c) => c.name));
          for (const row of rows) {
            if (!row || typeof row !== 'object') continue;
            const cols = Object.keys(row).filter((c) => validCols.has(c));
            if (cols.length === 0) continue;
            const placeholders = cols.map(() => '?').join(', ');
            const sql = `INSERT OR REPLACE INTO "${tableName}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders})`;
            db.prepare(sql).run(
              ...cols.map((c) => {
                const v = (row as Record<string, any>)[c];
                if (v === undefined) return null;
                if (typeof v === 'boolean') return v ? 1 : 0;
                if (Array.isArray(v)) return JSON.stringify(v);
                return v;
              })
            );
            restoredRows++;
          }
        }
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      if (payload.owner_panel && typeof payload.owner_panel === 'object') {
        writeOwnerPanelFallback({
          broadcasts: Array.isArray(payload.owner_panel.broadcasts) ? payload.owner_panel.broadcasts : [],
          giveaways: Array.isArray(payload.owner_panel.giveaways) ? payload.owner_panel.giveaways : [],
          claims: Array.isArray(payload.owner_panel.claims) ? payload.owner_panel.claims : [],
          borderMeta: payload.owner_panel.borderMeta || {},
          giftMeta: payload.owner_panel.giftMeta || {},
        });
      }

      syncActivePlayerUsernamesToAssets(db);
      syncUploadsAndMediaTable(UPLOADS_DIR);
      checkpointSqliteDb('TRUNCATE');

      invalidatePlayerAuthCache();
      invalidateCatalogStateCache();
      invalidateGlobalStickersCache();
      invalidateFeedCache();
      invalidateStoriesCache();
      ownerRowCache = null;

      broadcastToAll('feed:refresh', { reason: 'backup_restored' });
      broadcastToAll('username_market:updated', { action: 'backup_restored' });
      return res.json({ ok: true, restoredRows });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memulihkan backup database' });
    }
  });

  app.patch('/api/owner/giveaways/:id/cancel', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat membatalkan event' });
      }
      const id = String(req.params.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID event tidak valid' });

      const { data: updated, error: updErr } = await sb
        .from('giveaways')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (updErr) {
        if (!isMissingRelationError(updErr)) throw updErr;
        const fb = readOwnerPanelFallback();
        fb.giveaways = fb.giveaways.map((g) => (g.id === id ? { ...g, status: 'cancelled' } : g));
        writeOwnerPanelFallback(fb);
      }

      await cleanupGiveawayById(sb, id);
      broadcastToAll('owner_panel:updated', { reason: 'giveaway_cancelled', id });
      return res.json({ ok: true, giveaway: updated || null });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membatalkan event', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.delete('/api/owner/giveaways/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat menghapus event' });
      }
      const id = String(req.params.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID event tidak valid' });

      await Promise.allSettled([
        sb.from('notifications').delete().eq('type', 'border_drop_meta').like('title', `${id}::%`),
        sb.from('notifications').delete().eq('type', 'border_drop_meta').eq('title', id),
        sb.from('notifications').delete().eq('type', 'gift_drop_meta').like('title', `${id}::%`),
        sb.from('notifications').delete().eq('type', 'gift_drop_meta').eq('title', id),
      ]);

      const { error: delClaimErr } = await sb.from('giveaway_claims').delete().eq('giveaway_id', id);
      const { error: delErr } = await sb.from('giveaways').delete().eq('id', id);

      if (delErr || delClaimErr) {
        const errToCheck = delErr || delClaimErr;
        if (!isMissingRelationError(errToCheck)) throw errToCheck;
        const fb = readOwnerPanelFallback();
        fb.giveaways = fb.giveaways.filter((g) => g.id !== id);
        fb.claims = fb.claims.filter((c) => c.giveaway_id !== id);
        if (fb.borderMeta && fb.borderMeta[id]) {
          delete fb.borderMeta[id];
        }
        if (fb.giftMeta && fb.giftMeta[id]) {
          delete fb.giftMeta[id];
        }
        writeOwnerPanelFallback(fb);
      } else {
        const fb = readOwnerPanelFallback();
        let dirty = false;
        if (fb.borderMeta && fb.borderMeta[id]) {
          delete fb.borderMeta[id];
          dirty = true;
        }
        if (fb.giftMeta && fb.giftMeta[id]) {
          delete fb.giftMeta[id];
          dirty = true;
        }
        if (dirty) writeOwnerPanelFallback(fb);
      }

      broadcastToAll('owner_panel:updated', { reason: 'giveaway_deleted', id });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus event', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.post('/api/giveaways/:id/claim', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    const giveawayId = String(req.params.id || '').trim();
    if (!giveawayId) return res.status(400).json({ error: 'ID event tidak valid' });

    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      if (isUnlimitedOwner(me)) {
        return res.status(400).json({ error: 'Akun Owner tidak mengambil kuota member' });
      }

      const result = await withDropLock(giveawayId, async () => {
        const [{ giveaways, claims }, borderMetaMap, giftMetaMap] = await Promise.all([
          fetchAllGiveaways(sb),
          fetchBorderDropMetaMap(sb),
          fetchGiftDropMetaMap(sb),
        ]);
        const giveaway = giveaways.find((g) => g.id === giveawayId);
        if (!giveaway) {
          return { status: 404, body: { error: 'Event bagi-bagi tidak ditemukan' } };
        }
        if (giveaway.status === 'cancelled') {
          return { status: 400, body: { error: 'Event bagi-bagi telah dibatalkan' } };
        }

        const nowMs = Date.now();
        const schedMs = new Date(giveaway.scheduled_at).getTime();
        if (Number.isFinite(schedMs) && nowMs < schedMs) {
          return {
            status: 400,
            body: { error: 'Belum waktunya klaim! Tunggu sampai jam WIB yang ditentukan.' },
          };
        }

        const targetBorderId = borderMetaMap.get(giveawayId) || null;
        let targetBorder: any = null;
        if (targetBorderId) {
          let { data: borderRow, error: bErr } = await sb
            .from('borders')
            .select('*')
            .eq('id', targetBorderId)
            .maybeSingle();
          if (bErr) throw bErr;
          if (!borderRow) {
            borderRow = findSyntheticBorderById(targetBorderId);
          }
          if (!borderRow) {
            return { status: 404, body: { error: 'Border untuk event ini tidak ditemukan' } };
          }
          targetBorder = borderRow;
        }

        const targetGiftId = !targetBorderId ? giftMetaMap.get(giveawayId) || null : null;
        const targetGift = targetGiftId ? SERVER_GIFT_BY_ID.get(targetGiftId) || null : null;
        if (targetGiftId && !targetGift) {
          return { status: 404, body: { error: 'Gift untuk event ini tidak ditemukan' } };
        }

        // Duplicate claim check directly against database claims
        const { data: existingDbClaim, error: dupErr } = await sb
          .from('giveaway_claims')
          .select('id')
          .eq('giveaway_id', giveawayId)
          .eq('user_id', me.id)
          .maybeSingle();

        if (dupErr && !isMissingRelationError(dupErr)) throw dupErr;
        const gClaims = claims.filter((c) => c.giveaway_id === giveawayId);
        if (existingDbClaim || gClaims.some((c) => c.user_id === me.id)) {
          return { status: 400, body: { error: 'Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event.' } };
        }

        if (targetBorder) {
          const { data: alreadyOwnedRow } = await sb
            .from('player_borders')
            .select('border_id')
            .eq('player_id', me.id)
            .eq('border_id', targetBorder.id)
            .maybeSingle();
          if (alreadyOwnedRow) {
            return {
              status: 400,
              body: { error: `Kamu sudah memiliki border "${targetBorder.name}"!` },
            };
          }
        }

        const currentClaimed = Math.max(giveaway.claimed_count || 0, gClaims.length);
        if (giveaway.status === 'ended' || currentClaimed >= giveaway.max_winners) {
          return { status: 400, body: { error: 'Slot Habis! Kuota bagi-bagi sudah penuh.' } };
        }

        const claimAmount = targetBorder || targetGift ? 0 : giveaway.amount_per_user;
        const newClaim: GiveawayClaimRow = {
          id: crypto.randomUUID(),
          giveaway_id: giveawayId,
          user_id: me.id,
          amount: claimAmount,
          claimed_at: new Date().toISOString(),
        };

        const { error: claimInsErr } = await sb.from('giveaway_claims').insert(newClaim);
        if (claimInsErr) {
          if (isMissingRelationError(claimInsErr)) {
            const fb = readOwnerPanelFallback();
            const fbClaims = fb.claims.filter((c) => c.giveaway_id === giveawayId);
            if (fbClaims.some((c) => c.user_id === me.id)) {
              return { status: 400, body: { error: 'Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event.' } };
            }
            if (fbClaims.length >= giveaway.max_winners) {
              return { status: 400, body: { error: 'Slot Habis! Kuota bagi-bagi sudah penuh.' } };
            }
            fb.claims.unshift(newClaim);
            fb.giveaways = fb.giveaways.map((g) => {
              if (g.id !== giveawayId) return g;
              const nextCount = fbClaims.length + 1;
              return {
                ...g,
                claimed_count: nextCount,
                status: nextCount >= g.max_winners ? 'ended' : 'live',
              };
            });
            writeOwnerPanelFallback(fb);
          } else if (String(claimInsErr.code || '') === '23505') {
            return { status: 400, body: { error: 'Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event.' } };
          } else {
            throw claimInsErr;
          }
        }
        const nextCount = currentClaimed + 1;
        const updateGiveawayPromise = claimInsErr
          ? Promise.resolve(null)
          : sb
              .from('giveaways')
              .update({
                claimed_count: nextCount,
                status: nextCount >= giveaway.max_winners ? 'ended' : 'live',
              })
              .eq('id', giveawayId);

        const [ownerPlayerRow] = await Promise.all([
          getCachedOwnerRow(sb),
          updateGiveawayPromise,
        ]);

        if (targetBorder) {
          const { error: pbInsErr } = await sb
            .from('player_borders')
            .upsert(
              { player_id: me.id, border_id: targetBorder.id },
              { onConflict: 'player_id,border_id' }
            );
          if (pbInsErr) throw pbInsErr;

          const notifMessage = `Kamu mendapat border "${targetBorder.name}" gratis dari Bagi-Bagi Border Owner!`;
          void insertNotificationSafe(sb, {
            toPlayerId: me.id,
            fromPlayerId: ownerPlayerRow?.id || null,
            type: 'border_drop',
            title: 'Dapat Border Gratis!',
            message: notifMessage,
          }).then((notif) => {
            if (notif) {
              broadcastToPlayer(me.id, 'notification:new', {
                ...notif,
                title: notif.title || 'Dapat Border Gratis!',
                message: notif.message || notifMessage,
                from_player: ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null,
              });
            }
          });
          await notifyOwnerGiveawayClaim(sb, {
            ownerPlayerRow,
            giveawayCreatedBy: giveaway.created_by,
            claimer: me,
            title: 'Klaim Bagi-Bagi Border',
            message: `@${me.username} mengambil border "${targetBorder.name}" dari Bagi-Bagi Border`,
          });
          if (nextCount >= giveaway.max_winners) {
            await cleanupGiveawayById(sb, giveawayId);
          }
          broadcastToAll('owner_panel:updated', {
            reason: nextCount >= giveaway.max_winners ? 'giveaway_completed' : 'border_giveaway_claimed',
            giveawayId,
          });

          return {
            status: 200,
            body: {
              ok: true,
              rewardType: 'border',
              border: targetBorder,
              amount: 0,
              newCoins: resolveRowBalance(me),
              claimedCount: nextCount,
            },
          };
        }

        if (targetGift) {
          const compactSelf = compactPlayerForClient(normalizePlayer(me));
          const cleanSelfMsg = `Kamu mendapat gift "${targetGift.name}"!`;
          const notif = await insertNotificationSafe(sb, {
            toPlayerId: me.id,
            fromPlayerId: me.id,
            type: 'gift_received',
            title: targetGift.id,
            message: '[GIVEAWAY_SELF]',
          });
          await recordTransferTransaction(sb, {
            senderId: ownerPlayerRow?.id || me.id,
            recipientId: me.id,
            amount: 0,
            senderUsername: ownerPlayerRow?.username || OWNER_DEFAULT_USERNAME,
            recipientUsername: me.username,
            txType: 'giveaway',
            note: `Bagi-Bagi Gift (${targetGift.name})`,
          }).catch(() => null);

          if (notif) {
            broadcastToPlayer(me.id, 'notification:new', {
              ...notif,
              title: targetGift.id,
              message: cleanSelfMsg,
              from_player: compactSelf,
            });
          }
          broadcastToPlayer(me.id, 'gift:received', {
            gift: targetGift,
            from_player: compactSelf,
            to_player_id: me.id,
            recipient_username: me.username,
            note: null,
            notification_id: notif?.id || null,
          });
          await notifyOwnerGiveawayClaim(sb, {
            ownerPlayerRow,
            giveawayCreatedBy: giveaway.created_by,
            claimer: me,
            title: 'Klaim Bagi-Bagi Gift',
            message: `@${me.username} mengambil gift "${targetGift.name}" dari Bagi-Bagi Gift`,
          });
          if (nextCount >= giveaway.max_winners) {
            await cleanupGiveawayById(sb, giveawayId);
          }
          broadcastToAll('owner_panel:updated', {
            reason: nextCount >= giveaway.max_winners ? 'giveaway_completed' : 'gift_giveaway_claimed',
            giveawayId,
          });

          return {
            status: 200,
            body: {
              ok: true,
              rewardType: 'gift',
              gift: targetGift,
              amount: 0,
              newCoins: resolveRowBalance(me),
              claimedCount: nextCount,
            },
          };
        }

        const { data: freshPlayer, error: pErr } = await sb
          .from('players')
          .select('*')
          .eq('id', me.id)
          .maybeSingle();
        if (pErr || !freshPlayer) {
          throw pErr || new Error('Akun tidak ditemukan');
        }

        const nextCoins = resolveRowBalance(freshPlayer) + Number(giveaway.amount_per_user);
        const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
        if (!updatedPlayer) {
          throw new Error('Gagal menambahkan coin');
        }

        const notifMessage = `Kamu mendapat ${formatCoinsId(giveaway.amount_per_user)} coin dari Bagi-Bagi Coin Owner!`;
        const [, , notif] = await Promise.all([
          syncProfilesTable(sb, updatedPlayer).catch(() => null),
          recordTransferTransaction(sb, {
            senderId: ownerPlayerRow?.id || me.id,
            recipientId: me.id,
            amount: giveaway.amount_per_user,
            senderUsername: ownerPlayerRow?.username || OWNER_DEFAULT_USERNAME,
            recipientUsername: me.username,
            txType: 'giveaway',
            note: `Bagi-Bagi Coin (+${formatCoinsId(giveaway.amount_per_user)} coin)`,
          }).catch(() => null),
          insertNotificationSafe(sb, {
            toPlayerId: me.id,
            fromPlayerId: ownerPlayerRow?.id || null,
            type: 'coin_drop',
            title: 'Terima Coin',
            message: notifMessage,
          }).catch(() => null),
        ]);

        const compactOwner = ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null;
        if (notif) {
          broadcastToPlayer(me.id, 'notification:new', {
            ...notif,
            title: notif.title || 'Terima Coin',
            message: notif.message || notifMessage,
            from_player: compactOwner,
          });
        }
        broadcastToPlayer(me.id, 'coin:transfer_received', {
          amount: giveaway.amount_per_user,
          from_player: compactOwner,
          new_coins: nextCoins,
          notification_id: notif?.id || null,
          title: 'Terima Coin',
          message: notifMessage,
        });
        await notifyOwnerGiveawayClaim(sb, {
          ownerPlayerRow,
          giveawayCreatedBy: giveaway.created_by,
          claimer: me,
          title: 'Klaim Bagi-Bagi Coin',
          message: `@${me.username} mengambil +${formatCoinsId(giveaway.amount_per_user)} coin dari Bagi-Bagi Coin`,
        });
        if (nextCount >= giveaway.max_winners) {
          await cleanupGiveawayById(sb, giveawayId);
        }
        broadcastToAll('owner_panel:updated', {
          reason: nextCount >= giveaway.max_winners ? 'giveaway_completed' : 'giveaway_claimed',
          giveawayId,
        });

        return {
          status: 200,
          body: {
            ok: true,
            rewardType: 'coin',
            amount: giveaway.amount_per_user,
            newCoins: nextCoins,
            claimedCount: nextCount,
          },
        };
      });

      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal klaim event bagi-bagi', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  async function handleTelegramLogin(
    sb: SupabaseClient,
    initData: string,
    rawUserInput: any
  ): Promise<{ status: number; body: Record<string, any> }> {
    const rawBotToken = getTelegramBotToken();
    const hasValidBotToken = /^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken);
    let tgUser = rawUserInput || (initData ? parseTelegramUserFromInitData(initData) : undefined);

    if (hasValidBotToken && initData) {
      const verified = verifyTelegramInitData(initData, rawBotToken);
      if (verified.ok) {
        if (verified.user) tgUser = verified.user;
      } else {
        console.warn('[TG AUTH] initData HMAC mismatch — periksa TELEGRAM_BOT_TOKEN di Secrets');
        if (process.env.TELEGRAM_STRICT_AUTH === 'true') {
          return { status: 401, body: { error: 'Verifikasi Telegram initData gagal' } };
        }
        if (verified.user) tgUser = verified.user;
      }
    } else if (initData && !tgUser?.id) {
      tgUser = parseTelegramUserFromInitData(initData);
    }

    const tgId = Number(tgUser?.id);
    if (!Number.isSafeInteger(tgId) || tgId <= 0) {
      return { status: 400, body: { error: 'Data Telegram user tidak valid' } };
    }

    const isOwner = isOwnerByTelegramId(tgId);
    const rawTgUsername =
      typeof tgUser?.username === 'string'
        ? tgUser.username.replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32)
        : '';
    const resolvedUsername = rawTgUsername || `tg_${tgId}`;

    const firstName = typeof tgUser?.first_name === 'string' ? tgUser.first_name.trim() : '';
    const lastName = typeof tgUser?.last_name === 'string' ? tgUser.last_name.trim() : '';
    const combinedName = [firstName, lastName].filter(Boolean).join(' ').trim().slice(0, 20);
    if (!combinedName && !rawTgUsername) {
      return { status: 400, body: { error: 'Profil Telegram tidak lengkap. Pastikan akun Telegram memiliki nama.' } };
    }
    const tgFullName = combinedName || rawTgUsername.slice(0, 20);
    let tgPhotoUrl = sanitizeUrl(tgUser?.photo_url);

    const [caps, existingRes, profileRes] = await Promise.all([
      detectAuthSchemaCaps(sb),
      sb.from('players').select('*').eq('telegram_id', tgId).maybeSingle(),
      schemaCaps.hasProfilesTable || !authCapsChecked
        ? sb.from('profiles').select('*').eq('telegram_id', tgId).maybeSingle().then((r) => r, () => ({ data: null }))
        : Promise.resolve({ data: null }),
    ]);
    if (existingRes.error) throw existingRes.error;
    const existing = existingRes.data;
    const profileRow: any = caps.hasProfilesTable ? profileRes?.data || null : null;

    if (!tgPhotoUrl) {
      const profAv = sanitizeUrl(profileRow?.telegram_avatar_url) || sanitizeUrl(profileRow?.avatar_url);
      if (profAv && !isMissingLocalUpload(profAv)) {
        tgPhotoUrl = profAv;
      } else if (!existing?.avatar_url || isMissingLocalUpload(existing.avatar_url)) {
        const bgFetch = fetchTelegramAvatarFromBotApi(sb, tgId)
          .then(async (fetchedUrl) => {
            if (!fetchedUrl) return null;
            const bgUpdate: Record<string, any> = { avatar_url: fetchedUrl };
            if (caps.hasTelegramAvatarCol) bgUpdate.telegram_avatar_url = fetchedUrl;
            const { data: upd } = await sb.from('players').update(bgUpdate).eq('telegram_id', tgId).select('*').maybeSingle();
            if (upd) {
              const normUpd = normalizePlayer(upd);
              broadcastToAll('player:updated', {
                player: compactPlayerForClient({
                  ...normUpd,
                  collectible_usernames: getOwnedCollectibleUsernames(normUpd.id, normUpd.username),
                }),
              });
            }
            return fetchedUrl;
          })
          .catch(() => null);
        // Only wait briefly for brand-new users; never block existing users on api.telegram.org
        if (!existing) {
          tgPhotoUrl = await Promise.race([
            bgFetch,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 280)),
          ]);
        }
      }
    }

    let activeRow = existing;

      if (!existing) {
        let finalUsername = resolvedUsername;
        const { data: collider } = await sb
          .from('players')
          .select('id, telegram_id, username')
          .eq('username', resolvedUsername)
          .maybeSingle();
        if (collider && !isOwner) {
          finalUsername = `${resolvedUsername.slice(0, 24)}_${String(tgId).slice(-4)}`;
        }

      const rawProfAv = sanitizeUrl(profileRow?.avatar_url);
      const initialAvatar = (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null) || tgPhotoUrl;
      const initialName =
        (typeof profileRow?.full_name === 'string' && profileRow.full_name.trim())
          ? profileRow.full_name.trim().slice(0, 20)
          : tgFullName;
      const initialBio = typeof profileRow?.bio === 'string' ? profileRow.bio : '';

      const newPayload: Record<string, any> = {
        telegram_id: tgId,
        username: finalUsername,
        name: initialName,
        avatar_url: initialAvatar,
        bio: initialBio,
        is_owner: isOwner,
        role: isOwner ? 'owner' : 'user',
        is_banned: false,
        coins: isOwner ? OWNER_COINS : 500,
        balance: isOwner ? OWNER_COINS : 500,
        border_id: isOwner ? OWNER_BORDER : null,
      };
      if (caps.hasTelegramAvatarCol) {
        newPayload.telegram_avatar_url = tgPhotoUrl;
      }

      const { data: inserted, error: insErr } = await sb
        .from('players')
        .insert(newPayload)
        .select('*')
        .single();
      if (insErr) {
        const { data: raceRow } = await sb
          .from('players')
          .select('*')
          .eq('telegram_id', tgId)
          .maybeSingle();
        if (raceRow) {
          activeRow = raceRow;
        } else {
          throw insErr;
        }
      } else {
        activeRow = inserted;
      }
    } else {
      // Existing user: preserve custom name, custom avatar_url, and bio!
      // Sync Telegram username if Telegram account has username; repair missing/broken local upload avatars;
      // strictly enforce is_owner and role by telegram_id.
      const updates: Record<string, any> = {};

      const existingCleanUsername = String(existing.username || '').trim();
      const existingHasCustomOrValidUsername =
        existingCleanUsername &&
        existingCleanUsername !== '-' &&
        !/^tg_\d+$/.test(existingCleanUsername);

      if (rawTgUsername) {
        try {
          const sqliteDb = getSqliteDb();
          const ownedElsewhere = sqliteDb
            .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
            .get(rawTgUsername, existing.id) as { id?: string } | undefined;
          const alreadyOwnedHere = sqliteDb
            .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
            .get(rawTgUsername, existing.id) as { id?: string } | undefined;
          if (!ownedElsewhere?.id && !alreadyOwnedHere?.id) {
            const nextOrder = getNextUsernameSortOrder(sqliteDb, existing.id);
            sqliteDb
              .prepare(
                `INSERT OR IGNORE INTO username_assets (
                  id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at
                ) VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?, ?)`
              )
              .run(
                crypto.randomUUID(),
                rawTgUsername.toLowerCase(),
                existing.id,
                existingCleanUsername.toLowerCase() === rawTgUsername.toLowerCase() ? 1 : 0,
                existing.id,
                nextOrder,
                existing.created_at || new Date().toISOString()
              );
          }
        } catch {
          // ignore uniqueness collision with another account
        }
      }

      if (rawTgUsername && !existingHasCustomOrValidUsername && !isOwner) {
        const { data: collider } = await sb
          .from('players')
          .select('id, username')
          .eq('username', rawTgUsername)
          .neq('id', existing.id)
          .maybeSingle();
        if (!collider) {
          updates.username = rawTgUsername;
        }
      }

      const rawProfAv = sanitizeUrl(profileRow?.avatar_url) || sanitizeUrl(profileRow?.telegram_avatar_url);
      const hydratedAvatar =
        tgPhotoUrl || (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null);
      if ((!existing.avatar_url || isMissingLocalUpload(existing.avatar_url)) && hydratedAvatar) {
        updates.avatar_url = hydratedAvatar;
      } else if (isMissingLocalUpload(existing.avatar_url) && !hydratedAvatar) {
        updates.avatar_url = null;
      }
      if (!existing.bio && typeof profileRow?.bio === 'string' && profileRow.bio.trim()) {
        updates.bio = profileRow.bio;
      }
      const existingNameTrimmed = String(existing.name || '').trim();
      if (
        !existingNameTrimmed ||
        existingNameTrimmed === 'Pengguna' ||
        existingNameTrimmed === 'Guest' ||
        existingNameTrimmed === 'User' ||
        /^tg_\d+$/.test(existingNameTrimmed)
      ) {
        const fallbackProfName =
          typeof profileRow?.full_name === 'string' && profileRow.full_name.trim()
            ? profileRow.full_name.trim().slice(0, 20)
            : '';
        updates.name = fallbackProfName || tgFullName;
      }

      if (tgPhotoUrl && caps.hasTelegramAvatarCol && existing.telegram_avatar_url !== tgPhotoUrl) {
        updates.telegram_avatar_url = tgPhotoUrl;
      }
      if (
        isOwner &&
        (!existing.is_owner ||
          String(existing.role || '').toLowerCase() !== 'owner' ||
          Number(existing.coins) !== OWNER_COINS ||
          Number(existing.balance) !== OWNER_COINS)
      ) {
        updates.is_owner = true;
        updates.role = 'owner';
        updates.coins = OWNER_COINS;
        updates.balance = OWNER_COINS;
      } else if (!isOwner && (existing.is_owner || String(existing.role || '').toLowerCase() === 'owner')) {
        updates.is_owner = false;
        updates.role = 'user';
      }

      if (Object.keys(updates).length > 0) {
        const { data: updated, error: updErr } = await sb
          .from('players')
          .update(updates)
          .eq('id', existing.id)
          .select('*')
          .single();
        if (updErr) throw updErr;
        activeRow = updated;
        invalidatePlayerAuthCache(activeRow.id);
      }
    }

    const hasTgUsername = Boolean(rawTgUsername);
    if (tgPhotoUrl && activeRow?.id) {
      telegramAvatarMemoryCache.set(String(activeRow.id), tgPhotoUrl);
    }
    if (activeRow?.id) {
      telegramHasUsernameCache.set(String(activeRow.id), hasTgUsername);
    }

    const normalizedRow = normalizePlayer(activeRow);
    void syncProfilesTable(sb, normalizedRow);
    await ensurePresenceCaches(sb);

    touchPlayerLastSeen(sb, normalizedRow.id);

    const [enriched, ownerState, playersRes] = await Promise.all([
      enrichPlayerStats(sb, normalizedRow, normalizedRow.id),
      resolveOwnerAndFollowStatus(sb, normalizedRow),
      sb
        .from('players')
        .select('id, telegram_id, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
        .eq('is_banned', false)
        .order('is_owner', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(50),
    ]);

    const tgSessionToken = signSessionToken(normalizedRow.id, hasTgUsername, 'telegram');
    return {
      status: 200,
      body: {
        player: compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: 'telegram',
              has_telegram_username: hasTgUsername,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError,
            },
            normalizedRow
          ),
          { includePrivate: true }
        ),
        sessionToken: tgSessionToken,
        players: (playersRes.data || [])
          .filter((p) => isValidRealTelegramPlayerRow(p))
          .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
        ownerPlayer: ownerState.ownerPlayer
          ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow))
          : null,
      },
    };
  }

  // Telegram Mini App Login (POST primary + GET fallback for strict WebView proxies)
  app.post('/api/auth/telegram', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const initData = typeof req.body?.initData === 'string' ? req.body.initData : '';
      const result = await handleTelegramLogin(sb, initData, req.body?.user);
      if (result.status === 200 && result.body?.sessionToken) {
        setSessionCookie(req, res, result.body.sessionToken);
      }
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal login Telegram' });
    }
  });

  app.get('/api/auth/telegram-login', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const initData = typeof req.query.initData === 'string' ? req.query.initData : '';
      const rawTgId = Number(req.query.tg_id);
      const queryUser =
        Number.isSafeInteger(rawTgId) && rawTgId > 0
          ? {
              id: rawTgId,
              username: typeof req.query.username === 'string' ? req.query.username : undefined,
              first_name: typeof req.query.first_name === 'string' ? req.query.first_name : undefined,
              last_name: typeof req.query.last_name === 'string' ? req.query.last_name : undefined,
              photo_url: typeof req.query.photo_url === 'string' ? req.query.photo_url : undefined,
            }
          : undefined;
      const result = await handleTelegramLogin(sb, initData, queryUser);
      if (result.status === 200 && result.body?.sessionToken) {
        setSessionCookie(req, res, result.body.sessionToken);
      }
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal login Telegram' });
    }
  });

  // Web Browser Login Mode 1: Sudah pernah login di Telegram (masuk pakai username Telegram / collectible username)
  app.post('/api/auth/web-telegram-username', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const cleaned = sanitizeHandleInput(req.body?.username);
      if (cleaned.length < 3) {
        return res.status(400).json({ error: 'Masukkan username Telegram yang valid (minimal 3 karakter)' });
      }

      const db = getSqliteDb();
      let foundRow = db
        .prepare('SELECT * FROM players WHERE LOWER(username) = LOWER(?) ORDER BY is_owner ASC, created_at ASC LIMIT 1')
        .get(cleaned) as any;

      if (!foundRow) {
        const asset = db
          .prepare('SELECT owner_id FROM username_assets WHERE LOWER(username) = LOWER(?) ORDER BY created_at ASC LIMIT 1')
          .get(cleaned) as { owner_id?: string } | undefined;
        if (asset?.owner_id) {
          foundRow = db
            .prepare('SELECT * FROM players WHERE id = ? LIMIT 1')
            .get(asset.owner_id) as any;
        }
      }

      if (!foundRow) {
        return res.status(404).json({
          error: `Akun dengan username @${cleaned} belum pernah login. Gunakan menu "Login Baru" untuk membuat akun.`,
        });
      }
      if (Number(foundRow.is_banned || 0) === 1) {
        return res.status(403).json({ error: 'Akun kamu sedang dibanned' });
      }

      const normalizedRow = normalizePlayer(foundRow);
      const webPlayerContext = { ...normalizedRow, _authMode: 'web' as const };
      await ensurePresenceCaches(sb);
      touchPlayerLastSeen(sb, normalizedRow.id);

      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, webPlayerContext, normalizedRow.id),
        resolveOwnerAndFollowStatus(sb, webPlayerContext),
        sb
          .from('players')
          .select('id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
          .eq('is_banned', false)
          .order('is_owner', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(50),
      ]);

      const sessionToken = signSessionToken(normalizedRow.id, enriched.has_telegram_username, 'web');
      setSessionCookie(req, res, sessionToken);

      return res.json({
        player: compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: 'web',
              follows_owner: ownerState.followsOwner,
              joined_channel: true,
              channel_check_reason: 'WEB_BROWSER_MODE',
              channel_check_error: null,
            },
            normalizedRow
          ),
          { includePrivate: true }
        ),
        sessionToken,
        players: (playersRes.data || [])
          .filter((p) => isValidRealTelegramPlayerRow(p))
          .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
        ownerPlayer: ownerState.ownerPlayer
          ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow))
          : null,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal login dengan username' });
    }
  });

  // Web Browser Login Mode 2: Login Baru (manual nama, username unik, foto profil manual, tanpa email)
  app.post('/api/auth/web-register', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const rawName = String(req.body?.name || req.body?.full_name || '').trim().slice(0, 20);
      if (!rawName) {
        return res.status(400).json({ error: 'Nama tampilan tidak boleh kosong' });
      }
      const cleanedUsername = sanitizeHandleInput(req.body?.username);
      if (cleanedUsername.length < 3) {
        return res.status(400).json({
          error: 'Username minimal 3 karakter (hanya huruf, angka, atau garis bawah _)',
        });
      }
      if (RESERVED_USERNAMES.has(cleanedUsername)) {
        return res.status(400).json({ error: 'Username tersebut direservasi sistem dan tidak tersedia' });
      }

      const rawBio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 300) : '';
      let cleanAvatar: string | null = null;
      if (req.body?.avatar_url) {
        cleanAvatar = sanitizeUrl(req.body.avatar_url);
        if (!cleanAvatar) {
          return res.status(400).json({ error: 'Format foto profil tidak valid' });
        }
      }

      const db = getSqliteDb();
      const takenPlayer = db
        .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1')
        .get(cleanedUsername) as { id?: string } | undefined;
      const takenAsset = db
        .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1')
        .get(cleanedUsername) as { id?: string } | undefined;
      if (takenPlayer || takenAsset) {
        return res.status(409).json({
          error: `Username @${cleanedUsername} sudah digunakan atau terdaftar di Username Store. Pilih username lain!`,
        });
      }

      const nowIso = new Date().toISOString();
      const newPlayerId = crypto.randomUUID();

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          `INSERT INTO players (id, telegram_id, auth_source, name, full_name, username, avatar_url, bio, coins, balance, role, is_owner, is_banned, border_id, has_followed_owner, created_at, updated_at)
           VALUES (?, NULL, 'web', ?, ?, ?, ?, ?, 500, 500, 'user', 0, 0, NULL, 0, ?, ?)`
        ).run(newPlayerId, rawName, rawName, cleanedUsername, cleanAvatar, rawBio, nowIso, nowIso);

        db.prepare(
          `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, created_at)
           VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?)`
        ).run(crypto.randomUUID(), cleanedUsername, newPlayerId, newPlayerId, nowIso);
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      const createdRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(newPlayerId) as any;
      const normalizedRow = normalizePlayer(createdRow);
      void syncProfilesTable(sb, normalizedRow);
      await ensurePresenceCaches(sb);
      touchPlayerLastSeen(sb, normalizedRow.id);

      const webPlayerContext = { ...normalizedRow, _authMode: 'web' as const };
      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, webPlayerContext, normalizedRow.id),
        resolveOwnerAndFollowStatus(sb, webPlayerContext),
        sb
          .from('players')
          .select('id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
          .eq('is_banned', false)
          .order('is_owner', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(50),
      ]);

      const sessionToken = signSessionToken(normalizedRow.id, false, 'web');
      setSessionCookie(req, res, sessionToken);
      broadcastToAll('player:updated', {
        player: compactPlayerForClient({
          ...normalizedRow,
          collectible_usernames: getOwnedCollectibleUsernames(normalizedRow.id, normalizedRow.username),
        }),
      });

      return res.status(201).json({
        player: compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: 'web',
              follows_owner: ownerState.followsOwner,
              joined_channel: true,
              channel_check_reason: 'WEB_BROWSER_MODE',
              channel_check_error: null,
            },
            normalizedRow
          ),
          { includePrivate: true }
        ),
        sessionToken,
        players: (playersRes.data || [])
          .filter((p) => isValidRealTelegramPlayerRow(p))
          .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
        ownerPlayer: ownerState.ownerPlayer
          ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow))
          : null,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal mendaftarkan akun baru' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  const MIN_USERNAME_PRICE_IDR = 1000;
  const MAX_USERNAME_PRICE_IDR = 1_000_000_000;
  const formatIdrPlain = (amount: number) => `Rp ${Math.floor(Number(amount) || 0).toLocaleString('id-ID')}`;

  // Fragment-style Username Availability Check & Store Marketplaces (Rupiah / Uang)
  app.get('/api/usernames/check', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await resolveViewerOrGuest(sb, req).catch(() => null);
      const viewerIsOwner = Boolean(me && isUnlimitedOwner(me));
      const cleaned = sanitizeHandleInput(req.query.username);
      if (cleaned.length < 3) {
        return res.json({
          username: cleaned,
          valid: false,
          available: false,
          ownerBypass: viewerIsOwner,
          alreadyOwnedByMe: false,
          listedPriceIdr: null,
          assetId: null,
          reason: 'Minimal 3 karakter (huruf, angka, atau _)',
        });
      }
      if (!viewerIsOwner && RESERVED_USERNAMES.has(cleaned)) {
        return res.json({
          username: cleaned,
          valid: false,
          available: false,
          ownerBypass: false,
          alreadyOwnedByMe: false,
          listedPriceIdr: null,
          assetId: null,
          reason: 'Username direservasi sistem',
        });
      }
      const db = getSqliteDb();
      const myAssetRow =
        me?.id && !me.is_guest
          ? (db
              .prepare('SELECT id, owner_id, is_listed, price_idr FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
              .get(cleaned, me.id) as any)
          : undefined;
      if (myAssetRow) {
        const isListed = Number(myAssetRow.is_listed || 0) === 1;
        return res.json({
          username: cleaned,
          valid: true,
          available: true,
          ownerBypass: viewerIsOwner,
          alreadyOwnedByMe: true,
          listedPriceIdr: isListed ? Number(myAssetRow.price_idr || 0) : null,
          assetId: String(myAssetRow.id),
          reason: isListed
            ? `Sudah ada di koleksimu (sedang dijual · ${formatIdrPlain(Number(myAssetRow.price_idr || 0))})`
            : 'Sudah ada di koleksi username kamu',
        });
      }

      const otherAssetRow = db
        .prepare('SELECT id, owner_id, is_listed, price_idr FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
        .get(cleaned, me?.id || '') as { id?: string; owner_id?: string; is_listed?: number; price_idr?: number } | undefined;
      const otherPlayerRow = db
        .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1')
        .get(cleaned, me?.id || '') as { id?: string } | undefined;

      if (viewerIsOwner) {
        return res.json({
          username: cleaned,
          valid: true,
          available: true,
          ownerBypass: true,
          alreadyOwnedByMe: false,
          listedPriceIdr:
            otherAssetRow && Number(otherAssetRow.is_listed || 0) === 1
              ? Number(otherAssetRow.price_idr || 0)
              : null,
          assetId:
            otherAssetRow && Number(otherAssetRow.is_listed || 0) === 1
              ? String(otherAssetRow.id)
              : null,
          reason:
            otherAssetRow || otherPlayerRow
              ? 'Mode Owner: bisa langsung ditambah & dipakai meski sudah digunakan akun lain!'
              : 'Username tersedia dan siap ditambahkan!',
        });
      }

      if (otherAssetRow) {
        const isListed = Number(otherAssetRow.is_listed || 0) === 1;
        return res.json({
          username: cleaned,
          valid: true,
          available: false,
          ownerBypass: false,
          alreadyOwnedByMe: false,
          listedPriceIdr: isListed ? Number(otherAssetRow.price_idr || 0) : null,
          assetId: isListed ? String(otherAssetRow.id) : null,
          reason: isListed
            ? `Sedang dijual di Store (${formatIdrPlain(Number(otherAssetRow.price_idr || 0))})`
            : 'Username sudah dimiliki akun lain',
        });
      }
      if (otherPlayerRow) {
        return res.json({
          username: cleaned,
          valid: true,
          available: false,
          ownerBypass: false,
          alreadyOwnedByMe: false,
          listedPriceIdr: null,
          assetId: null,
          reason: 'Username sudah dipakai pengguna lain',
        });
      }
      return res.json({
        username: cleaned,
        valid: true,
        available: true,
        ownerBypass: false,
        alreadyOwnedByMe: false,
        listedPriceIdr: null,
        assetId: null,
        reason: 'Username tersedia dan bisa ditambahkan!',
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal cek username' });
    }
  });

  app.get('/api/usernames/market', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await resolveViewerOrGuest(sb, req);
      const db = getSqliteDb();
      if (me?.id && !me.is_guest) {
        syncSinglePlayerUsernameToAssets(db, me);
      }
      await ensurePresenceCaches(sb);

      const listedRows = db
        .prepare(
          `SELECT ua.*, p.id AS s_id, p.telegram_id AS s_telegram_id, p.auth_source AS s_auth_source,
                  p.name AS s_name, p.full_name AS s_full_name, p.username AS s_username,
                  p.avatar_url AS s_avatar_url, p.is_owner AS s_is_owner, p.role AS s_role,
                  p.border_id AS s_border_id, p.is_banned AS s_is_banned, p.created_at AS s_created_at
           FROM username_assets ua
           LEFT JOIN players p ON p.id = ua.owner_id
           WHERE ua.is_listed = 1
           ORDER BY ua.listed_at DESC, ua.price_idr ASC
           LIMIT 120`
        )
        .all() as any[];

      const listings = listedRows
        .filter((r) => !Number(r.s_is_banned || 0))
        .map((r) => {
          const sellerRaw = r.s_id
            ? {
                id: r.s_id,
                telegram_id: r.s_telegram_id,
                auth_source: r.s_auth_source || (r.s_telegram_id ? 'telegram' : 'web'),
                name: r.s_name || r.s_full_name || r.s_username || 'Member',
                full_name: r.s_full_name || r.s_name || r.s_username || 'Member',
                username: r.s_username || 'member',
                avatar_url: r.s_avatar_url || null,
                is_owner: Number(r.s_is_owner || 0) === 1,
                role: r.s_role || (Number(r.s_is_owner || 0) === 1 ? 'owner' : 'user'),
                border_id: r.s_border_id || null,
                created_at: r.s_created_at || r.created_at,
              }
            : null;
          const resolvedPriceIdr = Number(r.price_idr || 0) > 0 ? Number(r.price_idr) : Math.max(MIN_USERNAME_PRICE_IDR, Number(r.price_coins || 0) * 100);
          return {
            id: String(r.id),
            username: String(r.username),
            owner_id: String(r.owner_id),
            is_listed: true,
            price_idr: resolvedPriceIdr,
            price_coins: Number(r.price_coins || 0),
            is_primary_active: Number(r.is_primary_active || 0) === 1,
            listed_at: r.listed_at || r.created_at,
            last_sold_at: r.last_sold_at || null,
            last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
            created_at: r.created_at,
            seller: sellerRaw
              ? compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(sellerRaw), me))
              : null,
          };
        });

      const myRows =
        me?.id && !me.is_guest
          ? (db
              .prepare(
                `SELECT * FROM username_assets
                 WHERE owner_id = ?
                 ORDER BY sort_order ASC, created_at ASC, rowid ASC`
              )
              .all(me.id) as any[])
          : [];

      const myUsernames = myRows.map((r) => ({
        id: String(r.id),
        username: String(r.username),
        owner_id: String(r.owner_id),
        is_listed: Number(r.is_listed || 0) === 1,
        price_idr: Number(r.price_idr || 0),
        price_coins: Number(r.price_coins || 0),
        is_primary_active: Number(r.is_primary_active || 0) === 1,
        listed_at: r.listed_at || null,
        last_sold_at: r.last_sold_at || null,
        last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
        sort_order: Number(r.sort_order || 0),
        created_at: r.created_at,
      }));

      return res.json({
        listings,
        myUsernames,
        systemInfo: {
          mode: 'direct_p2p_idr',
          currency: 'IDR',
          minPriceIdr: MIN_USERNAME_PRICE_IDR,
          maxPriceIdr: MAX_USERNAME_PRICE_IDR,
          platformFeePercent: 0,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat marketplace username' });
    }
  });

  // Add collectible username directly (from Edit Profil - Telegram style multi-username)
  app.post('/api/usernames/add', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
          message: gate.message,
        });
      }

      const cleaned = sanitizeHandleInput(req.body?.username);
      if (cleaned.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, atau _)' });
      }
      const viewerIsOwner = isUnlimitedOwner(me);
      if (!viewerIsOwner && RESERVED_USERNAMES.has(cleaned)) {
        return res.status(400).json({ error: 'Username tersebut direservasi sistem dan tidak bisa digunakan' });
      }

      const db = getSqliteDb();
      syncSinglePlayerUsernameToAssets(db, me);
      const nowIso = new Date().toISOString();
      const shouldEquip = Boolean(req.body?.equip);

      // Check if user already owns it
      const myExisting = db
        .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
        .get(cleaned, me.id) as any;

      if (!myExisting) {
        if (!viewerIsOwner) {
          const otherAsset = db
            .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
            .get(cleaned, me.id) as { id?: string } | undefined;
          const otherPlayer = db
            .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1')
            .get(cleaned, me.id) as { id?: string } | undefined;
          if (otherAsset || otherPlayer) {
            return res.status(409).json({
              error: `Username @${cleaned} sudah dipakai atau dimiliki akun lain`,
            });
          }
          const myCount = db
            .prepare('SELECT COUNT(*) AS cnt FROM username_assets WHERE owner_id = ?')
            .get(me.id) as { cnt?: number } | undefined;
          if (Number(myCount?.cnt || 0) >= 20) {
            return res.status(400).json({ error: 'Maksimal 20 username koleksi per akun' });
          }
        }
      }

      let assetRow: any;
      db.exec('BEGIN IMMEDIATE');
      try {
        if (myExisting) {
          assetRow = myExisting;
        } else {
          const newId = crypto.randomUUID();
          const nextOrder = getNextUsernameSortOrder(db, me.id);
          db.prepare(
            `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
             VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?, ?)`
          ).run(newId, cleaned, me.id, shouldEquip ? 1 : 0, me.id, nextOrder, nowIso);
          assetRow = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(newId) as any;
        }

        if (shouldEquip && assetRow) {
          db.prepare('UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?').run(me.id);
          db.prepare('UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?').run(
            assetRow.id
          );
          db.prepare('UPDATE players SET username = ?, updated_at = ? WHERE id = ?').run(
            assetRow.username,
            nowIso,
            me.id
          );
          assetRow = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(assetRow.id) as any;
        }
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      let updatedPlayerPayload: any = undefined;
      if (shouldEquip) {
        invalidatePlayerAuthCache(me.id);
        invalidateFeedCache();
        invalidateStoriesCache();
        const updatedRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
        const normalized = normalizePlayer(updatedRow);
        void syncProfilesTable(sb, normalized);
        await ensurePresenceCaches(sb);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, { ...normalized, _authMode: me._authMode }, me.id),
          resolveOwnerAndFollowStatus(sb, { ...normalized, _authMode: me._authMode }),
        ]);
        updatedPlayerPayload = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
            },
            normalized
          ),
          { includePrivate: true }
        );
        broadcastToAll('player:updated', { player: compactPlayerForClient(updatedPlayerPayload) });
      }

      checkpointSqliteDb('TRUNCATE');
      broadcastToAll('username_market:updated', { action: 'added', username: cleaned });
      return res.status(myExisting ? 200 : 201).json({
        ok: true,
        asset: {
          ...assetRow,
          price_idr: Number(assetRow.price_idr || 0),
          is_listed: Number(assetRow.is_listed || 0) === 1,
          is_primary_active: Number(assetRow.is_primary_active || 0) === 1,
          sort_order: Number(assetRow.sort_order || 0),
        },
        ...(updatedPlayerPayload ? { player: updatedPlayerPayload } : {}),
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menambahkan username' });
    }
  });

  // Atomic batch restore / batch add collectible usernames (used on app update recovery & multi-paste add)
  app.post('/api/usernames/bulk-restore', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
          message: gate.message,
        });
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0) {
        return res.status(400).json({ error: 'Daftar username kosong' });
      }

      const viewerIsOwner = isUnlimitedOwner(me);
      const equipFirst = Boolean(req.body?.equipFirst);
      const restorePrimary = Boolean(req.body?.restorePrimary);
      const restoreListingState = Boolean(req.body?.restoreListingState);

      const normalizedItems: Array<{
        username: string;
        is_listed: boolean;
        price_idr: number;
        is_primary_active: boolean;
      }> = [];
      const seenHandles = new Set<string>();
      for (const raw of rawItems.slice(0, 120)) {
        const handle = sanitizeHandleInput(typeof raw === 'string' ? raw : raw?.username);
        if (handle.length < 3 || seenHandles.has(handle)) continue;
        if (!viewerIsOwner && RESERVED_USERNAMES.has(handle)) continue;
        seenHandles.add(handle);
        const rawPrice =
          typeof raw === 'object' && raw !== null ? Math.floor(Number(raw.price_idr || 0)) : 0;
        const validPrice =
          Number.isFinite(rawPrice) && rawPrice >= MIN_USERNAME_PRICE_IDR
            ? Math.min(MAX_USERNAME_PRICE_IDR, rawPrice)
            : 0;
        const wantsListed =
          typeof raw === 'object' && raw !== null && Boolean(raw.is_listed) && validPrice >= MIN_USERNAME_PRICE_IDR;
        const wantsPrimary =
          typeof raw === 'object' && raw !== null && Boolean(raw.is_primary_active);
        normalizedItems.push({
          username: handle,
          is_listed: wantsListed,
          price_idr: validPrice,
          is_primary_active: wantsPrimary,
        });
      }

      if (normalizedItems.length === 0) {
        return res.status(400).json({ error: 'Tidak ada username valid (minimal 3 karakter huruf/angka/_)' });
      }

      const db = getSqliteDb();
      syncSinglePlayerUsernameToAssets(db, me);
      const nowIso = new Date().toISOString();
      let restoredCount = 0;
      let skippedCount = 0;
      let targetPrimaryHandle: string | null = null;

      db.exec('BEGIN IMMEDIATE');
      try {
        let nextSortOrder = getNextUsernameSortOrder(db, me.id);
        let currentOwnedCount = Number(
          (
            db.prepare('SELECT COUNT(*) AS cnt FROM username_assets WHERE owner_id = ?').get(me.id) as
              | { cnt?: number }
              | undefined
          )?.cnt || 0
        );

        for (let idx = 0; idx < normalizedItems.length; idx++) {
          const item = normalizedItems[idx];
          const existingMine = db
            .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
            .get(item.username, me.id) as any;

          if (existingMine) {
            if (
              restoreListingState &&
              item.is_listed &&
              item.price_idr >= MIN_USERNAME_PRICE_IDR &&
              Number(existingMine.is_listed || 0) === 0
            ) {
              db.prepare('UPDATE username_assets SET is_listed = 1, price_idr = ?, listed_at = ? WHERE id = ?').run(
                item.price_idr,
                nowIso,
                existingMine.id
              );
              restoredCount++;
            }
            if ((equipFirst && idx === 0) || (restorePrimary && item.is_primary_active)) {
              targetPrimaryHandle = String(existingMine.username);
            }
            continue;
          }

          if (!viewerIsOwner) {
            if (currentOwnedCount >= 20) {
              skippedCount++;
              continue;
            }
            const otherAsset = db
              .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
              .get(item.username, me.id) as { id?: string } | undefined;
            const otherPlayer = db
              .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1')
              .get(item.username, me.id) as { id?: string } | undefined;
            if (otherAsset || otherPlayer) {
              skippedCount++;
              continue;
            }
          }

          db.prepare(
            `INSERT INTO username_assets (
              id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, listed_at, sort_order, created_at
            ) VALUES (?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?)`
          ).run(
            crypto.randomUUID(),
            item.username,
            me.id,
            item.is_listed ? 1 : 0,
            item.price_idr,
            me.id,
            item.is_listed ? nowIso : null,
            nextSortOrder++,
            nowIso
          );
          currentOwnedCount++;
          restoredCount++;

          if ((equipFirst && idx === 0) || (restorePrimary && item.is_primary_active)) {
            targetPrimaryHandle = item.username;
          }
        }

        if (
          targetPrimaryHandle &&
          targetPrimaryHandle.toLowerCase() !== String(me.username || '').toLowerCase()
        ) {
          const targetRow = db
            .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
            .get(targetPrimaryHandle, me.id) as any;
          if (targetRow) {
            db.prepare('UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?').run(me.id);
            db.prepare(
              'UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?'
            ).run(targetRow.id);
            db.prepare('UPDATE players SET username = ?, updated_at = ? WHERE id = ?').run(
              targetRow.username,
              nowIso,
              me.id
            );
          } else {
            targetPrimaryHandle = null;
          }
        } else {
          targetPrimaryHandle = null;
        }

        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      const myRows = db
        .prepare(
          `SELECT * FROM username_assets
           WHERE owner_id = ?
           ORDER BY sort_order ASC, created_at ASC, rowid ASC`
        )
        .all(me.id) as any[];

      const myUsernames = myRows.map((r) => ({
        id: String(r.id),
        username: String(r.username),
        owner_id: String(r.owner_id),
        is_listed: Number(r.is_listed || 0) === 1,
        price_idr: Number(r.price_idr || 0),
        price_coins: Number(r.price_coins || 0),
        is_primary_active: Number(r.is_primary_active || 0) === 1,
        listed_at: r.listed_at || null,
        last_sold_at: r.last_sold_at || null,
        last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
        sort_order: Number(r.sort_order || 0),
        created_at: r.created_at,
      }));

      let updatedPlayerPayload: any = undefined;
      if (targetPrimaryHandle || restoredCount > 0) {
        invalidatePlayerAuthCache(me.id);
        invalidateFeedCache();
        invalidateStoriesCache();
        const updatedRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
        const normalized = normalizePlayer(updatedRow);
        void syncProfilesTable(sb, normalized);
        await ensurePresenceCaches(sb);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, { ...normalized, _authMode: me._authMode }, me.id),
          resolveOwnerAndFollowStatus(sb, { ...normalized, _authMode: me._authMode }),
        ]);
        updatedPlayerPayload = compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
            },
            normalized
          ),
          { includePrivate: true }
        );
        if (targetPrimaryHandle) {
          broadcastToAll('player:updated', { player: compactPlayerForClient(updatedPlayerPayload) });
        }
      }

      if (restoredCount > 0 || targetPrimaryHandle) {
        checkpointSqliteDb('TRUNCATE');
        broadcastToAll('username_market:updated', { action: 'bulk_restored', count: restoredCount });
      }

      return res.json({
        ok: true,
        restoredCount,
        skippedCount,
        myUsernames,
        ...(updatedPlayerPayload ? { player: updatedPlayerPayload } : {}),
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memulihkan daftar username' });
    }
  });

  app.post('/api/usernames/reorder', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const rawIds = Array.isArray(req.body?.ordered_ids) ? req.body.ordered_ids : [];
      const rawUsernames = Array.isArray(req.body?.ordered_usernames) ? req.body.ordered_usernames : [];
      const db = getSqliteDb();
      syncSinglePlayerUsernameToAssets(db, me);

      const currentRows = db
        .prepare(
          `SELECT * FROM username_assets
           WHERE owner_id = ?
           ORDER BY sort_order ASC, created_at ASC, rowid ASC`
        )
        .all(me.id) as any[];

      const byId = new Map<string, any>(currentRows.map((r) => [String(r.id), r]));
      const byName = new Map<string, any>(
        currentRows.map((r) => [String(r.username || '').toLowerCase(), r])
      );
      const orderedRows: any[] = [];
      const seenIds = new Set<string>();

      for (const idRaw of rawIds) {
        const row = byId.get(String(idRaw || '').trim());
        if (row && !seenIds.has(String(row.id))) {
          seenIds.add(String(row.id));
          orderedRows.push(row);
        }
      }
      for (const nameRaw of rawUsernames) {
        const clean = sanitizeHandleInput(String(nameRaw || ''));
        const row = byName.get(clean);
        if (row && !seenIds.has(String(row.id))) {
          seenIds.add(String(row.id));
          orderedRows.push(row);
        }
      }
      for (const row of currentRows) {
        if (!seenIds.has(String(row.id))) {
          seenIds.add(String(row.id));
          orderedRows.push(row);
        }
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        const upd = db.prepare('UPDATE username_assets SET sort_order = ? WHERE id = ? AND owner_id = ?');
        orderedRows.forEach((r, idx) => {
          upd.run(idx + 1, r.id, me.id);
        });
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      const myRows = db
        .prepare(
          `SELECT * FROM username_assets
           WHERE owner_id = ?
           ORDER BY sort_order ASC, created_at ASC, rowid ASC`
        )
        .all(me.id) as any[];
      const myUsernames = myRows.map((r) => ({
        id: String(r.id),
        username: String(r.username),
        owner_id: String(r.owner_id),
        is_listed: Number(r.is_listed || 0) === 1,
        price_idr: Number(r.price_idr || 0),
        price_coins: Number(r.price_coins || 0),
        is_primary_active: Number(r.is_primary_active || 0) === 1,
        listed_at: r.listed_at || null,
        last_sold_at: r.last_sold_at || null,
        last_sold_price: r.last_sold_price ? Number(r.last_sold_price) : null,
        sort_order: Number(r.sort_order || 0),
        created_at: r.created_at,
      }));

      checkpointSqliteDb('TRUNCATE');
      invalidatePlayerAuthCache(me.id);
      const updatedRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
      const normalized = normalizePlayer(updatedRow);
      const [enriched, ownerState] = await Promise.all([
        enrichPlayerStats(sb, { ...normalized, _authMode: me._authMode }, me.id),
        resolveOwnerAndFollowStatus(sb, { ...normalized, _authMode: me._authMode }),
      ]);
      const fullPlayer = compactPlayerForClient(
        attachPresenceToPlayer(
          {
            ...enriched,
            auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
          },
          normalized
        ),
        { includePrivate: true }
      );
      broadcastToAll('player:updated', { player: compactPlayerForClient(fullPlayer) });
      broadcastToAll('username_market:updated', { action: 'reordered', owner_id: me.id });
      return res.json({ ok: true, myUsernames, player: fullPlayer });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengatur urutan username' });
    }
  });

  app.delete('/api/usernames/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const assetId = String(req.params.id || '').trim();
      if (!isUuid(assetId)) return res.status(400).json({ error: 'ID username tidak valid' });

      const db = getSqliteDb();
      const asset = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(assetId) as any;
      if (!asset) return res.status(404).json({ error: 'Username tidak ditemukan' });
      if (String(asset.owner_id) !== String(me.id)) {
        return res.status(403).json({ error: 'Username tersebut bukan milik kamu' });
      }
      if (
        Number(asset.is_primary_active || 0) === 1 ||
        String(me.username || '').toLowerCase() === String(asset.username || '').toLowerCase()
      ) {
        return res.status(400).json({
          error: 'Username yang sedang aktif dipakai tidak bisa dihapus. Pindah ke username lain dulu.',
        });
      }

      db.prepare('DELETE FROM username_assets WHERE id = ?').run(assetId);
      checkpointSqliteDb('TRUNCATE');
      broadcastToAll('username_market:updated', { action: 'removed', username: asset.username });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus username' });
    }
  });

  app.post('/api/usernames/list', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
          message: gate.message,
        });
      }

      const cleaned = sanitizeHandleInput(req.body?.username);
      if (cleaned.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, atau _)' });
      }
      const viewerIsOwner = isUnlimitedOwner(me);
      if (!viewerIsOwner && RESERVED_USERNAMES.has(cleaned)) {
        return res.status(400).json({ error: 'Username tersebut direservasi sistem dan tidak bisa dijual' });
      }
      const priceIdr = Math.floor(Number(req.body?.price_idr));
      if (!Number.isFinite(priceIdr) || priceIdr < MIN_USERNAME_PRICE_IDR || priceIdr > MAX_USERNAME_PRICE_IDR) {
        return res.status(400).json({
          error: `Harga username harus antara ${formatIdrPlain(MIN_USERNAME_PRICE_IDR)} sampai ${formatIdrPlain(MAX_USERNAME_PRICE_IDR)}`,
        });
      }

      const db = getSqliteDb();
      syncSinglePlayerUsernameToAssets(db, me);
      const nowIso = new Date().toISOString();

      const myExistingAsset = db
        .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
        .get(cleaned, me.id) as any;

      if (myExistingAsset) {
        db.prepare(
          'UPDATE username_assets SET is_listed = 1, price_idr = ?, listed_at = ? WHERE id = ?'
        ).run(priceIdr, nowIso, myExistingAsset.id);
        checkpointSqliteDb('TRUNCATE');
        broadcastToAll('username_market:updated', { action: 'listed', username: cleaned });
        const updatedAsset = db.prepare('SELECT * FROM username_assets WHERE id = ?').get(myExistingAsset.id) as any;
        return res.json({
          ok: true,
          asset: {
            ...updatedAsset,
            price_idr: Number(updatedAsset.price_idr || 0),
            is_listed: true,
            is_primary_active: Number(updatedAsset.is_primary_active || 0) === 1,
          },
        });
      }

      if (!viewerIsOwner) {
        const otherAsset = db
          .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
          .get(cleaned, me.id) as { id?: string } | undefined;
        if (otherAsset) {
          return res.status(409).json({ error: `Username @${cleaned} sudah dimiliki pengguna lain` });
        }
        const existingPlayerOwner = db
          .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1')
          .get(cleaned, me.id) as { id?: string } | undefined;
        if (existingPlayerOwner) {
          return res.status(409).json({ error: `Username @${cleaned} sudah dipakai pengguna lain` });
        }
        const listedCountRow = db
          .prepare('SELECT COUNT(*) AS cnt FROM username_assets WHERE owner_id = ? AND is_listed = 1')
          .get(me.id) as { cnt?: number } | undefined;
        if (Number(listedCountRow?.cnt || 0) >= 20) {
          return res.status(400).json({ error: 'Maksimal 20 username aktif yang dijual bersamaan' });
        }
      }

      const assetId = crypto.randomUUID();
      const isPrimaryActive = String(me.username || '').toLowerCase() === cleaned ? 1 : 0;
      const nextOrder = getNextUsernameSortOrder(db, me.id);
      db.prepare(
        `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, listed_at, sort_order, created_at)
         VALUES (?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?)`
      ).run(assetId, cleaned, me.id, priceIdr, isPrimaryActive, me.id, nowIso, nextOrder, nowIso);

      checkpointSqliteDb('TRUNCATE');
      broadcastToAll('username_market:updated', { action: 'listed', username: cleaned });
      const createdAsset = db.prepare('SELECT * FROM username_assets WHERE id = ?').get(assetId) as any;
      return res.status(201).json({
        ok: true,
        asset: {
          ...createdAsset,
          price_idr: Number(createdAsset.price_idr || 0),
          is_listed: true,
          is_primary_active: Number(createdAsset.is_primary_active || 0) === 1,
          sort_order: Number(createdAsset.sort_order || 0),
        },
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menjual username' });
    }
  });

  app.patch('/api/usernames/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const assetId = String(req.params.id || '').trim();
      if (!isUuid(assetId)) return res.status(400).json({ error: 'ID username tidak valid' });

      const db = getSqliteDb();
      const asset = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(assetId) as any;
      if (!asset) return res.status(404).json({ error: 'Username tidak ditemukan' });
      const isAssetOwner = String(asset.owner_id) === String(me.id);
      const isModerationUnlist = req.body?.is_listed === false && req.body?.price_idr === undefined && isUnlimitedOwner(me);
      if (!isAssetOwner && !isModerationUnlist) {
        return res.status(403).json({ error: 'Hanya pemilik username yang dapat mengubah listing ini' });
      }

      let nextListed = Number(asset.is_listed || 0) === 1;
      let nextPriceIdr = Number(asset.price_idr || 0);
      if (typeof req.body?.is_listed === 'boolean') {
        nextListed = req.body.is_listed;
      }
      if (req.body?.price_idr !== undefined) {
        const parsed = Math.floor(Number(req.body.price_idr));
        if (!Number.isFinite(parsed) || parsed < MIN_USERNAME_PRICE_IDR || parsed > MAX_USERNAME_PRICE_IDR) {
          return res.status(400).json({
            error: `Harga username harus antara ${formatIdrPlain(MIN_USERNAME_PRICE_IDR)} sampai ${formatIdrPlain(MAX_USERNAME_PRICE_IDR)}`,
          });
        }
        nextPriceIdr = parsed;
      }
      if (nextListed && nextPriceIdr < MIN_USERNAME_PRICE_IDR) {
        return res.status(400).json({
          error: `Harga username minimal ${formatIdrPlain(MIN_USERNAME_PRICE_IDR)} untuk dijual`,
        });
      }

      const nowIso = new Date().toISOString();
      db.prepare('UPDATE username_assets SET is_listed = ?, price_idr = ?, listed_at = ? WHERE id = ?').run(
        nextListed ? 1 : 0,
        nextPriceIdr,
        nextListed ? asset.listed_at || nowIso : null,
        assetId
      );

      checkpointSqliteDb('TRUNCATE');
      broadcastToAll('username_market:updated', { action: 'updated', username: asset.username });
      const updated = db.prepare('SELECT * FROM username_assets WHERE id = ?').get(assetId) as any;
      return res.json({
        ok: true,
        asset: {
          ...updated,
          price_idr: Number(updated.price_idr || 0),
          is_listed: Number(updated.is_listed || 0) === 1,
          is_primary_active: Number(updated.is_primary_active || 0) === 1,
        },
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memperbarui username' });
    }
  });

  // Send / Transfer Username to a Friend (automatically equips onto recipient's profile!)
  app.post('/api/usernames/transfer', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const assetId = String(req.body?.asset_id || '').trim();
      const sourceHandle = sanitizeHandleInput(req.body?.username);
      const targetPlayerId = String(req.body?.to_player_id || '').trim();
      const targetHandle = sanitizeHandleInput(req.body?.to_username);
      if ((!isUuid(assetId) && sourceHandle.length < 3) || (!isUuid(targetPlayerId) && targetHandle.length < 3)) {
        return res.status(400).json({ error: 'Pilih username dan masukkan @username penerima yang valid' });
      }

      const db = getSqliteDb();
      syncSinglePlayerUsernameToAssets(db, me);
      const viewerIsOwner = isUnlimitedOwner(me);
      const nowIso = new Date().toISOString();
      let txOut: {
        username: string;
        sellerRow: any;
        buyerRow: any;
        sellerReassignedTo: string | null;
        priceIdr: number;
      };

      db.exec('BEGIN IMMEDIATE');
      try {
        let asset = isUuid(assetId)
          ? (db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(assetId) as any)
          : (db
              .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
              .get(sourceHandle, me.id) as any);

        // Allow minting & sending a brand new handle straight to friend in one atomic step
        if (!asset && sourceHandle.length >= 3) {
          if (!viewerIsOwner) {
            if (RESERVED_USERNAMES.has(sourceHandle)) {
              db.exec('ROLLBACK');
              return res.status(400).json({ error: 'Username tersebut direservasi sistem dan tidak bisa dikirim' });
            }
            const otherAsset = db
              .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
              .get(sourceHandle, me.id) as { id?: string } | undefined;
            const otherPlayer = db
              .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1')
              .get(sourceHandle, me.id) as { id?: string } | undefined;
            if (otherAsset || otherPlayer) {
              db.exec('ROLLBACK');
              return res.status(409).json({
                error: `Username @${sourceHandle} sudah dipakai atau dimiliki akun lain`,
              });
            }
          } else if (RESERVED_USERNAMES.has(sourceHandle)) {
            db.exec('ROLLBACK');
            return res.status(400).json({ error: 'Username tersebut direservasi sistem' });
          }
          const createdId = crypto.randomUUID();
          const sellerNextOrder = getNextUsernameSortOrder(db, me.id);
          db.prepare(
            `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
             VALUES (?, ?, ?, 0, 0, 0, 0, ?, ?, ?)`
          ).run(createdId, sourceHandle, me.id, me.id, sellerNextOrder, nowIso);
          asset = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(createdId) as any;
        }

        if (!asset) {
          db.exec('ROLLBACK');
          return res.status(404).json({ error: 'Username tidak ditemukan' });
        }
        if (String(asset.owner_id) !== String(me.id)) {
          db.exec('ROLLBACK');
          return res.status(403).json({ error: 'Hanya pemilik username yang dapat mengirim username ini' });
        }

        let buyerRow = isUuid(targetPlayerId)
          ? (db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(targetPlayerId) as any)
          : null;
        if (!buyerRow && targetHandle.length >= 3) {
          buyerRow = db
            .prepare('SELECT * FROM players WHERE LOWER(username) = LOWER(?) ORDER BY is_owner ASC, created_at ASC LIMIT 1')
            .get(targetHandle) as any;
        }
        if (!buyerRow && targetHandle.length >= 3) {
          const targetAsset = db
            .prepare('SELECT owner_id FROM username_assets WHERE LOWER(username) = LOWER(?) ORDER BY created_at ASC LIMIT 1')
            .get(targetHandle) as { owner_id?: string } | undefined;
          if (targetAsset?.owner_id) {
            buyerRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(targetAsset.owner_id) as any;
          }
        }
        if (!buyerRow) {
          db.exec('ROLLBACK');
          return res.status(404).json({ error: `Akun penerima @${targetHandle || 'tujuan'} tidak ditemukan` });
        }
        if (String(buyerRow.id) === String(me.id)) {
          db.exec('ROLLBACK');
          return res.status(400).json({ error: 'Tidak perlu mengirim username ke akun sendiri' });
        }

        const alreadyOwnedByBuyer = db
          .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
          .get(asset.username, buyerRow.id) as { id?: string } | undefined;
        if (alreadyOwnedByBuyer) {
          db.exec('ROLLBACK');
          return res.status(409).json({
            error: `@${buyerRow.username || targetHandle} sudah memiliki username @${asset.username}`,
          });
        }

        // Preserve recipient's previous primary username inside username_assets before equipping the new one
        const buyerPrevClean = sanitizeHandleInput(buyerRow.username);
        if (buyerPrevClean.length >= 3) {
          const buyerPrevExists = db
            .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
            .get(buyerPrevClean, buyerRow.id) as { id?: string } | undefined;
          if (!buyerPrevExists?.id) {
            const buyerPrevOrder = getNextUsernameSortOrder(db, buyerRow.id);
            db.prepare(
              `INSERT OR IGNORE INTO username_assets (
                id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at
              ) VALUES (?, ?, ?, 0, 0, 0, 0, ?, ?, ?)`
            ).run(
              crypto.randomUUID(),
              buyerPrevClean,
              buyerRow.id,
              buyerRow.id,
              buyerPrevOrder,
              buyerRow.created_at || nowIso
            );
          }
        }

        // Deactivate any previous primary handle on recipient, then transfer + auto-equip on recipient's profile!
        db.prepare('UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?').run(buyerRow.id);

        const priceIdr = Number(asset.price_idr || 0);
        const buyerNextOrder = getNextUsernameSortOrder(db, buyerRow.id);
        db.prepare(
          `UPDATE username_assets
           SET owner_id = ?, is_listed = 0, is_primary_active = 1, listed_at = NULL, last_sold_at = ?, last_sold_price = ?, sort_order = ?
           WHERE id = ?`
        ).run(buyerRow.id, nowIso, priceIdr > 0 ? priceIdr : null, buyerNextOrder, asset.id);

        db.prepare('UPDATE players SET username = ?, updated_at = ? WHERE id = ?').run(
          asset.username,
          nowIso,
          buyerRow.id
        );

        const sellerRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
        let sellerReassignedTo: string | null = null;
        if (sellerRow && String(sellerRow.username || '').toLowerCase() === String(asset.username || '').toLowerCase()) {
          const altAsset = db
            .prepare(
              `SELECT * FROM username_assets
               WHERE owner_id = ? AND id != ?
               ORDER BY sort_order ASC, created_at ASC, rowid ASC
               LIMIT 1`
            )
            .get(sellerRow.id, asset.id) as any;
          if (altAsset?.username) {
            sellerReassignedTo = String(altAsset.username);
            db.prepare('UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?').run(
              altAsset.id
            );
          } else {
            const baseFallback = `member_${String(sellerRow.id).replace(/-/g, '').slice(0, 6)}`;
            let candidate = baseFallback;
            let suffix = 1;
            while (
              db.prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1').get(candidate) ||
              db.prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1').get(candidate)
            ) {
              candidate = `${baseFallback}_${suffix++}`;
            }
            sellerReassignedTo = candidate;
            const sellerFallbackOrder = getNextUsernameSortOrder(db, sellerRow.id);
            db.prepare(
              `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
               VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?, ?)`
            ).run(crypto.randomUUID(), sellerReassignedTo, sellerRow.id, sellerRow.id, sellerFallbackOrder, nowIso);
          }
          db.prepare('UPDATE players SET username = ?, updated_at = ? WHERE id = ?').run(
            sellerReassignedTo,
            nowIso,
            sellerRow.id
          );
        }

        db.prepare(
          `INSERT INTO transactions (id, sender_id, receiver_id, from_player_id, to_player_id, amount, tx_type, type, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'username_transfer', 'username_transfer', ?, ?)`
        ).run(
          crypto.randomUUID(),
          me.id,
          buyerRow.id,
          me.id,
          buyerRow.id,
          priceIdr,
          `Transfer username @${asset.username} ke @${buyerRow.username || targetHandle} (langsung terpasang di profil)`,
          nowIso
        );

        const freshSeller = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
        const freshBuyer = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(buyerRow.id) as any;
        txOut = {
          username: String(asset.username),
          sellerRow: freshSeller,
          buyerRow: freshBuyer,
          sellerReassignedTo,
          priceIdr,
        };
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      invalidatePlayerAuthCache(txOut.sellerRow.id);
      invalidatePlayerAuthCache(txOut.buyerRow.id);
      invalidateFeedCache();
      invalidateStoriesCache();
      const sellerNorm = normalizePlayer(txOut.sellerRow);
      const buyerNorm = normalizePlayer(txOut.buyerRow);
      void syncProfilesTable(sb, sellerNorm);
      void syncProfilesTable(sb, buyerNorm);

      await ensurePresenceCaches(sb);
      const [sellerEnriched, buyerEnriched] = await Promise.all([
        enrichPlayerStats(sb, sellerNorm, me.id),
        enrichPlayerStats(sb, buyerNorm, buyerNorm.id),
      ]);

      const buyerNotif = await insertNotificationSafe(sb, {
        toPlayerId: buyerNorm.id,
        fromPlayerId: sellerNorm.id,
        type: 'transfer',
        title: `Kamu Menerima Username @${txOut.username}!`,
        message: `@${sellerNorm.username} mengirim username @${txOut.username} dan langsung terpasang aktif di profilmu!`,
      }).catch(() => null);

      if (buyerNotif) {
        broadcastToPlayer(buyerNorm.id, 'notification:new', {
          ...buyerNotif,
          from_player: compactPlayerForClient(sellerEnriched),
        });
      }
      checkpointSqliteDb('TRUNCATE');
      const compactSeller = compactPlayerForClient(attachPresenceToPlayer(sellerEnriched, me));
      const compactBuyerPublic = compactPlayerForClient(attachPresenceToPlayer(buyerEnriched, me));
      const compactBuyerPrivate = compactPlayerForClient(
        attachPresenceToPlayer(buyerEnriched, buyerNorm),
        { includePrivate: true }
      );
      broadcastToAll('player:updated', { player: compactSeller });
      broadcastToAll('player:updated', { player: compactBuyerPublic });
      broadcastToPlayer(buyerNorm.id, 'player:updated', { player: compactBuyerPrivate });
      broadcastToAll('username_market:updated', { action: 'transferred', username: txOut.username });

      return res.json({
        ok: true,
        username: txOut.username,
        toPlayer: compactBuyerPublic,
        sellerPlayer: compactPlayerForClient(
          attachPresenceToPlayer(sellerEnriched, sellerNorm),
          { includePrivate: true }
        ),
        sellerReassignedTo: txOut.sellerReassignedTo,
        autoEquipped: true,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengirim username' });
    }
  });

  app.post('/api/usernames/buy', (_req: Request, res: Response) => {
    return res.status(400).json({
      error:
        'Pembelian username menggunakan Uang (Rp) langsung ke akun penjual lewat chat (bukan Coin). Hubungi penjual untuk pembayaran lalu penjual mengirim username ke akunmu.',
    });
  });

  app.post('/api/usernames/equip', async (req: Request, res: Response) => {
    const sb = getSupabase();
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const assetId = String(req.body?.asset_id || '').trim();
      const targetHandle = sanitizeHandleInput(req.body?.username);
      if (!assetId && !targetHandle) {
        return res.status(400).json({ error: 'Pilih username yang ingin dipakai' });
      }

      const db = getSqliteDb();
      const viewerIsOwner = isUnlimitedOwner(me);
      syncSinglePlayerUsernameToAssets(db, me);
      let asset = assetId
        ? (db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(assetId) as any)
        : (db
            .prepare('SELECT * FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
            .get(targetHandle, me.id) as any);

      // Owner Faiz can directly equip any typed username even if already used/owned by another account
      if (!asset && viewerIsOwner && targetHandle.length >= 3) {
        const newId = crypto.randomUUID();
        const nowIso = new Date().toISOString();
        const nextOrder = getNextUsernameSortOrder(db, me.id);
        db.prepare(
          `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
           VALUES (?, ?, ?, 0, 0, 0, 0, ?, ?, ?)`
        ).run(newId, targetHandle, me.id, me.id, nextOrder, nowIso);
        asset = db.prepare('SELECT * FROM username_assets WHERE id = ? LIMIT 1').get(newId) as any;
      }

      if (!asset) return res.status(404).json({ error: 'Username tidak ditemukan' });
      if (String(asset.owner_id) !== String(me.id)) {
        return res.status(403).json({ error: 'Username tersebut bukan milik kamu' });
      }

      if (!viewerIsOwner) {
        const conflict = db
          .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? AND is_owner = 0 LIMIT 1')
          .get(asset.username, me.id) as { id?: string } | undefined;
        if (conflict) {
          return res.status(409).json({ error: 'Username sedang dipakai akun lain' });
        }
      }

      const nowIso = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?').run(me.id);
        db.prepare('UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?').run(
          asset.id
        );
        db.prepare('UPDATE players SET username = ?, updated_at = ? WHERE id = ?').run(
          asset.username,
          nowIso,
          me.id
        );
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      checkpointSqliteDb('TRUNCATE');
      invalidatePlayerAuthCache(me.id);
      invalidateFeedCache();
      invalidateStoriesCache();

      const updatedRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(me.id) as any;
      const normalized = normalizePlayer(updatedRow);
      void syncProfilesTable(sb, normalized);
      await ensurePresenceCaches(sb);
      const [enriched, ownerState] = await Promise.all([
        enrichPlayerStats(sb, { ...normalized, _authMode: me._authMode }, me.id),
        resolveOwnerAndFollowStatus(sb, { ...normalized, _authMode: me._authMode }),
      ]);
      const fullPlayer = compactPlayerForClient(
        attachPresenceToPlayer(
          {
            ...enriched,
            auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
          },
          normalized
        ),
        { includePrivate: true }
      );

      broadcastToAll('player:updated', { player: compactPlayerForClient(fullPlayer) });
      broadcastToAll('username_market:updated', { action: 'equipped', username: asset.username });
      return res.json({ ok: true, player: fullPlayer, username: asset.username });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengganti username aktif' });
    }
  });

  // Safe self-healing endpoint for Web-registered users if a Cloud Run container updates/resets
  app.post('/api/auth/restore-web-account', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const rawName = String(req.body?.name || req.body?.full_name || '').trim().slice(0, 20);
      const cleanedUsername = sanitizeHandleInput(req.body?.username);
      if (!rawName || cleanedUsername.length < 3 || RESERVED_USERNAMES.has(cleanedUsername)) {
        return res.status(400).json({ error: 'Data pemulihan akun tidak valid' });
      }
      const rawBio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 300) : '';
      const cleanAvatar = req.body?.avatar_url ? sanitizeUrl(req.body.avatar_url) : null;
      const requestedId = isUuid(req.body?.id) ? String(req.body.id) : crypto.randomUUID();
      const extraUsernames = Array.isArray(req.body?.usernames) ? req.body.usernames : [];
      const db = getSqliteDb();

      const existingById = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(requestedId) as any;
      const existingByUsername = db
        .prepare('SELECT * FROM players WHERE LOWER(username) = LOWER(?) LIMIT 1')
        .get(cleanedUsername) as any;

      // Never overwrite an existing account (e.g. Owner or another real user)
      if (existingById || existingByUsername) {
        const matched = existingById || existingByUsername;
        if (Number(matched.telegram_id || 0) > 0 || matched.is_owner) {
          return res.status(409).json({ error: 'Akun Telegram sudah ada, silakan login dengan username Telegram.' });
        }
        const normalizedExisting = normalizePlayer(matched);
        const sessionToken = signSessionToken(normalizedExisting.id, false, 'web');
        setSessionCookie(req, res, sessionToken);
        const [enriched, ownerState, playersRes] = await Promise.all([
          enrichPlayerStats(sb, { ...normalizedExisting, _authMode: 'web' }, normalizedExisting.id),
          resolveOwnerAndFollowStatus(sb, { ...normalizedExisting, _authMode: 'web' }),
          sb
            .from('players')
            .select('id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
            .eq('is_banned', false)
            .order('is_owner', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(50),
        ]);
        return res.json({
          restored: false,
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: 'web',
                follows_owner: ownerState.followsOwner,
                joined_channel: true,
              },
              normalizedExisting
            ),
            { includePrivate: true }
          ),
          sessionToken,
          players: (playersRes.data || [])
            .filter((p) => isValidRealTelegramPlayerRow(p))
            .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedExisting))),
          ownerPlayer: ownerState.ownerPlayer
            ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedExisting))
            : null,
        });
      }

      const nowIso = new Date().toISOString();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          `INSERT INTO players (id, telegram_id, auth_source, name, full_name, username, avatar_url, bio, coins, balance, role, is_owner, is_banned, border_id, has_followed_owner, created_at, updated_at)
           VALUES (?, NULL, 'web', ?, ?, ?, ?, ?, 500, 500, 'user', 0, 0, NULL, ?, ?, ?)`
        ).run(
          requestedId,
          rawName,
          rawName,
          cleanedUsername,
          cleanAvatar,
          rawBio,
          req.body?.follows_owner ? 1 : 0,
          nowIso,
          nowIso
        );

        let restoreOrder = 1;
        db.prepare(
          `INSERT OR IGNORE INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
           VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?, ?)`
        ).run(crypto.randomUUID(), cleanedUsername, requestedId, requestedId, restoreOrder++, nowIso);

        for (const item of extraUsernames.slice(0, 40)) {
          const handle = sanitizeHandleInput(typeof item === 'string' ? item : item?.username);
          if (handle.length < 3 || RESERVED_USERNAMES.has(handle) || handle === cleanedUsername) continue;
          const clash = db
            .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) LIMIT 1')
            .get(handle) as { id?: string } | undefined;
          if (clash?.id) continue;
          db.prepare(
            `INSERT OR IGNORE INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
             VALUES (?, ?, ?, 0, 0, 0, 0, ?, ?, ?)`
          ).run(crypto.randomUUID(), handle, requestedId, requestedId, restoreOrder++, nowIso);
        }
        db.exec('COMMIT');
      } catch (txErr) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        throw txErr;
      }

      const createdRow = db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').get(requestedId) as any;
      const normalizedRow = normalizePlayer(createdRow);
      void syncProfilesTable(sb, normalizedRow);
      await ensurePresenceCaches(sb);
      touchPlayerLastSeen(sb, normalizedRow.id);

      const webPlayerContext = { ...normalizedRow, _authMode: 'web' as const };
      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, webPlayerContext, normalizedRow.id),
        resolveOwnerAndFollowStatus(sb, webPlayerContext),
        sb
          .from('players')
          .select('id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
          .eq('is_banned', false)
          .order('is_owner', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(50),
      ]);

      const sessionToken = signSessionToken(normalizedRow.id, false, 'web');
      setSessionCookie(req, res, sessionToken);
      broadcastToAll('player:updated', {
        player: compactPlayerForClient({
          ...normalizedRow,
          collectible_usernames: getOwnedCollectibleUsernames(normalizedRow.id, normalizedRow.username),
        }),
      });

      return res.status(201).json({
        restored: true,
        player: compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: 'web',
              follows_owner: ownerState.followsOwner,
              joined_channel: true,
            },
            normalizedRow
          ),
          { includePrivate: true }
        ),
        sessionToken,
        players: (playersRes.data || [])
          .filter((p) => isValidRealTelegramPlayerRow(p))
          .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), normalizedRow))),
        ownerPlayer: ownerState.ownerPlayer
          ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, normalizedRow))
          : null,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memulihkan akun web' });
    }
  });

  // Auth / Me (loads verified active session; ONLY falls back to Owner in AI Studio preview without x-no-owner-fallback)
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    try {
      const player = await ensureOwnerAndResolvePlayer(sb, req);
      const authMode: 'web' | 'telegram' =
        player._authMode === 'web' || (player.auth_source === 'web' && !player.telegram_id)
          ? 'web'
          : 'telegram';
      await ensurePresenceCaches(sb);
      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, player, player.id),
        resolveOwnerAndFollowStatus(sb, player),
        sb
          .from('players')
          .select('id, telegram_id, auth_source, name, username, avatar_url, is_owner, role, border_id, coins, balance, created_at')
          .eq('is_banned', false)
          .order('is_owner', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(50),
      ]);
      const sessionToken = signSessionToken(player.id, enriched.has_telegram_username, authMode);
      return res.json({
        player: compactPlayerForClient(
          attachPresenceToPlayer(
            {
              ...enriched,
              auth_mode: authMode,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError,
            },
            player
          ),
          { includePrivate: true }
        ),
        sessionToken,
        players: (playersRes.data || [])
          .filter((p) => isValidRealTelegramPlayerRow(p))
          .map((p) => compactPlayerForClient(attachPresenceToPlayer(normalizePlayer(p), player))),
        ownerPlayer: ownerState.ownerPlayer
          ? compactPlayerForClient(attachPresenceToPlayer(ownerState.ownerPlayer, player))
          : null,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({
        error: err?.code || err?.message || 'Gagal memuat akun',
        message: err?.message || 'Gagal memuat akun',
      });
    }
  });

  // Update presence privacy (show / hide online & last seen)
  app.post('/api/players/me/presence-privacy', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const showOnline = req.body?.show_online_status !== false;
      await persistPresencePrivacy(sb, me.id, showOnline);
      await broadcastPresenceUpdate(sb, me.id);
      return res.json({
        ok: true,
        show_online_status: showOnline,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal memperbarui privasi online' });
    }
  });

  // Update own profile: full_name (max 20 chars), avatar_url, bio, show_online_status, and username when Web user or Telegram account has no username
  app.patch('/api/players/me', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const updates: Record<string, any> = {};
      let nextUsernameToSyncAsset: string | null = null;

      if (typeof req.body?.show_online_status === 'boolean') {
        await persistPresencePrivacy(sb, me.id, req.body.show_online_status);
        await broadcastPresenceUpdate(sb, me.id);
      }

      const rawFullName =
        typeof req.body?.full_name === 'string'
          ? req.body.full_name
          : typeof req.body?.name === 'string'
            ? req.body.name
            : undefined;
      if (rawFullName !== undefined) {
        const trimmedName = rawFullName.trim().slice(0, 20);
        if (!trimmedName) {
          return res.status(400).json({ error: 'Nama tidak boleh kosong' });
        }
        updates.name = trimmedName;
      }

      if (typeof req.body?.username === 'string') {
        const viewerIsOwner = isUnlimitedOwner(me);
        const isWebAccount = me.auth_source === 'web' || !me.telegram_id;
        const cachedHasTg = telegramHasUsernameCache.get(String(me.id));
        const hasTgUsername = viewerIsOwner
          ? false
          : isWebAccount
            ? false
            : cachedHasTg !== undefined
              ? cachedHasTg
              : !/^tg_\d+/.test(String(me.username || ''));
        if (hasTgUsername) {
          return res.status(400).json({
            error: 'Username mengikuti akun Telegram kamu. Tambahkan atau ganti lewat daftar username koleksi di Edit Profil.',
          });
        }
        const cleanedUsername = sanitizeHandleInput(req.body.username);
        if (cleanedUsername.length < 3) {
          return res.status(400).json({
            error: 'Username minimal 3 karakter (huruf, angka, atau _)',
          });
        }
        if (!viewerIsOwner && RESERVED_USERNAMES.has(cleanedUsername)) {
          return res.status(400).json({
            error: 'Username tersebut direservasi sistem dan tidak dapat digunakan',
          });
        }
        if (!viewerIsOwner) {
          const db = getSqliteDb();
          const takenPlayer = db
            .prepare('SELECT id FROM players WHERE LOWER(username) = LOWER(?) AND id != ? AND is_owner = 0 LIMIT 1')
            .get(cleanedUsername, me.id) as { id?: string } | undefined;
          const takenAsset = db
            .prepare('SELECT id, owner_id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id != ? LIMIT 1')
            .get(cleanedUsername, me.id) as { id?: string; owner_id?: string } | undefined;
          if (takenPlayer || takenAsset) {
            return res.status(400).json({ error: 'Username sudah dipakai atau terdaftar di Store Username' });
          }
        }
        updates.username = cleanedUsername;
        nextUsernameToSyncAsset = cleanedUsername;
      }

      if (typeof req.body?.bio === 'string') {
        updates.bio = req.body.bio.trim().slice(0, 300);
      }

      if (req.body?.avatar_url !== undefined) {
        if (req.body.avatar_url === '' || req.body.avatar_url === null) {
          updates.avatar_url = null;
        } else if (
          typeof req.body.avatar_url === 'string' &&
          req.body.avatar_url.trim().startsWith('/api/media/avatar/')
        ) {
          // Preserve existing server-stored avatar when client echoes back the compact media reference
        } else {
          const cleanAvatar = sanitizeUrl(req.body.avatar_url);
          if (!cleanAvatar) {
            return res.status(400).json({ error: 'URL foto profil tidak valid' });
          }
          updates.avatar_url = cleanAvatar;
        }
      }

      if (Object.keys(updates).length === 0) {
        await ensurePresenceCaches(sb);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, me, me.id),
          resolveOwnerAndFollowStatus(sb, me),
        ]);
        return res.json({
          player: compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...enriched,
                auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
                follows_owner: ownerState.followsOwner,
                joined_channel: ownerState.joinedChannel,
                channel_check_reason: ownerState.channelCheckReason,
                channel_check_error: ownerState.channelCheckError,
              },
              me
            ),
            { includePrivate: true }
          ),
        });
      }

      const { data: updated, error } = await sb
        .from('players')
        .update(updates)
        .eq('id', me.id)
        .select('*')
        .single();
      if (error) throw error;

      if (nextUsernameToSyncAsset) {
        const db = getSqliteDb();
        const nowIso = new Date().toISOString();
        db.prepare('UPDATE username_assets SET is_primary_active = 0 WHERE owner_id = ?').run(me.id);
        const existingAsset = db
          .prepare('SELECT id FROM username_assets WHERE LOWER(username) = LOWER(?) AND owner_id = ? LIMIT 1')
          .get(nextUsernameToSyncAsset, me.id) as { id?: string } | undefined;
        if (existingAsset?.id) {
          db.prepare('UPDATE username_assets SET is_primary_active = 1, is_listed = 0, listed_at = NULL WHERE id = ?').run(
            existingAsset.id
          );
        } else {
          const nextOrder = getNextUsernameSortOrder(db, me.id);
          db.prepare(
            `INSERT INTO username_assets (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at)
             VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?, ?)`
          ).run(crypto.randomUUID(), nextUsernameToSyncAsset, me.id, me.id, nextOrder, nowIso);
        }
        checkpointSqliteDb('TRUNCATE');
      }

      invalidatePlayerAuthCache(me.id);
      invalidateFeedCache();
      invalidateStoriesCache();
      if (isUnlimitedOwner(updated)) {
        ownerRowCache = { ts: Date.now(), row: updated };
      }

      void syncProfilesTable(sb, updated);
      await ensurePresenceCaches(sb);

      const updatedCtx = { ...updated, _authMode: me._authMode };
      const [enriched, ownerState] = await Promise.all([
        enrichPlayerStats(sb, updatedCtx, me.id),
        resolveOwnerAndFollowStatus(sb, updatedCtx),
      ]);
      const fullUpdatedPlayer = compactPlayerForClient(
        attachPresenceToPlayer(
          {
            ...enriched,
            auth_mode: me._authMode === 'web' ? 'web' : 'telegram',
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
            channel_check_reason: ownerState.channelCheckReason,
            channel_check_error: ownerState.channelCheckError,
          },
          updated
        ),
        { includePrivate: true }
      );
      broadcastToAll('player:updated', { player: compactPlayerForClient(fullUpdatedPlayer) });
      return res.json({ player: fullUpdatedPlayer });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal update profil' });
    }
  });

  // Update / Add Profile Song (globally synced to all visitors)
  app.put('/api/players/me/song', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }
      const cleanSong = sanitizeProfileSongPayload(req.body);
      if (!cleanSong) {
        return res.status(400).json({ error: 'Pilih lagu yang valid terlebih dahulu' });
      }
      await sb
        .from('notifications')
        .delete()
        .eq('type', 'player_song')
        .eq('from_player_id', me.id);

      const { error: insErr } = await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: me.id,
        type: 'player_song',
        title: 'profile_song',
        message: JSON.stringify(cleanSong),
        post_id: null,
        is_read: true,
      });
      if (insErr) throw insErr;

      playerSongCache.set(me.id, { ts: Date.now(), song: cleanSong });
      invalidatePlayerAuthCache(me.id);
      const [enriched, ownerState] = await Promise.all([
        enrichPlayerStats(sb, me, me.id),
        resolveOwnerAndFollowStatus(sb, me),
      ]);
      const fullUpdatedPlayer = compactPlayerForClient(
        attachPresenceToPlayer(
          {
            ...enriched,
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
            channel_check_reason: ownerState.channelCheckReason,
            channel_check_error: ownerState.channelCheckError,
            profile_song: cleanSong,
          },
          me
        ),
        { includePrivate: true }
      );
      broadcastToAll('player:updated', { player: compactPlayerForClient(fullUpdatedPlayer) });
      return res.json({ ok: true, profile_song: cleanSong, player: fullUpdatedPlayer });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menyimpan lagu profil' });
    }
  });

  app.delete('/api/players/me/song', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      await sb
        .from('notifications')
        .delete()
        .eq('type', 'player_song')
        .eq('from_player_id', me.id);
      playerSongCache.set(me.id, { ts: Date.now(), song: null });
      invalidatePlayerAuthCache(me.id);
      const [enriched, ownerState] = await Promise.all([
        enrichPlayerStats(sb, me, me.id),
        resolveOwnerAndFollowStatus(sb, me),
      ]);
      const fullUpdatedPlayer = compactPlayerForClient(
        attachPresenceToPlayer(
          {
            ...enriched,
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
            channel_check_reason: ownerState.channelCheckReason,
            channel_check_error: ownerState.channelCheckError,
            profile_song: null,
          },
          me
        ),
        { includePrivate: true }
      );
      broadcastToAll('player:updated', { player: compactPlayerForClient(fullUpdatedPlayer) });
      return res.json({ ok: true, profile_song: null, player: fullUpdatedPlayer });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menghapus lagu profil' });
    }
  });

  // Full-length music engine (SoundCloud full HLS/progressive + Audius full tracks)
  let cachedScClientId = '';
  let cachedScClientIdAt = 0;
  const scBufferCache = new Map<
    string,
    { buffer: Buffer; contentType: string; ts: number }
  >();
  const scInflightMap = new Map<string, Promise<{ buffer: Buffer; contentType: string }>>();

  async function getSoundCloudClientId(forceRefresh = false): Promise<string | null> {
    if (!forceRefresh && cachedScClientId && Date.now() - cachedScClientIdAt < 6 * 3600_000) {
      return cachedScClientId;
    }
    try {
      const homeRes = await fetch('https://soundcloud.com', {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(5000),
      });
      if (!homeRes.ok) return cachedScClientId || null;
      const html = await homeRes.text();
      const scriptUrls = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"']+\.js/g)].map(
        (m) => m[0]
      );
      for (const su of scriptUrls.slice(-5).reverse()) {
        try {
          const jsRes = await fetch(su, { signal: AbortSignal.timeout(4500) });
          if (!jsRes.ok) continue;
          const js = await jsRes.text();
          const m = js.match(/client_id:"([a-zA-Z0-9]{20,40})"/);
          if (m?.[1]) {
            cachedScClientId = m[1];
            cachedScClientIdAt = Date.now();
            return cachedScClientId;
          }
        } catch {
          // try next bundle
        }
      }
    } catch {
      // ignore network error
    }
    return cachedScClientId || null;
  }

  async function remuxFaststartAudio(
    inputBuf: Buffer,
    mode: 'm4a' | 'mp3'
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const tmpIn = path.join(os.tmpdir(), `nz_sc_in_${uid}`);
    const tmpOut = path.join(os.tmpdir(), `nz_sc_out_${uid}.${mode}`);
    try {
      fs.writeFileSync(tmpIn, inputBuf);
      const args =
        mode === 'm4a'
          ? ['-y', '-i', tmpIn, '-c', 'copy', '-movflags', '+faststart', tmpOut]
          : ['-y', '-i', tmpIn, '-c:a', 'copy', tmpOut];
      await new Promise<void>((resolve, reject) => {
        const proc = spawn('ffmpeg', args, { stdio: 'ignore' });
        const timer = setTimeout(() => {
          try {
            proc.kill('SIGKILL');
          } catch {
            // ignore
          }
          reject(new Error('ffmpeg timeout'));
        }, 15000);
        proc.on('error', (e) => {
          clearTimeout(timer);
          reject(e);
        });
        proc.on('exit', (code) => {
          clearTimeout(timer);
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exited ${code}`));
        });
      });
      const outBuf = fs.readFileSync(tmpOut);
      if (outBuf.length > 0) {
        return {
          buffer: outBuf,
          contentType: mode === 'm4a' ? 'audio/mp4' : 'audio/mpeg',
        };
      }
    } catch {
      // fallback to raw assembled buffer below
    } finally {
      try {
        if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
      } catch {
        // ignore
      }
      try {
        if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
      } catch {
        // ignore
      }
    }
    return {
      buffer: inputBuf,
      contentType: mode === 'm4a' ? 'audio/mp4' : 'audio/mpeg',
    };
  }

  async function resolveSoundCloudAudioBuffer(
    scId: string
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const cached = scBufferCache.get(scId);
    if (cached && Date.now() - cached.ts < 30 * 60_000) {
      return { buffer: cached.buffer, contentType: cached.contentType };
    }
    const inflight = scInflightMap.get(scId);
    if (inflight) return inflight;

    const job = (async () => {
      let clientId = await getSoundCloudClientId(false);
      if (!clientId) throw new Error('SoundCloud client unavailable');

      let trackRes = await fetch(
        `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(scId)}?client_id=${encodeURIComponent(clientId)}`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://soundcloud.com/' },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (trackRes.status === 401 || trackRes.status === 403) {
        clientId = await getSoundCloudClientId(true);
        if (!clientId) throw new Error('SoundCloud client refresh failed');
        trackRes = await fetch(
          `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(scId)}?client_id=${encodeURIComponent(clientId)}`,
          {
            headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://soundcloud.com/' },
            signal: AbortSignal.timeout(7000),
          }
        );
      }
      if (!trackRes.ok) throw new Error(`SoundCloud track status ${trackRes.status}`);
      const trackData: any = await trackRes.json();
      const transcodings: any[] = Array.isArray(trackData?.media?.transcodings)
        ? trackData.media.transcodings
        : [];
      const progMp3 = transcodings.find(
        (t) =>
          t?.snipped !== true &&
          t?.format?.protocol === 'progressive' &&
          String(t?.format?.mime_type || '').includes('mpeg')
      );
      const hlsMp4 = transcodings.find(
        (t) =>
          t?.snipped !== true &&
          t?.format?.protocol === 'hls' &&
          String(t?.format?.mime_type || '').includes('mp4')
      );
      const hlsMp3 = transcodings.find(
        (t) =>
          t?.snipped !== true &&
          t?.format?.protocol === 'hls' &&
          String(t?.format?.mime_type || '').includes('mpeg') &&
          t?.preset !== 'abr_sq'
      );
      const picked = progMp3 || hlsMp4 || hlsMp3 || transcodings[0];
      if (!picked?.url) throw new Error('No playable transcoding found');

      const streamMetaRes = await fetch(
        `${picked.url}?client_id=${encodeURIComponent(clientId)}`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://soundcloud.com/' },
          signal: AbortSignal.timeout(7000),
        }
      );
      if (!streamMetaRes.ok) throw new Error(`Transcoding resolve ${streamMetaRes.status}`);
      const streamMeta: any = await streamMetaRes.json();
      if (!streamMeta?.url) throw new Error('Missing stream URL');

      let result: { buffer: Buffer; contentType: string };
      if (picked.format?.protocol === 'progressive') {
        const audioRes = await fetch(streamMeta.url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(25000),
        });
        if (!audioRes.ok) throw new Error(`Progressive audio ${audioRes.status}`);
        const buf = Buffer.from(await audioRes.arrayBuffer());
        result = {
          buffer: buf,
          contentType: audioRes.headers.get('content-type') || 'audio/mpeg',
        };
      } else {
        const m3u8Res = await fetch(streamMeta.url, { signal: AbortSignal.timeout(8000) });
        if (!m3u8Res.ok) throw new Error(`Playlist status ${m3u8Res.status}`);
        const m3u8Text = await m3u8Res.text();
        const segUrls: string[] = [];
        const mapMatch = m3u8Text.match(/#EXT-X-MAP:URI="([^"]+)"/);
        if (mapMatch?.[1]) segUrls.push(mapMatch[1]);
        for (const line of m3u8Text.split('\n')) {
          const trimmed = line.trim();
          if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
            segUrls.push(trimmed);
          }
        }
        if (segUrls.length === 0) throw new Error('Empty audio playlist');

        const segBuffers: Buffer[] = new Array(segUrls.length);
        const batchSize = 8;
        for (let i = 0; i < segUrls.length; i += batchSize) {
          const slice = segUrls.slice(i, i + batchSize);
          const fetched = await Promise.all(
            slice.map(async (u) => {
              const r = await fetch(u, { signal: AbortSignal.timeout(12000) });
              if (!r.ok) throw new Error(`Segment fetch ${r.status}`);
              return Buffer.from(await r.arrayBuffer());
            })
          );
          for (let j = 0; j < fetched.length; j++) {
            segBuffers[i + j] = fetched[j];
          }
        }
        const combined = Buffer.concat(segBuffers);
        const isMp4 = Boolean(mapMatch?.[1]) || String(picked?.format?.mime_type || '').includes('mp4');
        result = await remuxFaststartAudio(combined, isMp4 ? 'm4a' : 'mp3');
      }

      if (scBufferCache.size >= 16) {
        const oldestKey = scBufferCache.keys().next().value;
        if (oldestKey) scBufferCache.delete(oldestKey);
      }
      scBufferCache.set(scId, { ...result, ts: Date.now() });
      return result;
    })();

    scInflightMap.set(scId, job);
    try {
      return await job;
    } finally {
      scInflightMap.delete(scId);
    }
  }

  function sendBufferedAudioWithRange(
    req: Request,
    res: Response,
    buffer: Buffer,
    contentType: string
  ) {
    const total = buffer.length;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    if (rangeHeader) {
      const m = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
          const chunk = buffer.subarray(start, end + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(chunk.length));
          return res.end(chunk);
        }
        res.status(416);
        res.setHeader('Content-Range', `bytes */${total}`);
        return res.end();
      }
    }
    res.status(200);
    res.setHeader('Content-Length', String(total));
    return res.end(buffer);
  }

  const CURATED_HITS_QUERIES = [
    'Tulus Hati-Hati di Jalan',
    'Bernadya Satu Bulan',
    'Hindia Evaluasi',
    'Mahalini Sial',
    'Lyodra Pesan Terakhir',
    'Juicy Luicy Lantas',
    'Sal Priadi Gala Bunga Matahari',
    'NIKI High School in Jakarta',
    'Sheila On 7 Dan',
    'Dewa 19 Kangen',
    'Feby Putri Runtuh',
    'Yura Yunita Tutur Batin',
    'Bruno Mars Die With A Smile',
    'Ariana Grande we cant be friends',
    'SZA Kill Bill',
    'The Weeknd Blinding Lights',
    'Coldplay Yellow',
    'Taylor Swift Cruel Summer',
    'Billie Eilish BIRDS OF A FEATHER',
    'Sabrina Carpenter Espresso',
  ];

  let curatedCatalogCache: { ts: number; tracks: any[] } | null = null;
  let curatedCatalogInflight: Promise<any[]> | null = null;

  function normalizeSongDedupeKey(artist: string, title: string): string {
    const norm = (s: string) =>
      String(s || '')
        .toLowerCase()
        .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    return `${norm(artist)}::${norm(title)}`;
  }

  function buildOriginalTrackUrl(id: string, artist: string, title: string, durationMs: number): string {
    const q = `${artist} - ${title}`.slice(0, 140);
    return `/api/music/stream/${encodeURIComponent(id)}?q=${encodeURIComponent(q)}&dur=${Math.max(0, Math.round(durationMs))}`;
  }

  async function searchItunesOfficialTracks(term: string, limit = 16): Promise<any[]> {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=ID&entity=song&limit=${limit}`;
    const r = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'NongkrongZone/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return [];
    const data: any = await r.json().catch(() => ({}));
    const rows = Array.isArray(data?.results) ? data.results : [];
    const out: any[] = [];
    for (const item of rows) {
      if (!item?.trackId || !item?.trackName || !item?.artistName) continue;
      const durMs = Math.round(Number(item.trackTimeMillis || 180_000));
      if (durMs < 35_000 || durMs > 900_000) continue;
      const id = `orig_it_${String(item.trackId).replace(/[^0-9]/g, '')}`;
      const title = String(item.trackName).slice(0, 120);
      const artist = String(item.artistName).slice(0, 100);
      const rawArt =
        typeof item.artworkUrl100 === 'string'
          ? item.artworkUrl100.replace(/100x100bb\./, '600x600bb.').replace('100x100', '600x600')
          : typeof item.artworkUrl60 === 'string'
            ? item.artworkUrl60.replace('60x60', '600x600')
            : null;
      out.push({
        id,
        song_title: title,
        song_artist: artist,
        song_url: buildOriginalTrackUrl(id, artist, title, durMs),
        song_cover_url: rawArt,
        duration_ms: durMs,
        is_full: true,
        _popularityScore: Number(item.trackCount || 0) + (item.isStreamable ? 10 : 0),
      });
    }
    return out;
  }

  async function searchDeezerOfficialTracks(term: string, limit = 14): Promise<any[]> {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=${limit}`;
    const r = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'NongkrongZone/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return [];
    const data: any = await r.json().catch(() => ({}));
    const rows = Array.isArray(data?.data) ? data.data : [];
    const out: any[] = [];
    for (const item of rows) {
      if (!item?.id || !item?.title || !item?.artist?.name) continue;
      const durSec = Number(item.duration || 180);
      const durMs = Math.round(durSec * 1000);
      if (durMs < 35_000 || durMs > 900_000) continue;
      const id = `orig_dz_${String(item.id).replace(/[^0-9]/g, '')}`;
      const title = String(item.title).slice(0, 120);
      const artist = String(item.artist.name).slice(0, 100);
      const cover =
        typeof item?.album?.cover_big === 'string'
          ? item.album.cover_big
          : typeof item?.album?.cover_medium === 'string'
            ? item.album.cover_medium
            : null;
      out.push({
        id,
        song_title: title,
        song_artist: artist,
        song_url: buildOriginalTrackUrl(id, artist, title, durMs),
        song_cover_url: cover,
        duration_ms: durMs,
        is_full: true,
      });
    }
    return out;
  }

  async function getCuratedSpotifyCatalog(): Promise<any[]> {
    if (curatedCatalogCache && Date.now() - curatedCatalogCache.ts < 60 * 60_000) {
      return curatedCatalogCache.tracks;
    }
    if (curatedCatalogInflight) return curatedCatalogInflight;

    curatedCatalogInflight = (async () => {
      try {
        const settled = await Promise.allSettled(
          CURATED_HITS_QUERIES.map((q) => searchItunesOfficialTracks(q, 2))
        );
        const picked: any[] = [];
        const seen = new Set<string>();
        for (const res of settled) {
          if (res.status !== 'fulfilled' || !Array.isArray(res.value) || res.value.length === 0) {
            continue;
          }
          const top = res.value[0];
          const key = normalizeSongDedupeKey(top.song_artist, top.song_title);
          if (!seen.has(key)) {
            seen.add(key);
            const { _popularityScore: _omitScore, ...clean } = top;
            picked.push(clean);
          }
        }
        if (picked.length > 0) {
          curatedCatalogCache = { ts: Date.now(), tracks: picked };
        }
        return picked;
      } finally {
        curatedCatalogInflight = null;
      }
    })();

    return curatedCatalogInflight;
  }

  function scoreOriginalMatch(
    candTitle: string,
    candUploader: string,
    candDurMs: number,
    queryStr: string,
    targetDurMs: number
  ): number {
    const qLower = queryStr.toLowerCase();
    const tLower = `${candTitle} ${candUploader}`.toLowerCase();
    const tokens = qLower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    let score = 0;
    for (const tok of tokens) {
      if (candTitle.toLowerCase().includes(tok)) score += 16;
      else if (candUploader.toLowerCase().includes(tok)) score += 12;
    }
    if (targetDurMs > 30_000 && candDurMs > 30_000) {
      const diffSec = Math.abs(candDurMs - targetDurMs) / 1000;
      if (diffSec <= 8) score += 45;
      else if (diffSec <= 20) score += 28;
      else if (diffSec <= 40) score += 12;
      else if (diffSec > 90) score -= 25;
    }
    const noiseWords = [
      'cover',
      'karaoke',
      'instrumental',
      'minus one',
      'sped up',
      'speed up',
      'slowed',
      'reverb',
      'nightcore',
      '8d',
      'koplo',
      'remix',
      'dj ',
      'lirik',
      'lyrics',
      'teaser',
      'snippet',
      'piano',
      'acoustic',
      'live',
      'violin',
      'guitar',
      'drum',
    ];
    for (const bad of noiseWords) {
      if (tLower.includes(bad) && !qLower.includes(bad)) {
        score -= 85;
      }
    }
    return score;
  }

  async function resolveSoundCloudCandidatesForQuery(searchTerm: string): Promise<any[]> {
    let clientId = await getSoundCloudClientId(false);
    if (!clientId) return [];
    let url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(searchTerm)}&limit=18&client_id=${encodeURIComponent(clientId)}`;
    let r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://soundcloud.com/' },
      signal: AbortSignal.timeout(5500),
    });
    if (r.status === 401 || r.status === 403) {
      clientId = await getSoundCloudClientId(true);
      if (!clientId) return [];
      url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(searchTerm)}&limit=18&client_id=${encodeURIComponent(clientId)}`;
      r = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://soundcloud.com/' },
        signal: AbortSignal.timeout(5500),
      });
    }
    if (!r.ok) return [];
    const data: any = await r.json().catch(() => ({}));
    const results = Array.isArray(data?.collection) ? data.collection : [];
    return results.filter((item: any) => {
      const durMs = Number(item?.duration || 0);
      const fullDurMs = Number(item?.full_duration || durMs);
      const hasPlayable =
        Array.isArray(item?.media?.transcodings) &&
        item.media.transcodings.some((t: any) => t?.snipped !== true && t?.url);
      const isSnipped =
        item?.policy === 'SNIP' || (fullDurMs > 0 && durMs < fullDurMs * 0.8);
      return (
        Boolean(item?.id) &&
        item?.streamable !== false &&
        !isSnipped &&
        hasPlayable &&
        durMs >= 45_000 &&
        durMs <= 900_000
      );
    });
  }

  async function resolveAudiusCandidatesForQuery(searchTerm: string): Promise<any[]> {
    const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(searchTerm)}&app_name=nongkrongzone`;
    const r = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'NongkrongZone/1.0' },
      signal: AbortSignal.timeout(5500),
    });
    if (!r.ok) return [];
    const data: any = await r.json().catch(() => ({}));
    const results = Array.isArray(data?.data) ? data.data : [];
    return results.filter((item: any) => {
      const dur = Number(item?.duration || 0);
      return Boolean(item?.id) && item?.is_streamable === true && dur >= 45 && dur <= 900;
    });
  }

  async function fetchExternalAudioBuffer(audioUrl: string): Promise<{ buffer: Buffer; contentType: string }> {
    const r = await fetch(audioUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(`Upstream audio ${r.status}`);
    const buffer = Buffer.from(await r.arrayBuffer());
    return {
      buffer,
      contentType: r.headers.get('content-type') || 'audio/mp4',
    };
  }

  // Proxy full-length original studio tracks (`orig_*`), SoundCloud (`sc_<id>`) & Audius audio streams with HTTP Range support
  app.get('/api/music/stream/:trackId', async (req: Request, res: Response) => {
    const trackId = String(req.params.trackId || '').trim();
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(trackId)) {
      return res.status(400).json({ error: 'Invalid track ID' });
    }
    if (trackId.startsWith('sc_')) {
      const scId = trackId.slice(3);
      if (!/^\d{3,20}$/.test(scId)) {
        return res.status(400).json({ error: 'Invalid SoundCloud ID' });
      }
      try {
        const { buffer, contentType } = await resolveSoundCloudAudioBuffer(scId);
        return sendBufferedAudioWithRange(req, res, buffer, contentType);
      } catch {
        if (!res.headersSent) return res.status(502).end();
        return res.end();
      }
    }

    if (trackId.startsWith('orig_')) {
      try {
        const cachedOrig = scBufferCache.get(trackId);
        if (cachedOrig && Date.now() - cachedOrig.ts < 30 * 60_000) {
          return sendBufferedAudioWithRange(req, res, cachedOrig.buffer, cachedOrig.contentType);
        }

        let queryText = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        let targetDurMs = Number(req.query.dur || 0);
        let fallbackPreviewUrl: string | null = null;

        if ((!queryText || trackId.startsWith('orig_it_')) && trackId.startsWith('orig_it_')) {
          const itId = trackId.slice('orig_it_'.length);
          if (/^\d{3,20}$/.test(itId)) {
            const lk = await fetch(`https://itunes.apple.com/lookup?id=${itId}`, {
              signal: AbortSignal.timeout(4000),
            }).catch(() => null);
            if (lk && lk.ok) {
              const lkJson: any = await lk.json().catch(() => ({}));
              const row = lkJson?.results?.[0];
              if (row) {
                if (!queryText && row.artistName && row.trackName) {
                  queryText = `${row.artistName} - ${row.trackName}`;
                }
                if (!targetDurMs && row.trackTimeMillis) {
                  targetDurMs = Number(row.trackTimeMillis || 0);
                }
                if (typeof row.previewUrl === 'string') {
                  fallbackPreviewUrl = row.previewUrl;
                }
              }
            }
          }
        } else if (!queryText && trackId.startsWith('orig_dz_')) {
          const dzId = trackId.slice('orig_dz_'.length);
          if (/^\d{3,20}$/.test(dzId)) {
            const lk = await fetch(`https://api.deezer.com/track/${dzId}`, {
              signal: AbortSignal.timeout(4000),
            }).catch(() => null);
            if (lk && lk.ok) {
              const row: any = await lk.json().catch(() => ({}));
              if (row?.artist?.name && row?.title) {
                queryText = `${row.artist.name} - ${row.title}`;
              }
              if (!targetDurMs && row?.duration) {
                targetDurMs = Number(row.duration) * 1000;
              }
              if (typeof row?.preview === 'string') {
                fallbackPreviewUrl = row.preview;
              }
            }
          }
        }

        if (queryText) {
          const [scRes, audRes] = await Promise.allSettled([
            resolveSoundCloudCandidatesForQuery(queryText),
            resolveAudiusCandidatesForQuery(queryText),
          ]);
          const scList = scRes.status === 'fulfilled' ? scRes.value : [];
          const audList = audRes.status === 'fulfilled' ? audRes.value : [];

          const rankedSc = scList
            .map((item) => ({
              kind: 'sc' as const,
              id: String(item.id),
              score: scoreOriginalMatch(
                String(item.title || ''),
                String(item?.user?.username || ''),
                Number(item.duration || 0),
                queryText,
                targetDurMs
              ),
            }))
            .filter((x) => x.score >= -10)
            .sort((a, b) => b.score - a.score);

          const rankedAud = audList
            .map((item) => ({
              kind: 'audius' as const,
              id: String(item.id),
              score: scoreOriginalMatch(
                String(item.title || ''),
                String(item?.user?.name || item?.user?.handle || ''),
                Number(item.duration || 0) * 1000,
                queryText,
                targetDurMs
              ),
            }))
            .filter((x) => x.score >= -10)
            .sort((a, b) => b.score - a.score);

          const candidates = [...rankedSc.slice(0, 2), ...rankedAud.slice(0, 1)].sort(
            (a, b) => b.score - a.score
          );

          for (const cand of candidates) {
            if (cand.kind === 'sc') {
              try {
                const audioRes = await resolveSoundCloudAudioBuffer(cand.id);
                if (scBufferCache.size >= 24) {
                  const oldest = scBufferCache.keys().next().value;
                  if (oldest) scBufferCache.delete(oldest);
                }
                scBufferCache.set(trackId, { ...audioRes, ts: Date.now() });
                return sendBufferedAudioWithRange(req, res, audioRes.buffer, audioRes.contentType);
              } catch {
                // try next candidate
              }
            } else if (cand.kind === 'audius') {
              const audStreamUrl = `https://api.audius.co/v1/tracks/${encodeURIComponent(cand.id)}/stream?app_name=nongkrongzone`;
              const headers: Record<string, string> = {
                Accept: 'audio/*,*/*',
                'User-Agent': 'NongkrongZone/1.0',
              };
              if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
                headers.Range = req.headers.range.trim();
              }
              const upstream = await fetch(audStreamUrl, {
                headers,
                signal: AbortSignal.timeout(15000),
              }).catch(() => null);
              if (upstream && (upstream.ok || upstream.status === 206) && upstream.body) {
                const ct = upstream.headers.get('content-type') || 'audio/mpeg';
                const cl = upstream.headers.get('content-length');
                const cr = upstream.headers.get('content-range');
                res.status(upstream.status === 206 ? 206 : 200);
                res.setHeader('Content-Type', ct);
                res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
                res.setHeader('Cache-Control', 'public, max-age=3600');
                if (cl) res.setHeader('Content-Length', cl);
                if (cr) res.setHeader('Content-Range', cr);
                const nodeStream = Readable.fromWeb(upstream.body as any);
                req.on('close', () => nodeStream.destroy());
                nodeStream.on('error', () => {
                  if (!res.headersSent) res.status(502);
                  res.end();
                });
                return nodeStream.pipe(res);
              }
            }
          }
        }

        if (fallbackPreviewUrl) {
          const pv = await fetchExternalAudioBuffer(fallbackPreviewUrl);
          scBufferCache.set(trackId, { ...pv, ts: Date.now() });
          return sendBufferedAudioWithRange(req, res, pv.buffer, pv.contentType);
        }
        return res.status(404).end();
      } catch {
        if (!res.headersSent) return res.status(502).end();
        return res.end();
      }
    }

    try {
      const headers: Record<string, string> = {
        Accept: 'audio/*,*/*',
        'User-Agent': 'NongkrongZone/1.0',
      };
      if (typeof req.headers.range === 'string' && req.headers.range.trim()) {
        headers.Range = req.headers.range.trim();
      }
      const upstream = await fetch(
        `https://api.audius.co/v1/tracks/${encodeURIComponent(trackId)}/stream?app_name=nongkrongzone`,
        {
          headers,
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!upstream.ok && upstream.status !== 206) {
        return res.status(upstream.status || 502).end();
      }
      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const contentLength = upstream.headers.get('content-length');
      const contentRange = upstream.headers.get('content-range');
      const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', acceptRanges);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      if (contentRange) res.setHeader('Content-Range', contentRange);

      if (!upstream.body) {
        return res.end();
      }
      const nodeStream = Readable.fromWeb(upstream.body as any);
      req.on('close', () => {
        nodeStream.destroy();
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      return nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) return res.status(502).end();
      return res.end();
    }
  });

  // Spotify-style Original Artist Catalog & Full-Length Track Search
  app.get('/api/music/search', async (req: Request, res: Response) => {
    try {
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!rawQ) {
        const curated = await getCuratedSpotifyCatalog();
        return res.json({ tracks: curated });
      }

      const [itSettled, dzSettled] = await Promise.allSettled([
        searchItunesOfficialTracks(rawQ, 18),
        searchDeezerOfficialTracks(rawQ, 14),
      ]);

      const itTracks = itSettled.status === 'fulfilled' ? itSettled.value : [];
      const dzTracks = dzSettled.status === 'fulfilled' ? dzSettled.value : [];

      const seenKeys = new Set<string>();
      const officialTracks: any[] = [];
      for (const t of [...itTracks, ...dzTracks]) {
        const key = normalizeSongDedupeKey(t.song_artist, t.song_title);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const { _popularityScore: _omitScore, ...clean } = t;
        officialTracks.push(clean);
      }

      if (officialTracks.length > 0) {
        return res.json({ tracks: officialTracks.slice(0, 28) });
      }

      // Fallback directly to SoundCloud & Audius full tracks if both official metadata catalogs returned empty
      const [scSettled, audiusSettled] = await Promise.allSettled([
        resolveSoundCloudCandidatesForQuery(rawQ),
        resolveAudiusCandidatesForQuery(rawQ),
      ]);
      const scItems = scSettled.status === 'fulfilled' ? scSettled.value : [];
      const audiusItems = audiusSettled.status === 'fulfilled' ? audiusSettled.value : [];

      const scTracks = scItems.slice(0, 14).map((item: any) => {
        const rawArt = typeof item?.artwork_url === 'string'
          ? item.artwork_url.replace('-large.', '-t500x500.')
          : typeof item?.user?.avatar_url === 'string'
            ? item.user.avatar_url.replace('-large.', '-t300x300.')
            : null;
        return {
          id: `sc_${String(item.id)}`,
          song_title: String(item.title || 'Unknown Track').slice(0, 120),
          song_artist: String(item?.user?.username || 'Artist').slice(0, 100),
          song_url: `/api/music/stream/sc_${encodeURIComponent(String(item.id))}`,
          song_cover_url: rawArt,
          duration_ms: Math.round(Number(item.duration || 180000)),
          is_full: true,
        };
      });

      const audiusTracks = audiusItems.slice(0, 10).map((item: any) => ({
        id: `audius_${String(item.id)}`,
        song_title: String(item.title || 'Unknown Track').slice(0, 120),
        song_artist: String(item?.user?.name || item?.user?.handle || 'Artist').slice(0, 100),
        song_url: `/api/music/stream/${encodeURIComponent(String(item.id))}`,
        song_cover_url:
          typeof item?.artwork?.['480x480'] === 'string'
            ? item.artwork['480x480']
            : typeof item?.artwork?.['150x150'] === 'string'
              ? item.artwork['150x150']
              : null,
        duration_ms: Math.round(Number(item.duration || 180) * 1000),
        is_full: true,
      }));

      return res.json({ tracks: [...scTracks, ...audiusTracks] });
    } catch (err: any) {
      return res.status(200).json({ tracks: [], error: err?.message || 'Gagal mencari lagu' });
    }
  });

  // Owner Catalog Management: Active & Archived Borders/Gifts + Archive / Restore / Permanent Delete
  app.get('/api/owner/catalog', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat mengelola katalog' });
      }
      const [rawBordersRes, catalogStates] = await Promise.all([
        getRawBorders(sb),
        fetchCatalogStateMap(sb),
      ]);
      const bannedNames = new Set(['RAJIN CHECK-IN', 'MISI SELESAI']);
      const allBorders = (rawBordersRes.data || []).filter((b: any) => {
        const upperName = String(b.name || '').trim().toUpperCase();
        if (bannedNames.has(upperName) || upperName.includes('NOBAR')) return false;
        return true;
      });

      const activeBorders: any[] = [];
      const archivedBorders: any[] = [];
      for (const b of allBorders) {
        const st = catalogStates.get(`border:${String(b.id).trim()}`);
        if (st === 'deleted') continue;
        if (st === 'archived') {
          archivedBorders.push({ ...b, catalog_status: 'archived' });
        } else {
          activeBorders.push({ ...b, catalog_status: 'active' });
        }
      }

      const activeGifts: any[] = [];
      const archivedGifts: any[] = [];
      for (const g of SERVER_GIFT_CATALOG) {
        const st = catalogStates.get(`gift:${g.id}`);
        if (st === 'deleted') continue;
        if (st === 'archived') {
          archivedGifts.push({ ...g, catalog_status: 'archived' });
        } else {
          activeGifts.push({ ...g, catalog_status: 'active' });
        }
      }

      return res.json({
        activeBorders,
        archivedBorders,
        activeGifts,
        archivedGifts,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memuat katalog Owner' });
    }
  });

  app.post('/api/owner/catalog/:kind/:id/archive', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat mengarsipkan item' });
      }
      const kind = req.params.kind === 'gift' ? 'gift' : req.params.kind === 'border' ? 'border' : null;
      const itemId = String(req.params.id || '').trim();
      if (!kind || !itemId) return res.status(400).json({ error: 'Parameter katalog tidak valid' });

      await setCatalogItemState(sb, me.id, kind, itemId, 'archived');
      broadcastToAll('catalog:updated', { kind, id: itemId, action: 'archived' });
      return res.json({ ok: true, kind, id: itemId, state: 'archived' });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengarsipkan item' });
    }
  });

  app.post('/api/owner/catalog/:kind/:id/restore', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat memunculkan kembali item' });
      }
      const kind = req.params.kind === 'gift' ? 'gift' : req.params.kind === 'border' ? 'border' : null;
      const itemId = String(req.params.id || '').trim();
      if (!kind || !itemId) return res.status(400).json({ error: 'Parameter katalog tidak valid' });

      const states = await fetchCatalogStateMap(sb);
      if (states.get(`${kind}:${itemId}`) === 'deleted') {
        return res.status(400).json({ error: 'Item ini sudah dihapus permanen dan tidak ada di arsip' });
      }

      await clearCatalogItemState(sb, kind, itemId);
      broadcastToAll('catalog:updated', { kind, id: itemId, action: 'restored' });
      return res.json({ ok: true, kind, id: itemId, state: 'active' });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memunculkan item dari arsip' });
    }
  });

  app.delete('/api/owner/catalog/:kind/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner yang dapat menghapus permanen item' });
      }
      const kind = req.params.kind === 'gift' ? 'gift' : req.params.kind === 'border' ? 'border' : null;
      const itemId = String(req.params.id || '').trim();
      if (!kind || !itemId) return res.status(400).json({ error: 'Parameter katalog tidak valid' });

      await setCatalogItemState(sb, me.id, kind, itemId, 'deleted');
      if (kind === 'border') {
        await Promise.allSettled([
          sb.from('players').update({ border_id: null }).eq('border_id', itemId),
          sb.from('player_borders').delete().eq('border_id', itemId),
          sb.from('notifications').delete().eq('type', 'border_owned').eq('title', itemId),
          sb.from('borders').delete().eq('id', itemId),
        ]);
        invalidatePlayerAuthCache();
        invalidateFeedCache();
        invalidateStoriesCache();
      } else {
        await Promise.allSettled([
          sb.from('notifications').delete().eq('type', 'gift_received').eq('title', itemId),
          sb.from('notifications').delete().eq('type', 'gift_bag').eq('title', itemId),
        ]);
      }

      broadcastToAll('catalog:updated', { kind, id: itemId, action: 'deleted' });
      return res.json({ ok: true, kind, id: itemId, state: 'deleted' });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus item secara permanen' });
    }
  });

  // Stickers (Global Owner Stickers + User Custom Stickers + Saved Stickers)
  app.get('/api/stickers', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await resolveViewerOrGuest(sb, req);
      const [globalStickers, myStickers, savedStickers] = await Promise.all([
        fetchGlobalStickers(sb),
        me?.id ? fetchUserStickers(sb, me.id) : Promise.resolve([] as StickerRecord[]),
        me?.id ? fetchSavedStickers(sb, me.id) : Promise.resolve([] as StickerRecord[]),
      ]);
      const globalCategories = Array.from(
        new Set(globalStickers.map((s) => s.category || 'Stiker Bawaan').filter(Boolean))
      );
      return res.json({ globalStickers, myStickers, savedStickers, globalCategories });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memuat daftar stiker' });
    }
  });

  app.post('/api/stickers', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isValidRealTelegramPlayerRow(me)) {
        return res.status(401).json({
          code: 'TELEGRAM_AUTH_REQUIRED',
          error: 'Buka aplikasi langsung lewat Bot Telegram untuk membuat stiker.',
        });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const imageUrl = sanitizeUrl(req.body?.image_url);
      if (!imageUrl) {
        return res.status(400).json({ error: 'Gambar stiker tidak valid' });
      }
      const name =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 48)
          : 'Stiker Saya';
      const emoji =
        typeof req.body?.emoji === 'string' && req.body.emoji.trim()
          ? req.body.emoji.trim().slice(0, 16)
          : '✨';

      const stickerId = `stk_${crypto.randomUUID()}`;
      const record: StickerRecord = {
        id: stickerId,
        name,
        image_url: imageUrl,
        emoji,
        category: 'Stiker Buatan Kamu',
        scope: 'personal',
        created_by: me.id,
        created_by_username: me.username,
        created_at: new Date().toISOString(),
      };

      const { error } = await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: me.id,
        type: 'sticker_user',
        title: stickerId,
        message: JSON.stringify(record),
        post_id: null,
        is_read: true,
      });
      if (error) throw error;

      // Auto-save newly created sticker to user's saved tab too
      const saveKey = `${me.id}:${compactHash(imageUrl)}`;
      await sb.from('notifications').delete().eq('type', 'sticker_saved').eq('title', saveKey);
      await sb
        .from('notifications')
        .insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'sticker_saved',
          title: saveKey,
          message: JSON.stringify(record),
          post_id: null,
          is_read: true,
        })
        .then(
          () => null,
          () => null
        );

      return res.status(201).json({ sticker: record });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal membuat stiker' });
    }
  });

  app.post('/api/stickers/save', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isValidRealTelegramPlayerRow(me)) {
        return res.status(401).json({
          code: 'TELEGRAM_AUTH_REQUIRED',
          error: 'Buka aplikasi langsung lewat Bot Telegram untuk menyimpan stiker.',
        });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const imageUrl = sanitizeUrl(req.body?.image_url);
      if (!imageUrl) {
        return res.status(400).json({ error: 'URL stiker tidak valid' });
      }
      const stickerId =
        typeof req.body?.sticker_id === 'string' && req.body.sticker_id.trim()
          ? req.body.sticker_id.trim().slice(0, 80)
          : `saved_${compactHash(imageUrl)}`;
      const name =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 48)
          : 'Stiker Tersimpan';
      const emoji =
        typeof req.body?.emoji === 'string' && req.body.emoji.trim()
          ? req.body.emoji.trim().slice(0, 16)
          : '✨';
      const scope = req.body?.scope === 'global' ? 'global' : 'personal';
      const category =
        typeof req.body?.category === 'string' && req.body.category.trim()
          ? req.body.category.trim().slice(0, 36)
          : scope === 'global'
            ? 'Stiker Bawaan'
            : 'Stiker Buatan Kamu';
      const createdByUsername =
        typeof req.body?.created_by_username === 'string' && req.body.created_by_username.trim()
          ? req.body.created_by_username.trim().slice(0, 48)
          : null;

      const saveKey = `${me.id}:${compactHash(imageUrl)}`;
      const record: StickerRecord = {
        id: stickerId,
        name,
        image_url: imageUrl,
        emoji,
        category,
        scope,
        created_by: me.id,
        created_by_username: createdByUsername,
        created_at: new Date().toISOString(),
      };

      await sb.from('notifications').delete().eq('type', 'sticker_saved').eq('title', saveKey);
      const { error } = await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: me.id,
        type: 'sticker_saved',
        title: saveKey,
        message: JSON.stringify(record),
        post_id: null,
        is_read: true,
      });
      if (error) throw error;

      return res.json({ ok: true, sticker: record });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menyimpan stiker' });
    }
  });

  app.delete('/api/stickers/save', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const rawUrl =
        typeof req.query.image_url === 'string'
          ? req.query.image_url
          : typeof req.body?.image_url === 'string'
            ? req.body.image_url
            : '';
      const imageUrl = sanitizeUrl(rawUrl);
      if (!imageUrl) {
        return res.status(400).json({ error: 'URL stiker tidak valid' });
      }
      const saveKey = `${me.id}:${compactHash(imageUrl)}`;
      await sb
        .from('notifications')
        .delete()
        .eq('type', 'sticker_saved')
        .eq('from_player_id', me.id)
        .eq('title', saveKey);
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus stiker tersimpan' });
    }
  });

  app.delete('/api/stickers/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const stickerId = String(req.params.id || '').trim();
      if (!stickerId) return res.status(400).json({ error: 'ID stiker tidak valid' });

      const { data: row } = await sb
        .from('notifications')
        .select('id, from_player_id, message')
        .eq('type', 'sticker_user')
        .eq('title', stickerId)
        .maybeSingle();

      if (!row) {
        return res.status(404).json({ error: 'Stiker tidak ditemukan' });
      }
      if (row.from_player_id !== me.id && !isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Tidak bisa menghapus stiker pengguna lain' });
      }

      const parsed = parseStickerRow(row, 'personal');
      await sb.from('notifications').delete().eq('id', row.id);
      if (parsed?.image_url) {
        const saveKey = `${me.id}:${compactHash(parsed.image_url)}`;
        await sb
          .from('notifications')
          .delete()
          .eq('type', 'sticker_saved')
          .eq('from_player_id', me.id)
          .eq('title', saveKey);
      }

      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus stiker' });
    }
  });

  app.post('/api/owner/stickers', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat menambah stiker bawaan' });
      }
      const imageUrl = sanitizeUrl(req.body?.image_url);
      if (!imageUrl) {
        return res.status(400).json({ error: 'Gambar stiker tidak valid' });
      }
      const name =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 48)
          : 'Stiker Mini App';
      const emoji =
        typeof req.body?.emoji === 'string' && req.body.emoji.trim()
          ? req.body.emoji.trim().slice(0, 16)
          : '✨';
      const category =
        typeof req.body?.category === 'string' && req.body.category.trim()
          ? req.body.category.trim().slice(0, 36)
          : 'Stiker Bawaan';

      const stickerId = `gstick_${crypto.randomUUID()}`;
      const record: StickerRecord = {
        id: stickerId,
        name,
        image_url: imageUrl,
        emoji,
        category,
        scope: 'global',
        created_by: me.id,
        created_by_username: me.username,
        created_at: new Date().toISOString(),
      };

      const { error } = await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: me.id,
        type: 'sticker_global',
        title: stickerId,
        message: JSON.stringify(record),
        post_id: null,
        is_read: true,
      });
      if (error) throw error;

      invalidateGlobalStickersCache();
      broadcastToAll('stickers:updated', { action: 'global_added', sticker: record });
      return res.status(201).json({ sticker: record });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menambah stiker bawaan' });
    }
  });

  app.patch('/api/owner/stickers/category', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat mengubah kategori stiker' });
      }
      const oldCat = typeof req.body?.old_category === 'string' ? req.body.old_category.trim() : '';
      const newCat = typeof req.body?.new_category === 'string' ? req.body.new_category.trim().slice(0, 36) : '';
      if (!oldCat || !newCat) {
        return res.status(400).json({ error: 'Nama kategori lama dan baru wajib diisi' });
      }
      if (oldCat === newCat) {
        return res.json({ ok: true, updated_count: 0 });
      }

      const { data: rows, error } = await sb
        .from('notifications')
        .select('id, title, message, from_player_id, created_at')
        .eq('type', 'sticker_global')
        .limit(400);
      if (error) throw error;

      let updatedCount = 0;
      for (const r of rows || []) {
        const parsed = parseStickerRow(r, 'global');
        if (!parsed) continue;
        if (parsed.category.toLowerCase() === oldCat.toLowerCase()) {
          const updatedRecord: StickerRecord = { ...parsed, category: newCat };
          await sb
            .from('notifications')
            .update({ message: JSON.stringify(updatedRecord) })
            .eq('id', r.id);
          updatedCount += 1;
        }
      }

      invalidateGlobalStickersCache();
      broadcastToAll('stickers:updated', {
        action: 'category_renamed',
        old_category: oldCat,
        new_category: newCat,
      });
      return res.json({ ok: true, updated_count: updatedCount });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal mengubah nama kategori stiker' });
    }
  });

  app.delete('/api/owner/stickers/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya Owner Faiz yang dapat menghapus stiker bawaan' });
      }
      const stickerId = String(req.params.id || '').trim();
      if (!stickerId) return res.status(400).json({ error: 'ID stiker tidak valid' });

      await sb.from('notifications').delete().eq('type', 'sticker_global').eq('title', stickerId);
      invalidateGlobalStickersCache();
      broadcastToAll('stickers:updated', { action: 'global_deleted', id: stickerId });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menghapus stiker bawaan' });
    }
  });

  // Search / list players (Owner always included + collectible username lookup)
  app.get('/api/players', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await cleanupLegacyDuplicateOwnerAccount(sb);
      const me = await resolveViewerOrGuest(sb, req);
      await ensurePresenceCaches(sb);
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const q = rawQ.replace(/^@+/, '');
      let query = sb
        .from('players')
        .select('*')
        .eq('is_banned', false)
        .order('is_owner', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(q ? 50 : 150);

      if (q) {
        const safeQ = q.replace(/[%_,()]/g, '');
        if (safeQ) {
          query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
        }
      }

      const [{ data: rows, error }, followsRes, followersOfMeRes, blocks] = await Promise.all([
        query,
        me?.id
          ? sb.from('follows').select('following_id').eq('follower_id', me.id)
          : Promise.resolve({ data: [] as any[] }),
        me?.id
          ? sb.from('follows').select('follower_id').eq('following_id', me.id)
          : Promise.resolve({ data: [] as any[] }),
        me?.id
          ? getBlockedSet(sb, me.id)
          : Promise.resolve({
              blockedByMe: new Set<string>(),
              blockedMe: new Set<string>(),
              anyBlocked: new Set<string>(),
            }),
      ]);

      if (error) throw error;
      const mergedRows = [...(rows || [])];
      if (q) {
        try {
          const sqliteDb = getSqliteDb();
          const matchedOwners = sqliteDb
            .prepare(
              `SELECT DISTINCT p.*
               FROM username_assets ua
               JOIN players p ON p.id = ua.owner_id
               WHERE LOWER(ua.username) LIKE LOWER(?) AND COALESCE(p.is_banned, 0) = 0
               LIMIT 25`
            )
            .all(`%${q.replace(/[%_]/g, '')}%`) as any[];
          const seenIds = new Set(mergedRows.map((r) => String(r.id)));
          for (const mo of matchedOwners) {
            if (mo?.id && !seenIds.has(String(mo.id))) {
              seenIds.add(String(mo.id));
              mergedRows.push(mo);
            }
          }
        } catch {
          // ignore fallback error
        }
      }

      const followingSet = new Set((followsRes.data || []).map((f) => f.following_id));
      const followersOfMeSet = new Set((followersOfMeRes.data || []).map((f) => f.follower_id));

      const players = mergedRows
        .filter((p) => isValidRealTelegramPlayerRow(p) && !blocks.blockedMe.has(p.id))
        .map((p) =>
          compactPlayerForClient(
            attachPresenceToPlayer(
              {
                ...normalizePlayer(p),
                is_following: followingSet.has(p.id),
                follows_me: followersOfMeSet.has(p.id),
                is_blocked_by_me: blocks.blockedByMe.has(p.id),
                has_blocked_me: false,
                collectible_usernames: getOwnedCollectibleUsernames(p.id, p.username),
              },
              me
            )
          )
        );
      return res.json({ players });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat pengguna' });
    }
  });

  // Blocked users list
  app.get('/api/players/me/blocked', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const { data: blockRows } = await sb
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', me.id);
      const ids = (blockRows || []).map((b) => b.blocked_id);
      if (ids.length === 0) return res.json({ players: [] });
      const { data: players } = await sb.from('players').select('*').in('id', ids);
      return res.json({ players: (players || []).map((p) => normalizePlayer(p)) });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat daftar blokir' });
    }
  });

  // Lightweight cached list of all registered & collectible usernames for @mention recognition
  let cachedUsernamesList: { ts: number; usernames: string[] } | null = null;
  app.get('/api/players/usernames', async (_req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const now = Date.now();
      if (cachedUsernamesList && now - cachedUsernamesList.ts < 8000) {
        return res.json({ usernames: cachedUsernamesList.usernames });
      }
      const { data: rows, error } = await sb
        .from('players')
        .select('id, telegram_id, name, username, is_owner, is_banned')
        .eq('is_banned', false)
        .order('created_at', { ascending: false })
        .limit(2000);
      if (error) throw error;
      const seen = new Set<string>();
      const usernames: string[] = [];
      for (const p of rows || []) {
        if (!isValidRealTelegramPlayerRow(p)) continue;
        const uname = String(p.username || '').trim();
        if (!uname || uname === '-') continue;
        const lower = uname.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          usernames.push(uname);
        }
      }
      try {
        const sqliteDb = getSqliteDb();
        const assetRows = sqliteDb
          .prepare(
            `SELECT ua.username
             FROM username_assets ua
             JOIN players p ON p.id = ua.owner_id
             WHERE COALESCE(p.is_banned, 0) = 0`
          )
          .all() as Array<{ username?: string }>;
        for (const a of assetRows) {
          const uname = String(a.username || '').trim();
          if (!uname || uname === '-') continue;
          const lower = uname.toLowerCase();
          if (!seen.has(lower)) {
            seen.add(lower);
            usernames.push(uname);
          }
        }
      } catch {
        // ignore fallback
      }
      cachedUsernamesList = { ts: now, usernames };
      return res.json({ usernames });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat daftar username' });
    }
  });

  // Get player profile by username, collectible handle, or id
  app.get('/api/players/:identifier', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await cleanupLegacyDuplicateOwnerAccount(sb);
      const me = await resolveViewerOrGuest(sb, req);
      await ensurePresenceCaches(sb);
      const rawIdentifier = String(req.params.identifier || '').trim();
      const identifier = isUuid(rawIdentifier) ? rawIdentifier : String(rawIdentifier).replace(/^@+/, '');
      let target: any = null;
      if (isUuid(identifier)) {
        const { data, error } = await sb.from('players').select('*').eq('id', identifier).maybeSingle();
        if (error) throw error;
        target = data && isValidRealTelegramPlayerRow(data) ? data : null;
      } else {
        const { data: candidates, error } = await sb
          .from('players')
          .select('*')
          .ilike('username', identifier)
          .limit(6);
        if (error) throw error;
        const validRows = (Array.isArray(candidates) ? candidates : []).filter((r) =>
          isValidRealTelegramPlayerRow(r)
        );
        target = validRows.find((r) => !isUnlimitedOwner(r)) || validRows[0] || null;

        // Resolve collectible secondary handle (Telegram Fragment style)
        if (!target && identifier) {
          try {
            const sqliteDb = getSqliteDb();
            const assetMatch = sqliteDb
              .prepare(
                `SELECT p.*
                 FROM username_assets ua
                 JOIN players p ON p.id = ua.owner_id
                 WHERE LOWER(ua.username) = LOWER(?) AND COALESCE(p.is_banned, 0) = 0
                 ORDER BY ua.is_primary_active DESC, ua.created_at ASC
                 LIMIT 1`
              )
              .get(identifier) as any;
            if (assetMatch && isValidRealTelegramPlayerRow(assetMatch)) {
              target = assetMatch;
            }
          } catch {
            // ignore fallback
          }
        }
      }
      if (!target) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }
      const enriched = await enrichPlayerStats(sb, target, me?.id || null);
      return res.json({
        player: compactPlayerForClient(attachPresenceToPlayer(enriched, me)),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat profil' });
    }
  });

  // Followers / Following lists
  app.get('/api/players/:id/followers', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.params.id;
      if (!isUuid(targetId)) return res.status(400).json({ error: 'ID tidak valid' });
      const blocks = await getBlockedSet(sb, me.id);
      if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
        return res.json({ players: [] });
      }
      const { data: rows } = await sb
        .from('follows')
        .select('follower_id')
        .eq('following_id', targetId);
      const ids = (rows || []).map((r) => r.follower_id).filter((id) => !blocks.blockedMe.has(id));
      if (ids.length === 0) return res.json({ players: [] });
      const [{ data: players }, { data: myFollows }, { data: followsMeRows }] = await Promise.all([
        sb.from('players').select('*').in('id', ids),
        sb.from('follows').select('following_id').eq('follower_id', me.id),
        sb.from('follows').select('follower_id').eq('following_id', me.id),
      ]);
      const followSet = new Set((myFollows || []).map((f) => f.following_id));
      const followsMeSet = new Set((followsMeRows || []).map((f) => f.follower_id));
      return res.json({
        players: (players || []).map((p) => ({
          ...normalizePlayer(p),
          is_following: followSet.has(p.id),
          follows_me: followsMeSet.has(p.id),
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat pengikut' });
    }
  });

  app.get('/api/players/:id/following', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.params.id;
      if (!isUuid(targetId)) return res.status(400).json({ error: 'ID tidak valid' });
      const blocks = await getBlockedSet(sb, me.id);
      if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
        return res.json({ players: [] });
      }
      const { data: rows } = await sb
        .from('follows')
        .select('following_id')
        .eq('follower_id', targetId);
      const ids = (rows || []).map((r) => r.following_id).filter((id) => !blocks.blockedMe.has(id));
      if (ids.length === 0) return res.json({ players: [] });
      const [{ data: players }, { data: myFollows }, { data: followsMeRows }] = await Promise.all([
        sb.from('players').select('*').in('id', ids),
        sb.from('follows').select('following_id').eq('follower_id', me.id),
        sb.from('follows').select('follower_id').eq('following_id', me.id),
      ]);
      const followSet = new Set((myFollows || []).map((f) => f.following_id));
      const followsMeSet = new Set((followsMeRows || []).map((f) => f.follower_id));
      return res.json({
        players: (players || []).map((p) => ({
          ...normalizePlayer(p),
          is_following: followSet.has(p.id),
          follows_me: followsMeSet.has(p.id),
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat mengikuti' });
    }
  });

  // Follow / Unfollow
  app.post('/api/follows', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.body?.target_player_id;
      if (!isUuid(targetId) || targetId === me.id) {
        return res.status(400).json({ error: 'Target tidak valid' });
      }
      const blocks = await getBlockedSet(sb, me.id);
      if (blocks.anyBlocked.has(targetId)) {
        return res.status(403).json({ error: 'Tidak bisa mengikuti pengguna yang diblokir' });
      }

      const { error } = await sb
        .from('follows')
        .upsert({ follower_id: me.id, following_id: targetId }, { onConflict: 'follower_id,following_id' });
      if (error) throw error;

      const { data: notif } = await sb
        .from('notifications')
        .insert({
          to_player_id: targetId,
          from_player_id: me.id,
          type: 'follow',
          title: `@${me.username} mulai mengikuti kamu`,
          is_read: false,
        })
        .select('*')
        .single();
      if (notif) {
        broadcastToPlayer(targetId, 'notification:new', { ...notif, from_player: me });
      }

      const isWebSession =
        me?._authMode === 'web' || (me?.auth_source === 'web' && !me?.telegram_id);
      const cacheKey = `${me.id}:${isWebSession ? 'web' : 'tg'}`;
      gateStatusCache.delete(`${me.id}:web`);
      gateStatusCache.delete(`${me.id}:tg`);
      const ownerState = await resolveOwnerAndFollowStatus(sb, me);
      if (ownerState.followsOwner && ownerState.joinedChannel) {
        gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
      }
      broadcastToAll('player:updated', { id: targetId });
      return res.json({
        ok: true,
        follows_owner: ownerState.followsOwner,
        joined_channel: ownerState.joinedChannel,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal follow', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.delete('/api/follows/:targetId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.params.targetId;
      if (!isUuid(targetId)) return res.status(400).json({ error: 'Target tidak valid' });
      const { error } = await sb
        .from('follows')
        .delete()
        .eq('follower_id', me.id)
        .eq('following_id', targetId);
      if (error) throw error;
      gateStatusCache.delete(`${me.id}:web`);
      gateStatusCache.delete(`${me.id}:tg`);
      const ownerState = await resolveOwnerAndFollowStatus(sb, me);
      broadcastToAll('player:updated', { id: targetId });
      return res.json({
        ok: true,
        follows_owner: ownerState.followsOwner,
        joined_channel: ownerState.joinedChannel,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal unfollow', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  const handleVerifyChannelJoin = async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const isWebSession =
        me?._authMode === 'web' || (me?.auth_source === 'web' && !me?.telegram_id);
      const cacheKey = `${me.id}:${isWebSession ? 'web' : 'tg'}`;
      gateStatusCache.delete(`${me.id}:web`);
      gateStatusCache.delete(`${me.id}:tg`);
      const ownerState = await resolveOwnerAndFollowStatus(sb, me, { forceChannelRefresh: true });
      if (ownerState.followsOwner && ownerState.joinedChannel) {
        gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
      }
      return res.json({
        ok: true,
        joined_channel: ownerState.joinedChannel,
        follows_owner: ownerState.followsOwner,
        status: ownerState.channelCheckStatus,
        reason: ownerState.channelCheckReason,
        error: ownerState.channelCheckError,
        channel_url: ownerState.channelUrl,
        channel_username: ownerState.channelUsername,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({
        error: err?.message || 'Gagal memverifikasi status join channel',
        ...(err?.code ? { code: err.code } : {}),
      });
    }
  };

  app.post('/api/channel/verify', handleVerifyChannelJoin);
  app.get('/api/channel/verify', handleVerifyChannelJoin);

  app.get('/api/gate/status', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const isWebSession =
        me?._authMode === 'web' || (me?.auth_source === 'web' && !me?.telegram_id);
      const cacheKey = `${me.id}:${isWebSession ? 'web' : 'tg'}`;
      const fresh = req.query.fresh === '1';
      if (fresh) {
        gateStatusCache.delete(`${me.id}:web`);
        gateStatusCache.delete(`${me.id}:tg`);
      }
      const ownerState = await resolveOwnerAndFollowStatus(sb, me, {
        forceChannelRefresh: fresh,
      });
      if (ownerState.followsOwner && ownerState.joinedChannel) {
        gateStatusCache.set(cacheKey, { ts: Date.now(), ok: true });
      } else {
        gateStatusCache.delete(cacheKey);
      }
      return res.json({
        ok: Boolean(ownerState.followsOwner && ownerState.joinedChannel),
        follows_owner: ownerState.followsOwner,
        joined_channel: ownerState.joinedChannel,
        ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(ownerState.ownerPlayer) : null,
        channel_check_error: ownerState.channelCheckError,
        channel_check_reason: ownerState.channelCheckReason,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({
        error: err?.message || 'Gagal mengecek status syarat masuk',
        ...(err?.code ? { code: err.code } : {}),
      });
    }
  });

  // Block / Unblock (automatically removes follows both directions)
  app.post('/api/blocks', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.body?.target_player_id;
      if (!isUuid(targetId) || targetId === me.id) {
        return res.status(400).json({ error: 'Target tidak valid' });
      }
      const { error } = await sb
        .from('blocks')
        .upsert({ blocker_id: me.id, blocked_id: targetId }, { onConflict: 'blocker_id,blocked_id' });
      if (error) throw error;

      // Auto-unfollow in both directions
      await Promise.all([
        sb.from('follows').delete().eq('follower_id', me.id).eq('following_id', targetId),
        sb.from('follows').delete().eq('follower_id', targetId).eq('following_id', me.id),
      ]);

      gateStatusCache.delete(me.id);
      gateStatusCache.delete(targetId);
      invalidateBlockedCache(me.id, targetId);
      const ownerState = await resolveOwnerAndFollowStatus(sb, me);
      broadcastToPlayer(targetId, 'player:updated', { id: me.id });
      broadcastToPlayer(me.id, 'player:updated', { id: targetId });
      return res.json({
        ok: true,
        follows_owner: ownerState.followsOwner,
        joined_channel: ownerState.joinedChannel,
      });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memblokir', ...(err?.code ? { code: err.code } : {}) });
    }
  });

  app.delete('/api/blocks/:targetId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetId = req.params.targetId;
      if (!isUuid(targetId)) return res.status(400).json({ error: 'Target tidak valid' });
      const { error } = await sb
        .from('blocks')
        .delete()
        .eq('blocker_id', me.id)
        .eq('blocked_id', targetId);
      if (error) throw error;
      invalidateBlockedCache(me.id, targetId);
      broadcastToPlayer(targetId, 'player:updated', { id: me.id });
      broadcastToPlayer(me.id, 'player:updated', { id: targetId });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal membuka blokir' });
    }
  });

  type PostViewRecordMap = Record<string, string>;

  async function getPostViewsMergedByPost(
    sb: SupabaseClient,
    postIds: string[],
    caps: typeof schemaCaps,
    postCreatedAtMap?: Map<string, string>
  ): Promise<Map<string, PostViewRecordMap>> {
    const result = new Map<string, PostViewRecordMap>();
    for (const id of postIds) {
      result.set(id, {});
    }
    if (postIds.length === 0) return result;

    // Fetch stored views PLUS historical likes/comments/reposts/notifications so previous viewers are always counted cumulatively
    const postViewsTablePromise = caps.hasPostViewsTable
      ? sb.from('post_views').select('post_id, player_id, created_at').in('post_id', postIds)
      : Promise.resolve({ data: [] as any[] });

    const notifViewsPromise = sb
      .from('notifications')
      .select('post_id, from_player_id, type, created_at')
      .in('post_id', postIds);

    const likesPromise = caps.likesPlayerId
      ? sb.from('post_likes').select('post_id, player_id').in('post_id', postIds)
      : Promise.resolve({ data: [] as any[] });

    const commentsPromise = caps.commentsPlayerId
      ? sb
          .from('post_comments')
          .select('post_id, player_id, created_at')
          .in('post_id', postIds)
      : Promise.resolve({ data: [] as any[] });

    const repostsPromise =
      caps.postsOriginalPostId && caps.postsPlayerId
        ? sb
            .from('posts')
            .select('original_post_id, player_id, created_at')
            .in('original_post_id', postIds)
        : Promise.resolve({ data: [] as any[] });

    const [postViewsRes, notifRes, likesRes, commentsRes, repostsRes] = await Promise.all([
      postViewsTablePromise,
      notifViewsPromise,
      likesPromise,
      commentsPromise,
      repostsPromise,
    ]);

    const addViewer = (postId: string | null | undefined, playerId: string | null | undefined, ts?: string | null) => {
      if (!postId || !playerId) return;
      const m = result.get(postId);
      if (!m) return;
      if (!m[playerId]) {
        m[playerId] = ts || postCreatedAtMap?.get(postId) || new Date().toISOString();
      }
    };

    for (const r of postViewsRes?.data || []) {
      addViewer(r.post_id, r.player_id, r.created_at);
    }
    for (const r of notifRes?.data || []) {
      if (
        r.type === 'post_pin' ||
        r.type === 'chat_pin' ||
        r.type === 'chat_hidden' ||
        r.type === 'chat_appearance' ||
        r.type === 'chat_streak' ||
        r.type === 'streak_restore_quota' ||
        r.type === 'border_drop_meta' ||
        r.type === 'gift_drop_meta' ||
        r.type === 'gift_bag' ||
        r.type === 'gift_pin' ||
        r.type === 'gift_order' ||
        r.type === 'post_meta' ||
        r.type === 'msg_react' ||
        r.type === 'presence_seen' ||
        r.type === 'presence_privacy' ||
        r.type === 'border_owned' ||
        r.type === 'nobar_room' ||
        r.type === 'nobar_msg' ||
        r.type === 'nobar_msg_react' ||
        r.type === 'sticker_global' ||
        r.type === 'sticker_user' ||
        r.type === 'sticker_saved' ||
        r.type === 'comment_meta'
      ) {
        continue;
      }
      addViewer(r.post_id, r.from_player_id, r.created_at);
    }
    for (const r of commentsRes?.data || []) {
      addViewer(r.post_id, r.player_id, r.created_at);
    }
    for (const r of repostsRes?.data || []) {
      addViewer(r.original_post_id, r.player_id, r.created_at);
    }
    // Merge historical likes after timestamped records so likers without view rows keep post created_at
    for (const r of likesRes?.data || []) {
      addViewer(r.post_id, r.player_id, r.created_at || postCreatedAtMap?.get(r.post_id) || '2026-11-28T00:00:00.000Z');
    }

    return result;
  }

  // Helper to hydrate posts with players, original_post, liked_by_me, views_count, viewed_by_me, and normalized media_urls / likes_count / comments_count
  async function hydratePostsWithViewerMeta(
    sb: SupabaseClient,
    rawPosts: any[],
    viewer: any,
    blockedSet: Set<string>
  ): Promise<{
    posts: any[];
    viewersByPost: Map<string, Set<string>>;
    likersByPost: Map<string, Set<string>>;
  }> {
    const caps = await detectSchemaCaps(sb);
    const visible = rawPosts.filter((p) => {
      if (p.is_deleted) return false;
      if (p.player_id && blockedSet.has(p.player_id)) return false;
      return true;
    });
    const viewersByPost = new Map<string, Set<string>>();
    const likersByPost = new Map<string, Set<string>>();
    if (visible.length === 0) return { posts: [], viewersByPost, likersByPost };

    const origIds = Array.from(
      new Set(visible.map((p) => p.original_post_id).filter((id): id is string => Boolean(id)))
    );
    const postIds = visible.map((p) => p.id);
    const postCreatedAtMap = new Map<string, string>(
      visible.map((p) => [p.id, p.created_at || new Date().toISOString()])
    );

    const origRowsPromise =
      origIds.length > 0 && caps.postsOriginalPostId
        ? sb.from('posts').select('*').in('id', origIds)
        : Promise.resolve({ data: [] as any[] });

    const postViewsTablePromise = caps.hasPostViewsTable
      ? sb.from('post_views').select('post_id, player_id').in('post_id', postIds)
      : Promise.resolve({ data: [] as any[] });

    const allPossiblePinIds = Array.from(new Set([...postIds, ...origIds]));
    const notifPromise = sb
      .from('notifications')
      .select('post_id, from_player_id, type, title, message, created_at')
      .in('post_id', allPossiblePinIds);

    const likesPromise = caps.likesPlayerId
      ? sb.from('post_likes').select('post_id, player_id').in('post_id', postIds)
      : viewer?.telegram_id && caps.likesTelegramId
        ? sb.from('post_likes').select('post_id, telegram_id').in('post_id', postIds)
        : Promise.resolve({ data: [] as any[] });

    const commentsPromise =
      caps.commentsPlayerId || !caps.postsCommentsCount
        ? sb.from('post_comments').select('post_id, player_id').in('post_id', postIds)
        : Promise.resolve({ data: [] as any[] });

    const repostsPromise =
      caps.postsOriginalPostId && caps.postsPlayerId
        ? sb.from('posts').select('original_post_id, player_id').in('original_post_id', postIds)
        : Promise.resolve({ data: [] as any[] });

    const directPlayerIds: string[] = [];
    const directTgIds: number[] = [];
    for (const p of visible) {
      if (p.player_id) directPlayerIds.push(p.player_id);
      if (p.telegram_id) directTgIds.push(Number(p.telegram_id));
    }

    const [
      origRes,
      directPlayersMap,
      postViewsRes,
      notifRes,
      likesRes,
      commentsRes,
      repostsRes,
    ] = await Promise.all([
      origRowsPromise,
      getPlayersMap(sb, directPlayerIds, directTgIds),
      postViewsTablePromise,
      notifPromise,
      likesPromise,
      commentsPromise,
      repostsPromise,
    ]);

    const origMap = new Map<string, any>();
    const origPlayerIds: string[] = [];
    const origTgIds: number[] = [];
    for (const o of origRes?.data || []) {
      if (!o.is_deleted && (!o.player_id || !blockedSet.has(o.player_id))) {
        origMap.set(o.id, o);
        if (o.player_id && !directPlayersMap.has(o.player_id)) origPlayerIds.push(o.player_id);
        if (o.telegram_id && !directPlayersMap.has(`tg:${o.telegram_id}`)) origTgIds.push(Number(o.telegram_id));
      }
    }

    const playersMap = directPlayersMap;
    if (origPlayerIds.length > 0 || origTgIds.length > 0) {
      const extraPlayers = await getPlayersMap(sb, origPlayerIds, origTgIds);
      for (const [k, v] of extraPlayers.entries()) {
        playersMap.set(k, v);
      }
    }

    for (const id of postIds) {
      viewersByPost.set(id, new Set<string>());
      likersByPost.set(id, new Set<string>());
    }
    const addViewer = (postId: string | null | undefined, playerId: string | null | undefined) => {
      if (!postId || !playerId) return;
      viewersByPost.get(postId)?.add(playerId);
    };

    for (const r of postViewsRes?.data || []) {
      addViewer(r.post_id, r.player_id);
    }

    const pinMap = new Map<string, { pinned_at: string; pinned_scope: 'feed' | 'profile' }>();
    const textPosMap = new Map<string, 'top' | 'bottom'>();
    const postSongMap = new Map<
      string,
      { song_title: string; song_artist: string; song_url: string; song_cover_url: string | null }
    >();
    const skippedViewTypes = new Set([
      'post_pin',
      'post_meta',
      'story_meta',
      'player_song',
      'catalog_item_state',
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
    for (const r of notifRes?.data || []) {
      if (!r.post_id) continue;
      if (r.type === 'post_pin') {
        const scope = r.title === 'feed' ? 'feed' : 'profile';
        const existingPin = pinMap.get(r.post_id);
        if (!existingPin || (scope === 'feed' && existingPin.pinned_scope !== 'feed')) {
          pinMap.set(r.post_id, {
            pinned_at: r.created_at || new Date().toISOString(),
            pinned_scope: scope,
          });
        }
        continue;
      }
      if (r.type === 'post_meta') {
        if (r.title === 'top' || r.title === 'bottom') {
          textPosMap.set(r.post_id, r.title);
        } else if (r.title === 'post_song' && typeof r.message === 'string') {
          try {
            const parsed = sanitizeProfileSongPayload(JSON.parse(r.message));
            if (parsed) postSongMap.set(r.post_id, parsed);
          } catch {
            // ignore malformed post_song json
          }
        }
        continue;
      }
      if (!skippedViewTypes.has(String(r.type || ''))) {
        addViewer(r.post_id, r.from_player_id);
      }
    }

    const commentCountsMap = new Map<string, number>();
    for (const r of commentsRes?.data || []) {
      if (!r.post_id) continue;
      commentCountsMap.set(r.post_id, (commentCountsMap.get(r.post_id) || 0) + 1);
      addViewer(r.post_id, r.player_id);
    }

    for (const r of repostsRes?.data || []) {
      addViewer(r.original_post_id, r.player_id);
    }

    const likedSet = new Set<string>();
    for (const r of likesRes?.data || []) {
      if (!r.post_id) continue;
      if (r.player_id) {
        addViewer(r.post_id, r.player_id);
        likersByPost.get(r.post_id)?.add(r.player_id);
        if (viewer?.id && r.player_id === viewer.id) {
          likedSet.add(r.post_id);
        }
      } else if (viewer?.telegram_id && r.telegram_id && Number(r.telegram_id) === Number(viewer.telegram_id)) {
        likedSet.add(r.post_id);
      }
    }

    const normalizePost = (p: any) => {
      const rawMediaUrls =
        Array.isArray(p.media_urls) && p.media_urls.length > 0
          ? p.media_urls
          : p.media_url
            ? [p.media_url]
            : [];
      const mediaUrls = rawMediaUrls
        .map((u: any, idx: number) => (p.id ? toCompactMediaRef(u, `/api/media/post/${p.id}/${idx}`) : u))
        .filter(Boolean);
      const author = resolveAuthorFromRow(p, playersMap);
      const viewSet = viewersByPost.get(p.id);
      const trackedViews = viewSet ? viewSet.size : 0;
      const colViews = Number(p.views_count ?? 0);
      const pinInfo = pinMap.get(p.id) || null;
      const textPos: 'top' | 'bottom' =
        textPosMap.get(p.id) || (p.text_position === 'top' ? 'top' : 'bottom');
      const postSong = postSongMap.get(p.id) || null;
      const { media_url: _omitMediaUrl, ...restPost } = p;
      return {
        ...restPost,
        player_id: p.player_id || author?.id || '',
        media_urls: mediaUrls,
        text_position: textPos,
        song_title: postSong?.song_title || p.song_title || null,
        song_artist: postSong?.song_artist || p.song_artist || null,
        song_url: postSong?.song_url || p.song_url || null,
        song_cover_url: postSong?.song_cover_url || p.song_cover_url || null,
        tagged_usernames: Array.isArray(p.tagged_usernames) ? p.tagged_usernames : [],
        likes_count: Number(p.likes_count ?? p.likes ?? 0),
        comments_count: Number(p.comments_count ?? commentCountsMap.get(p.id) ?? 0),
        views_count: Math.max(trackedViews, colViews),
        viewed_by_me: Boolean(viewer?.id && viewSet && viewSet.has(viewer.id)),
        is_pinned: Boolean(pinInfo),
        pinned_at: pinInfo?.pinned_at || null,
        pinned_scope: pinInfo?.pinned_scope || null,
        player: author ? compactPlayerForClient(author) : null,
      };
    };

    const hydrated = visible
      .map((p) => {
        const origRaw = p.original_post_id ? origMap.get(p.original_post_id) || null : null;
        const normalized = normalizePost(p);
        if (!normalized.player || !isUuid(normalized.player.id)) {
          return null;
        }
        let normalizedOrig = origRaw ? normalizePost(origRaw) : null;
        if (normalizedOrig && (!normalizedOrig.player || !isUuid(normalizedOrig.player.id))) {
          normalizedOrig = null;
        }
        return {
          ...normalized,
          liked_by_me: likedSet.has(p.id),
          original_post: normalizedOrig,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    void postCreatedAtMap;
    return { posts: hydrated, viewersByPost, likersByPost };
  }

  async function hydratePosts(sb: SupabaseClient, rawPosts: any[], viewer: any, blockedSet: Set<string>) {
    const res = await hydratePostsWithViewerMeta(sb, rawPosts, viewer, blockedSet);
    return res.posts;
  }

  // Feed & Posts
  app.get('/api/posts', async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const playerIdFilter = typeof req.query.playerId === 'string' ? req.query.playerId.trim() : null;
      const includeReposts = req.query.includeReposts === '1';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const isHomeFeedRequest = !playerIdFilter && !includeReposts && !q;

      if (isHomeFeedRequest && homeFeedRawCache && Date.now() - homeFeedRawCache.ts < 15_000) {
        const me = await resolveViewerOrGuest(sb, req);
        const blocks = me?.id
          ? await getBlockedSet(sb, me.id)
          : {
              blockedByMe: new Set<string>(),
              blockedMe: new Set<string>(),
              anyBlocked: new Set<string>(),
            };
        const { basePosts, viewersByPost, likersByPost } = homeFeedRawCache;
        const viewerId = me?.id || null;
        const posts = basePosts
          .filter((p) => {
            if (p.player_id && blocks.anyBlocked.has(p.player_id)) return false;
            return true;
          })
          .map((p) => ({
            ...p,
            liked_by_me: Boolean(viewerId && likersByPost.get(p.id)?.has(viewerId)),
            viewed_by_me: Boolean(viewerId && viewersByPost.get(p.id)?.has(viewerId)),
            original_post:
              p.original_post && p.original_post.player_id && blocks.anyBlocked.has(p.original_post.player_id)
                ? null
                : p.original_post,
          }));
        return res.json({ posts });
      }

      const [caps, me] = await Promise.all([detectSchemaCaps(sb), resolveViewerOrGuest(sb, req)]);
      const blocksPromise = me?.id
        ? getBlockedSet(sb, me.id)
        : Promise.resolve({
            blockedByMe: new Set<string>(),
            blockedMe: new Set<string>(),
            anyBlocked: new Set<string>(),
          });

      if (playerIdFilter) {
        const blocks = await blocksPromise;
        if (!isUuid(playerIdFilter) || blocks.anyBlocked.has(playerIdFilter)) {
          return res.json({ posts: [] });
        }
      }

      const feedLimit = playerIdFilter || q ? 60 : 25;
      let query = sb
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(feedLimit);

      if (caps.postsIsDeleted) {
        query = query.eq('is_deleted', false);
      }

      if (!playerIdFilter && !includeReposts && caps.postsOriginalPostId) {
        query = query.is('original_post_id', null);
      }

      if (playerIdFilter) {
        query = query.eq('player_id', playerIdFilter);
      }
      if (q) {
        const safeQ = q.replace(/[%_,()]/g, '');
        if (safeQ) {
          query = query.ilike('caption', `%${safeQ}%`);
        }
      }

      const [blocks, postsQueryRes] = await Promise.all([blocksPromise, query]);
      if (postsQueryRes.error) throw postsQueryRes.error;
      const rawPosts = postsQueryRes.data || [];

      if (isHomeFeedRequest) {
        const emptyBlocks = new Set<string>();
        const hydratedAll = await hydratePostsWithViewerMeta(sb, rawPosts, me, emptyBlocks);
        const sortedAll = [...hydratedAll.posts].sort((a: any, b: any) => {
          const ap = a.is_pinned && a.pinned_scope === 'feed' ? 1 : 0;
          const bp = b.is_pinned && b.pinned_scope === 'feed' ? 1 : 0;
          if (ap !== bp) return bp - ap;
          if (ap && bp) {
            return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
          }
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        homeFeedRawCache = {
          ts: Date.now(),
          basePosts: sortedAll,
          viewersByPost: hydratedAll.viewersByPost,
          likersByPost: hydratedAll.likersByPost,
        };
        const posts =
          blocks.anyBlocked.size === 0
            ? sortedAll
            : sortedAll
                .filter((p) => !p.player_id || !blocks.anyBlocked.has(p.player_id))
                .map((p) => ({
                  ...p,
                  original_post:
                    p.original_post && p.original_post.player_id && blocks.anyBlocked.has(p.original_post.player_id)
                      ? null
                      : p.original_post,
                }));
        return res.json({ posts });
      }

      let posts = await hydratePosts(sb, rawPosts, me, blocks.anyBlocked);
      if (playerIdFilter) {
        posts = posts.filter((p: any) => p.player_id === playerIdFilter);
        posts.sort((a: any, b: any) => {
          const ap = a.is_pinned ? 1 : 0;
          const bp = b.is_pinned ? 1 : 0;
          if (ap !== bp) return bp - ap;
          if (ap && bp) {
            return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
          }
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
      }
      return res.json({ posts });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat postingan' });
    }
  });

  app.get('/api/posts/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await resolveViewerOrGuest(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });
      const blocks = me?.id
        ? await getBlockedSet(sb, me.id)
        : {
            blockedByMe: new Set<string>(),
            blockedMe: new Set<string>(),
            anyBlocked: new Set<string>(),
          };
      let q = sb.from('posts').select('*').eq('id', postId);
      if (caps.postsIsDeleted) q = q.eq('is_deleted', false);
      const { data: raw, error } = await q.maybeSingle();
      if (error) throw error;
      if (!raw || (raw.player_id && blocks.anyBlocked.has(raw.player_id))) {
        return res.status(404).json({ error: 'Postingan tidak ditemukan' });
      }
      const hydrated = await hydratePosts(sb, [raw], me, blocks.anyBlocked);
      return res.json({ post: hydrated[0] || null });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat postingan' });
    }
  });

  app.post('/api/posts', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isValidRealTelegramPlayerRow(me)) {
        return res.status(401).json({
          code: 'TELEGRAM_AUTH_REQUIRED',
          error: 'Buka aplikasi langsung lewat Bot Telegram untuk memposting.',
        });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim() : '';
      const repostCaption =
        typeof req.body?.repost_caption === 'string' ? req.body.repost_caption.trim() : null;
      const originalPostId = isUuid(req.body?.original_post_id) ? req.body.original_post_id : null;

      const rawUrls = Array.isArray(req.body?.media_urls)
        ? req.body.media_urls
        : typeof req.body?.media_url === 'string' && req.body.media_url
          ? [req.body.media_url]
          : [];
      const mediaUrls = rawUrls
        .map((u: unknown) => sanitizeUrl(u))
        .filter((u: string | null): u is string => Boolean(u));

      let mediaType = typeof req.body?.media_type === 'string' ? req.body.media_type : 'text';
      if (mediaUrls.length > 1) {
        mediaType = 'carousel';
      } else if (mediaUrls.length === 1 && mediaType === 'text') {
        const lower = mediaUrls[0].toLowerCase();
        mediaType = /\.(mp4|webm|mov|m4v|3gp)(\?|$)/.test(lower) ? 'video' : 'image';
      } else if (mediaUrls.length === 0) {
        mediaType = 'text';
      }

      if (!caption && mediaUrls.length === 0 && !originalPostId) {
        return res.status(400).json({ error: 'Isi caption atau pilih media terlebih dahulu' });
      }

      const mentionsFromText = extractMentions(`${caption} ${repostCaption || ''}`);
      const extraTags = Array.isArray(req.body?.tagged_usernames)
        ? req.body.tagged_usernames
            .filter((u: unknown): u is string => typeof u === 'string')
            .map((u: string) => u.replace(/^@/, '').trim().toLowerCase())
        : [];
      const taggedUsernames = Array.from(new Set([...mentionsFromText, ...extraTags])).filter(Boolean);

      const textPosition: 'top' | 'bottom' =
        req.body?.text_position === 'top' ? 'top' : 'bottom';

      const insertPayload: Record<string, any> = {
        player_id: me.id,
        caption: caption || null,
        media_type: mediaType,
      };
      if (caps.postsTelegramId && me.telegram_id) insertPayload.telegram_id = me.telegram_id;
      if (caps.postsUsername) insertPayload.username = me.username;
      if (caps.postsFullName) insertPayload.full_name = me.full_name || me.name;
      if (caps.postsAvatarUrl) insertPayload.avatar_url = me.avatar_url || null;
      if (caps.postsMediaUrl) insertPayload.media_url = mediaUrls[0] || null;
      if (caps.postsMediaUrls) insertPayload.media_urls = mediaUrls;
      if (caps.postsTaggedUsernames) insertPayload.tagged_usernames = taggedUsernames;
      if (caps.postsOriginalPostId) {
        insertPayload.original_post_id = originalPostId;
        insertPayload.repost_caption = repostCaption;
      }
      if (caps.postsIsDeleted) insertPayload.is_deleted = false;
      if (caps.postsLikes) insertPayload.likes = 0;
      if (caps.postsLikesCount) insertPayload.likes_count = 0;
      if (caps.postsCommentsCount) insertPayload.comments_count = 0;

      const { data: inserted, error } = await sb
        .from('posts')
        .insert(insertPayload)
        .select('*')
        .single();

      if (error) throw error;

      const postSong = sanitizeProfileSongPayload(req.body);
      if (mediaUrls.length > 0 && caption) {
        await sb
          .from('notifications')
          .insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: 'post_meta',
            title: textPosition,
            message: 'post_text_pos',
            post_id: inserted.id,
            is_read: true,
          })
          .then(
            () => null,
            () => null
          );
      }
      if (postSong) {
        await sb
          .from('notifications')
          .insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: 'post_meta',
            title: 'post_song',
            message: JSON.stringify(postSong),
            post_id: inserted.id,
            is_read: true,
          })
          .then(
            () => null,
            () => null
          );
      }

      // Send tag notifications for @usernames
      if (taggedUsernames.length > 0) {
        const blocks = await getBlockedSet(sb, me.id);
        const { data: taggedPlayers } = await sb
          .from('players')
          .select('id, username')
          .in('username', taggedUsernames);
        for (const tp of taggedPlayers || []) {
          if (tp.id !== me.id && !blocks.anyBlocked.has(tp.id)) {
            const { data: notif } = await sb
              .from('notifications')
              .insert({
                to_player_id: tp.id,
                from_player_id: me.id,
                type: 'tag',
                title: `@${me.username} menandai kamu di postingan`,
                post_id: inserted.id,
                is_read: false,
              })
              .select('*')
              .single();
            if (notif) {
              broadcastToPlayer(tp.id, 'notification:new', { ...notif, from_player: me });
            }
          }
        }
      }

      const blocks = await getBlockedSet(sb, me.id);
      const [hydratedRaw] = await hydratePosts(sb, [inserted], me, blocks.anyBlocked);
      const hydrated = hydratedRaw
        ? {
            ...hydratedRaw,
            text_position: textPosition,
            ...(postSong || {}),
          }
        : hydratedRaw;
      invalidateFeedCache();
      broadcastToAll('post:created', hydrated);
      return res.status(201).json({ post: hydrated });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const msg = String(err?.message || 'Gagal membuat postingan');
      if (msg.toLowerCase().includes('row-level security')) {
        return res.status(500).json({
          error:
            'Supabase RLS memblokir INSERT ke tabel posts. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel posts di Supabase.',
        });
      }
      return res.status(status).json({ error: msg, ...(err?.code ? { code: err.code } : {}) });
    }
  });

  // Delete Post: ONLY post owner OR Owner Faiz (is_owner)
  app.delete('/api/posts/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });
      const { data: existing } = await sb
        .from('posts')
        .select('*')
        .eq('id', postId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Postingan tidak ditemukan' });

      const isPostOwner =
        (existing.player_id && existing.player_id === me.id) ||
        (existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id));
      if (!isPostOwner && !me.is_owner) {
        return res.status(403).json({ error: 'Kamu tidak bisa menghapus postingan orang lain' });
      }

      if (caps.postsIsDeleted) {
        const { error } = await sb.from('posts').update({ is_deleted: true }).eq('id', postId);
        if (error) throw error;
      } else {
        const { error } = await sb.from('posts').delete().eq('id', postId);
        if (error) throw error;
      }
      invalidateFeedCache();
      broadcastToAll('post:deleted', { id: postId });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menghapus postingan' });
    }
  });

  // Pin / Unpin Post (post author pins to their profile; Owner pins to Home feed + profile)
  app.post('/api/posts/:id/pin', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });

      let postQ = sb.from('posts').select('id, player_id, is_deleted').eq('id', postId);
      if (caps.postsIsDeleted) postQ = postQ.eq('is_deleted', false);
      const { data: post } = await postQ.maybeSingle();
      if (!post) return res.status(404).json({ error: 'Postingan tidak ditemukan' });

      if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
        return res.status(403).json({
          error: 'Kamu hanya bisa menyematkan postinganmu sendiri',
        });
      }

      const rawScope = req.body?.scope;
      const requestedScope: 'feed' | 'profile' | null =
        rawScope === 'feed' || rawScope === 'profile' ? rawScope : null;
      const forceUnpin = req.body?.unpin === true;
      const desiredScope: 'feed' | 'profile' =
        requestedScope === 'feed' && isUnlimitedOwner(me) ? 'feed' : 'profile';

      const { data: existingPins } = await sb
        .from('notifications')
        .select('id, title, created_at')
        .eq('type', 'post_pin')
        .eq('post_id', postId);

      const existing = existingPins && existingPins.length > 0 ? existingPins[0] : null;
      let isPinned = false;
      let pinnedAt: string | null = null;
      let pinnedScope: 'feed' | 'profile' | null = null;

      if (existing) {
        if (!forceUnpin && requestedScope && existing.title !== desiredScope) {
          await sb.from('notifications').update({ title: desiredScope }).eq('id', existing.id);
          isPinned = true;
          pinnedAt = existing.created_at || new Date().toISOString();
          pinnedScope = desiredScope;
        } else {
          await sb.from('notifications').delete().eq('type', 'post_pin').eq('post_id', postId);
          isPinned = false;
          pinnedAt = null;
          pinnedScope = null;
        }
      } else if (!forceUnpin) {
        const { data: insertedPin, error: pinErr } = await sb
          .from('notifications')
          .insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: 'post_pin',
            title: desiredScope,
            message: 'post_pin',
            post_id: postId,
            is_read: true,
          })
          .select('created_at')
          .single();
        if (pinErr) throw pinErr;
        isPinned = true;
        pinnedAt = insertedPin?.created_at || new Date().toISOString();
        pinnedScope = desiredScope;
      }

      invalidateFeedCache();
      broadcastToAll('post:updated', {
        id: postId,
        is_pinned: isPinned,
        pinned_at: pinnedAt,
        pinned_scope: pinnedScope,
      });
      return res.json({
        ok: true,
        is_pinned: isPinned,
        pinned_at: pinnedAt,
        pinned_scope: pinnedScope,
      });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal menyematkan postingan' });
    }
  });

  // Like / Unlike Post
  app.post('/api/posts/:id/like', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });

      let postQuery = sb.from('posts').select('*').eq('id', postId);
      if (caps.postsIsDeleted) postQuery = postQuery.eq('is_deleted', false);
      const { data: post } = await postQuery.maybeSingle();
      if (!post) return res.status(404).json({ error: 'Postingan tidak ditemukan' });

      let likeCheck = sb.from('post_likes').select('*').eq('post_id', postId);
      if (caps.likesPlayerId) {
        likeCheck = likeCheck.eq('player_id', me.id);
      } else if (caps.likesTelegramId && me.telegram_id) {
        likeCheck = likeCheck.eq('telegram_id', me.telegram_id);
      }
      const { data: existing } = await likeCheck.maybeSingle();

      let liked = false;
      if (existing) {
        if (caps.likesId && existing.id) {
          await sb.from('post_likes').delete().eq('id', existing.id);
        } else {
          let delQ = sb.from('post_likes').delete().eq('post_id', postId);
          if (caps.likesPlayerId) delQ = delQ.eq('player_id', me.id);
          else if (caps.likesTelegramId && me.telegram_id) delQ = delQ.eq('telegram_id', me.telegram_id);
          await delQ;
        }
        liked = false;
      } else {
        const likeInsert: Record<string, any> = { post_id: postId };
        if (caps.likesPlayerId) likeInsert.player_id = me.id;
        if (caps.likesTelegramId && me.telegram_id) likeInsert.telegram_id = me.telegram_id;
        await sb.from('post_likes').insert(likeInsert);
        liked = true;
        if (post.player_id && post.player_id !== me.id) {
          const { data: notif } = await sb
            .from('notifications')
            .insert({
              to_player_id: post.player_id,
              from_player_id: me.id,
              type: 'like',
              title: `@${me.username} menyukai postinganmu`,
              post_id: postId,
              is_read: false,
            })
            .select('*')
            .single();
          if (notif) {
            broadcastToPlayer(post.player_id, 'notification:new', { ...notif, from_player: me });
          }
        }
      }

      const { count } = await sb
        .from('post_likes')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', postId);
      const baseCount = Number(post.likes_count ?? post.likes ?? 0);
      const likesCount = count ?? Math.max(0, baseCount + (liked ? 1 : -1));
      const postLikeUpdate: Record<string, any> = {};
      if (caps.postsLikesCount) postLikeUpdate.likes_count = likesCount;
      if (caps.postsLikes) postLikeUpdate.likes = likesCount;
      if (Object.keys(postLikeUpdate).length > 0) {
        await sb.from('posts').update(postLikeUpdate).eq('id', postId);
      }

      invalidateFeedCache();
      broadcastToAll('post:updated', { id: postId, likes_count: likesCount });
      return res.json({ liked, likes_count: likesCount });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal like postingan' });
    }
  });

  async function recordPostViewsForViewer(
    sb: SupabaseClient,
    rawPostIds: string[],
    viewerId: string
  ): Promise<Record<string, number>> {
    const caps = await detectSchemaCaps(sb);
    const validIds = Array.from(new Set(rawPostIds.filter((id) => isUuid(id)))).slice(0, 50);
    if (validIds.length === 0) return {};

    let postQ = sb.from('posts').select('id, player_id, created_at').in('id', validIds);
    if (caps.postsIsDeleted) postQ = postQ.eq('is_deleted', false);
    const { data: existingPosts } = await postQ;
    const activePosts = existingPosts || [];
    const activeIds = activePosts.map((p: any) => p.id);
    if (activeIds.length === 0) return {};

    const postCreatedAtMap = new Map<string, string>(
      activePosts.map((p: any) => [p.id, p.created_at || new Date().toISOString()])
    );
    const resultCounts: Record<string, number> = {};

    if (caps.hasPostViewsTable) {
      const { data: alreadyRows } = await sb
        .from('post_views')
        .select('post_id')
        .eq('player_id', viewerId)
        .in('post_id', activeIds);
      const alreadySet = new Set((alreadyRows || []).map((r: any) => r.post_id));
      const toInsert = activeIds
        .filter((id) => !alreadySet.has(id))
        .map((id) => ({ post_id: id, player_id: viewerId }));

      if (toInsert.length > 0) {
        await sb
          .from('post_views')
          .upsert(toInsert, { onConflict: 'post_id,player_id' });
      }

      const merged = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
      for (const postId of activeIds) {
        const nextCount = Object.keys(merged.get(postId) || {}).length;
        resultCounts[postId] = nextCount;
        if (toInsert.some((ins) => ins.post_id === postId)) {
          if (caps.postsViewsCount) {
            await sb.from('posts').update({ views_count: nextCount }).eq('id', postId);
          }
          broadcastToAll('post:updated', { id: postId, views_count: nextCount });
        }
      }
      return resultCounts;
    }

    // Store persistent per-viewer rows in Supabase Postgres `notifications` (`type = 'post_view'`)
    const { data: existingViewRows } = await sb
      .from('notifications')
      .select('post_id')
      .eq('type', 'post_view')
      .eq('from_player_id', viewerId)
      .in('post_id', activeIds);
    const alreadyViewedSet = new Set((existingViewRows || []).map((r: any) => r.post_id));
    const missingIds = activeIds.filter((id) => !alreadyViewedSet.has(id));

    if (missingIds.length > 0) {
      const rowsToInsert = missingIds.map((postId) => ({
        user_id: null,
        to_player_id: null,
        from_player_id: viewerId,
        type: 'post_view',
        title: 'post_view',
        message: 'post_view',
        post_id: postId,
        is_read: true,
      }));
      const { error: batchErr } = await sb.from('notifications').insert(rowsToInsert);
      if (batchErr) {
        console.warn('[post-views insert]', batchErr.message);
      }
    }

    // Recompute cumulative counts (all `post_view` rows + historical likes/comments/reposts)
    const merged = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
    for (const postId of activeIds) {
      const nextCount = Object.keys(merged.get(postId) || {}).length;
      resultCounts[postId] = nextCount;
      if (missingIds.includes(postId)) {
        if (caps.postsViewsCount) {
          await sb.from('posts').update({ views_count: nextCount }).eq('id', postId);
        }
        broadcastToAll('post:updated', { id: postId, views_count: nextCount });
      }
    }
    return resultCounts;
  }

  // Record batch post views (cumulative, keeps all previous viewers)
  app.post('/api/posts/views/batch', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const rawIds = Array.isArray(req.body?.post_ids) ? req.body.post_ids.map(String) : [];
      const views = await recordPostViewsForViewer(sb, rawIds, me.id);
      invalidateFeedCache();
      return res.json({ views });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal mencatat view postingan' });
    }
  });

  // Record single post view
  app.post('/api/posts/:id/view', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });
      const views = await recordPostViewsForViewer(sb, [postId], me.id);
      invalidateFeedCache();
      return res.json({ ok: true, views_count: views[postId] ?? 0 });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal mencatat view postingan' });
    }
  });

  // Get list of all viewers for a post (post author or Owner only, cumulative with prior interactions)
  app.get('/api/posts/:id/views', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });

      let postQ = sb.from('posts').select('id, player_id, created_at, is_deleted').eq('id', postId);
      if (caps.postsIsDeleted) postQ = postQ.eq('is_deleted', false);
      const { data: post } = await postQ.maybeSingle();
      if (!post) return res.status(404).json({ error: 'Postingan tidak ditemukan' });

      if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
        return res.status(403).json({
          error: 'Hanya pemilik postingan yang dapat melihat daftar penonton',
        });
      }

      const postCreatedAtMap = new Map<string, string>([
        [postId, post.created_at || new Date().toISOString()],
      ]);
      const mergedByPost = await getPostViewsMergedByPost(sb, [postId], caps, postCreatedAtMap);
      const mergedMap = mergedByPost.get(postId) || {};
      const rawViewers = Object.entries(mergedMap)
        .map(([playerId, createdAt]) => ({
          id: `${postId}:${playerId}`,
          post_id: postId,
          player_id: playerId,
          created_at: createdAt,
        }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const pMap = await getPlayersMap(
        sb,
        rawViewers.map((v) => v.player_id)
      );
      const viewers = rawViewers
        .map((v) => ({
          ...v,
          player: pMap.get(v.player_id) || null,
        }))
        .filter((v) => !isLegacyDuplicateOwnerRow(v.player));

      return res.json({ viewers, views_count: viewers.length });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal memuat penonton postingan' });
    }
  });

  // Comments
  app.get('/api/posts/:id/comments', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await resolveViewerOrGuest(sb, req);
      const postId = req.params.id;
      if (!isUuid(postId)) return res.status(400).json({ error: 'ID tidak valid' });

      const { data: rows, error } = await sb
        .from('post_comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      if (error) throw error;

      const commentRows = rows || [];
      const playerIds = commentRows.map((c) => c.player_id).filter(Boolean);
      const tgIds = commentRows.map((c) => Number(c.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);
      const commentIds = commentRows.map((c) => c.id);

      const [playersMap, myLikesRes, commentMetaRes] = await Promise.all([
        getPlayersMap(sb, playerIds, tgIds),
        me?.id && commentIds.length > 0 && caps.commentsLikesCount
          ? sb
              .from('comment_likes')
              .select('comment_id')
              .eq('player_id', me.id)
              .in('comment_id', commentIds)
              .then((r) => r, () => ({ data: [] as any[] }))
          : Promise.resolve({ data: [] as any[] }),
        commentIds.length > 0
          ? sb
              .from('notifications')
              .select('title, message')
              .eq('type', 'comment_meta')
              .eq('post_id', postId)
              .then((r) => r, () => ({ data: [] as any[] }))
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const commentMetaMap = new Map<
        string,
        {
          sticker_url: string | null;
          sticker_id: string | null;
          sticker_name: string | null;
          sticker_creator: string | null;
          caption: string | null;
        }
      >();
      for (const mr of commentMetaRes.data || []) {
        const cid = typeof mr.title === 'string' ? mr.title.trim() : '';
        if (!cid || typeof mr.message !== 'string') continue;
        try {
          const parsed = JSON.parse(mr.message);
          const sUrl = sanitizeUrl(parsed?.sticker_url);
          if (!sUrl) continue;
          commentMetaMap.set(cid, {
            sticker_url: sUrl,
            sticker_id: typeof parsed?.sticker_id === 'string' ? parsed.sticker_id : null,
            sticker_name: typeof parsed?.sticker_name === 'string' ? parsed.sticker_name : null,
            sticker_creator: typeof parsed?.sticker_creator === 'string' ? parsed.sticker_creator : null,
            caption: typeof parsed?.caption === 'string' ? parsed.caption : null,
          });
        } catch {
          // ignore malformed meta
        }
      }

      const likedSet = new Set((myLikesRes.data || []).map((l: any) => l.comment_id));
      const comments = commentRows
        .map((c) => {
          const rawText = c.text ?? c.comment ?? '';
          const author = resolveAuthorFromRow(c, playersMap);
          if (!author || !isUuid(author.id)) return null;
          const meta = !c.is_deleted ? commentMetaMap.get(c.id) : undefined;
          const resolvedText = c.is_deleted
            ? 'Komentar ini dihapus'
            : meta
              ? meta.caption ?? (rawText === '[Stiker]' ? '' : rawText)
              : rawText;
          return {
            ...c,
            player_id: c.player_id || author.id,
            text: resolvedText,
            sticker_url: meta?.sticker_url || null,
            sticker_id: meta?.sticker_id || null,
            sticker_name: meta?.sticker_name || null,
            sticker_creator: meta?.sticker_creator || null,
            likes_count: Number(c.likes_count || 0),
            player: author,
            liked_by_me: likedSet.has(c.id),
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

      return res.json({ comments });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat komentar' });
    }
  });

  app.post('/api/posts/:id/comments', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isValidRealTelegramPlayerRow(me)) {
        return res.status(401).json({
          code: 'TELEGRAM_AUTH_REQUIRED',
          error: 'Buka aplikasi langsung lewat Bot Telegram untuk berkomentar.',
        });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const postId = req.params.id;
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const stickerUrl = sanitizeUrl(req.body?.sticker_url);
      const stickerId =
        typeof req.body?.sticker_id === 'string' && req.body.sticker_id.trim()
          ? req.body.sticker_id.trim().slice(0, 80)
          : null;
      const stickerName =
        typeof req.body?.sticker_name === 'string' && req.body.sticker_name.trim()
          ? req.body.sticker_name.trim().slice(0, 48)
          : null;
      const stickerCreator =
        typeof req.body?.sticker_creator === 'string' && req.body.sticker_creator.trim()
          ? req.body.sticker_creator.trim().slice(0, 48)
          : null;
      const parentCommentId = isUuid(req.body?.parent_comment_id) ? req.body.parent_comment_id : null;

      if (!isUuid(postId) || (!text && !stickerUrl)) {
        return res.status(400).json({ error: 'Komentar atau stiker tidak boleh kosong' });
      }

      let postQ = sb.from('posts').select('*').eq('id', postId);
      if (caps.postsIsDeleted) postQ = postQ.eq('is_deleted', false);
      const { data: post } = await postQ.maybeSingle();
      if (!post) return res.status(404).json({ error: 'Postingan tidak ditemukan' });

      const dbText = text || '[Stiker]';
      const commentInsert: Record<string, any> = { post_id: postId, player_id: me.id };
      if (caps.commentsTelegramId && me.telegram_id) commentInsert.telegram_id = me.telegram_id;
      if (caps.commentsUsername) commentInsert.username = me.username;
      if (caps.commentsFullName) commentInsert.full_name = me.full_name || me.name;
      if (caps.commentsAvatarUrl) commentInsert.avatar_url = me.avatar_url || null;
      if (caps.commentsText) commentInsert.text = dbText;
      if (caps.commentsComment) commentInsert.comment = dbText;
      if (caps.commentsParentId) commentInsert.parent_comment_id = parentCommentId;
      if (caps.commentsIsDeleted) commentInsert.is_deleted = false;
      if (caps.commentsLikesCount) commentInsert.likes_count = 0;

      const { data: inserted, error } = await sb
        .from('post_comments')
        .insert(commentInsert)
        .select('*')
        .single();
      if (error) throw error;

      const sideEffects: Promise<any>[] = [];

      if (stickerUrl) {
        sideEffects.push(
          Promise.resolve(
            sb.from('notifications').insert({
              user_id: null,
              to_player_id: null,
              from_player_id: me.id,
              type: 'comment_meta',
              title: inserted.id,
              message: JSON.stringify({
                sticker_url: stickerUrl,
                sticker_id: stickerId,
                sticker_name: stickerName,
                sticker_creator: stickerCreator,
                caption: text,
              }),
              post_id: postId,
              is_read: true,
            })
          )
        );
      }

      const { count } = await sb
        .from('post_comments')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', postId);
      const commentsCount = count ?? (post.comments_count || 0) + 1;

      if (caps.postsCommentsCount) {
        sideEffects.push(
          Promise.resolve(sb.from('posts').update({ comments_count: commentsCount }).eq('id', postId))
        );
      }

      if (post.player_id && post.player_id !== me.id) {
        sideEffects.push(
          (async () => {
            const { data: notif } = await sb
              .from('notifications')
              .insert({
                to_player_id: post.player_id,
                from_player_id: me.id,
                type: 'comment',
                title:
                  !text && stickerUrl
                    ? `@${me.username} mengirim stiker di postinganmu`
                    : `@${me.username} mengomentari postinganmu`,
                post_id: postId,
                is_read: false,
              })
              .select('*')
              .single();
            if (notif) {
              broadcastToPlayer(post.player_id, 'notification:new', { ...notif, from_player: me });
            }
          })()
        );
      }

      if (parentCommentId && caps.commentsParentId) {
        sideEffects.push(
          (async () => {
            const { data: parent } = await sb
              .from('post_comments')
              .select('player_id')
              .eq('id', parentCommentId)
              .maybeSingle();
            if (
              parent &&
              parent.player_id &&
              parent.player_id !== me.id &&
              parent.player_id !== post.player_id
            ) {
              const { data: notif } = await sb
                .from('notifications')
                .insert({
                  to_player_id: parent.player_id,
                  from_player_id: me.id,
                  type: 'comment',
                  title:
                    !text && stickerUrl
                      ? `@${me.username} membalas komentarmu dengan stiker`
                      : `@${me.username} membalas komentarmu`,
                  post_id: postId,
                  is_read: false,
                })
                .select('*')
                .single();
              if (notif) {
                broadcastToPlayer(parent.player_id, 'notification:new', { ...notif, from_player: me });
              }
            }
          })()
        );
      }

      const mentions = extractMentions(text);
      if (mentions.length > 0) {
        sideEffects.push(
          (async () => {
            const { data: mentioned } = await sb
              .from('players')
              .select('id, username')
              .in('username', mentions);
            await Promise.allSettled(
              (mentioned || [])
                .filter((mp: any) => mp.id !== me.id && mp.id !== post.player_id)
                .map(async (mp: any) => {
                  const { data: notif } = await sb
                    .from('notifications')
                    .insert({
                      to_player_id: mp.id,
                      from_player_id: me.id,
                      type: 'mention',
                      title: `@${me.username} menyebut kamu di komentar`,
                      post_id: postId,
                      is_read: false,
                    })
                    .select('*')
                    .single();
                  if (notif) {
                    broadcastToPlayer(mp.id, 'notification:new', { ...notif, from_player: me });
                  }
                })
            );
          })()
        );
      }

      if (sideEffects.length > 0) {
        await Promise.allSettled(sideEffects);
      }

      invalidateFeedCache();
      broadcastToAll('post:updated', { id: postId, comments_count: commentsCount });
      return res.status(201).json({
        comment: {
          ...inserted,
          player_id: inserted.player_id || me.id,
          text,
          sticker_url: stickerUrl || null,
          sticker_id: stickerId,
          sticker_name: stickerName,
          sticker_creator: stickerCreator,
          likes_count: Number(inserted.likes_count || 0),
          player: me,
          liked_by_me: false,
        },
        comments_count: commentsCount,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal mengirim komentar' });
    }
  });

  app.post('/api/comments/:id/like', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const commentId = req.params.id;
      if (!isUuid(commentId)) return res.status(400).json({ error: 'ID tidak valid' });

      const { data: comment } = await sb
        .from('post_comments')
        .select('id, likes_count')
        .eq('id', commentId)
        .maybeSingle();
      if (!comment) return res.status(404).json({ error: 'Komentar tidak ditemukan' });

      const { data: existing } = await sb
        .from('comment_likes')
        .select('id')
        .eq('comment_id', commentId)
        .eq('player_id', me.id)
        .maybeSingle();

      let liked = false;
      if (existing) {
        await sb.from('comment_likes').delete().eq('id', existing.id);
        liked = false;
      } else {
        await sb
          .from('comment_likes')
          .upsert({ comment_id: commentId, player_id: me.id }, { onConflict: 'comment_id,player_id' });
        liked = true;
      }

      const { count } = await sb
        .from('comment_likes')
        .select('*', { count: 'exact', head: true })
        .eq('comment_id', commentId);
      const likesCount = count ?? Math.max(0, (comment.likes_count || 0) + (liked ? 1 : -1));
      await sb.from('post_comments').update({ likes_count: likesCount }).eq('id', commentId);

      return res.json({ liked, likes_count: likesCount });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal like komentar' });
    }
  });

  app.delete('/api/comments/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const commentId = req.params.id;
      if (!isUuid(commentId)) return res.status(400).json({ error: 'ID tidak valid' });
      const { data: existing } = await sb
        .from('post_comments')
        .select('*')
        .eq('id', commentId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Komentar tidak ditemukan' });
      const isCommentOwner =
        (existing.player_id && existing.player_id === me.id) ||
        (existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id));
      if (!isCommentOwner && !me.is_owner) {
        return res.status(403).json({ error: 'Tidak bisa menghapus komentar orang lain' });
      }
      if (caps.commentsIsDeleted) {
        const { error } = await sb
          .from('post_comments')
          .update({ is_deleted: true })
          .eq('id', commentId);
        if (error) throw error;
      } else {
        const { error } = await sb.from('post_comments').delete().eq('id', commentId);
        if (error) throw error;
      }
      invalidateFeedCache();
      if (existing.post_id) {
        broadcastToAll('post:updated', { id: existing.post_id });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menghapus komentar' });
    }
  });

  // Stories (ALWAYS filter WHERE expires_at > NOW(); support text/image/video, bg_color, duration_hours 1/6/12/24)
  app.get('/api/stories', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const buildStoryGroupsForViewer = (
        baseStories: any[],
        viewersByStory: Map<string, Set<string>>,
        me: any,
        anyBlocked: Set<string>
      ) => {
        const nowMs = Date.now();
        const groupsMap = new Map<string, { player: any; stories: any[]; has_unseen: boolean }>();
        for (const s of baseStories) {
          if (s.expires_at && new Date(s.expires_at).getTime() <= nowMs) continue;
          if (s.player_id && anyBlocked.has(s.player_id)) continue;
          const viewersSet = viewersByStory.get(s.id) || new Set<string>();
          const viewedByMe = Boolean(me?.id && viewersSet.has(me.id));
          const enrichedStory = {
            ...s,
            viewed_by_me: viewedByMe,
            views_count: viewersSet.size,
          };
          const groupKey = s.player.id;
          if (!groupsMap.has(groupKey)) {
            groupsMap.set(groupKey, { player: s.player, stories: [], has_unseen: false });
          }
          const g = groupsMap.get(groupKey)!;
          g.stories.push(enrichedStory);
          if (!viewedByMe) g.has_unseen = true;
        }
        return Array.from(groupsMap.values()).sort((a, b) => {
          if (me?.id && a.player.id === me.id) return -1;
          if (me?.id && b.player.id === me.id) return 1;
          if (a.has_unseen !== b.has_unseen) return a.has_unseen ? -1 : 1;
          return 0;
        });
      };

      if (storiesRawCache && Date.now() - storiesRawCache.ts < 15_000) {
        const me = await resolveViewerOrGuest(sb, req);
        const blocks = me?.id
          ? await getBlockedSet(sb, me.id)
          : {
              blockedByMe: new Set<string>(),
              blockedMe: new Set<string>(),
              anyBlocked: new Set<string>(),
            };
        const storyGroups = buildStoryGroupsForViewer(
          storiesRawCache.stories,
          storiesRawCache.viewersByStory,
          me,
          blocks.anyBlocked
        );
        return res.json({ storyGroups });
      }

      const nowIso = new Date().toISOString();
      const [caps, me] = await Promise.all([detectSchemaCaps(sb), resolveViewerOrGuest(sb, req)]);
      const blocksPromise = me?.id
        ? getBlockedSet(sb, me.id)
        : Promise.resolve({
            blockedByMe: new Set<string>(),
            blockedMe: new Set<string>(),
            anyBlocked: new Set<string>(),
          });

      let query = sb
        .from('stories')
        .select('*')
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: true });
      if (caps.storiesIsDeleted) {
        query = query.eq('is_deleted', false);
      }

      const [blocks, storiesQueryRes] = await Promise.all([blocksPromise, query]);
      if (storiesQueryRes.error) throw storiesQueryRes.error;
      const rawStories = storiesQueryRes.data || [];

      const activeStories = rawStories.filter((s) => {
        if (s.is_deleted) return false;
        if (s.expires_at && new Date(s.expires_at).getTime() <= Date.now()) return false;
        return true;
      });
      if (activeStories.length === 0) {
        storiesRawCache = { ts: Date.now(), stories: [], viewersByStory: new Map() };
        return res.json({ storyGroups: [] });
      }

      const storyIds = activeStories.map((s) => s.id);
      const playerIds = activeStories.map((s) => s.player_id).filter(Boolean);
      const tgIds = activeStories.map((s) => Number(s.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);

      const [playersMap, viewsRes, reactsRes, storyMetaRes] = await Promise.all([
        getPlayersMap(sb, playerIds, tgIds),
        sb
          .from('story_views')
          .select('story_id, player_id')
          .in('story_id', storyIds)
          .then((r) => r, () => ({ data: [] as any[] })),
        sb
          .from('story_reacts')
          .select('*')
          .in('story_id', storyIds)
          .order('created_at', { ascending: true })
          .then((r) => r, () => ({ data: [] as any[] })),
        sb
          .from('notifications')
          .select('title, message')
          .eq('type', 'story_meta')
          .in('title', storyIds)
          .then((r) => r, () => ({ data: [] as any[] })),
      ]);

      const storySongMap = new Map<string, ReturnType<typeof sanitizeProfileSongPayload>>();
      for (const sm of storyMetaRes?.data || []) {
        if (typeof sm.title === 'string' && typeof sm.message === 'string') {
          try {
            const parsed = sanitizeProfileSongPayload(JSON.parse(sm.message));
            if (parsed) storySongMap.set(sm.title, parsed);
          } catch {
            // ignore malformed story_meta
          }
        }
      }

      const missingReactIds = (reactsRes.data || [])
        .map((r: any) => r.player_id)
        .filter((pid: string) => pid && !playersMap.has(pid));
      if (missingReactIds.length > 0) {
        const extraReactPlayers = await getPlayersMap(sb, missingReactIds);
        for (const [k, v] of extraReactPlayers.entries()) {
          playersMap.set(k, v);
        }
      }

      const viewersByStory = new Map<string, Set<string>>();
      for (const v of viewsRes.data || []) {
        if (!viewersByStory.has(v.story_id)) viewersByStory.set(v.story_id, new Set());
        viewersByStory.get(v.story_id)!.add(v.player_id);
      }

      const reactsByStory = new Map<string, any[]>();
      for (const r of reactsRes.data || []) {
        if (!reactsByStory.has(r.story_id)) reactsByStory.set(r.story_id, []);
        const rp = playersMap.get(r.player_id) || null;
        reactsByStory.get(r.story_id)!.push({
          ...r,
          player: rp ? compactPlayerForClient(rp) : null,
        });
      }

      const baseStories: any[] = [];
      for (const s of activeStories) {
        const rawPlayer = resolveAuthorFromRow(s, playersMap);
        if (!rawPlayer) continue;
        const player = compactPlayerForClient(rawPlayer);
        const storyText = s.text ?? s.caption ?? null;
        const storySongMeta = storySongMap.get(s.id) || null;
        const compactMediaUrl = s.id ? toCompactMediaRef(s.media_url, `/api/media/story/${s.id}`) : s.media_url;
        baseStories.push({
          ...s,
          media_url: compactMediaUrl,
          player_id: s.player_id || player.id,
          text: storyText,
          caption: storyText,
          bg_color: s.bg_color || null,
          duration_hours: s.duration_hours || null,
          song_title: storySongMeta?.song_title || s.song_title || null,
          song_artist: storySongMeta?.song_artist || s.song_artist || null,
          song_url: storySongMeta?.song_url || s.song_url || null,
          song_cover_url: storySongMeta?.song_cover_url || null,
          player,
          reacts: reactsByStory.get(s.id) || [],
        });
      }

      storiesRawCache = {
        ts: Date.now(),
        stories: baseStories,
        viewersByStory,
      };

      const storyGroups = buildStoryGroupsForViewer(
        baseStories,
        viewersByStory,
        me,
        blocks.anyBlocked
      );
      return res.json({ storyGroups });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat story' });
    }
  });

  app.post('/api/stories', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if (!isValidRealTelegramPlayerRow(me)) {
        return res.status(401).json({
          code: 'TELEGRAM_AUTH_REQUIRED',
          error: 'Buka aplikasi langsung lewat Bot Telegram untuk membuat story.',
        });
      }
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const mediaType =
        req.body?.media_type === 'video'
          ? 'video'
          : req.body?.media_type === 'text'
            ? 'text'
            : 'image';
      const mediaUrl = mediaType === 'text' ? null : sanitizeUrl(req.body?.media_url);
      const rawText =
        typeof req.body?.text === 'string'
          ? req.body.text.trim()
          : typeof req.body?.caption === 'string'
            ? req.body.caption.trim()
            : '';

      if (mediaType === 'text' && !rawText) {
        return res.status(400).json({ error: 'Teks story wajib diisi' });
      }
      if (mediaType !== 'text' && !mediaUrl) {
        return res.status(400).json({ error: 'Media story wajib dipilih' });
      }

      const allowedDurations = new Set([1, 6, 12, 24]);
      const requestedDuration = Number(req.body?.duration_hours);
      const durationHours = allowedDurations.has(requestedDuration) ? requestedDuration : 24;

      const bgColor =
        typeof req.body?.bg_color === 'string' && req.body.bg_color.trim()
          ? req.body.bg_color.trim().slice(0, 120)
          : null;

      const songTitle = typeof req.body?.song_title === 'string' ? req.body.song_title.trim() || null : null;
      const songArtist = typeof req.body?.song_artist === 'string' ? req.body.song_artist.trim() || null : null;
      const songUrl = sanitizeUrl(req.body?.song_url);

      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + durationHours * 60 * 60 * 1000).toISOString();

      const storyInsert: Record<string, any> = {
        player_id: me.id,
        media_url: mediaUrl,
        media_type: mediaType,
        created_at: createdAt.toISOString(),
        expires_at: expiresAt,
      };
      if (caps.storiesTelegramId && me.telegram_id) storyInsert.telegram_id = me.telegram_id;
      if (caps.storiesUsername) storyInsert.username = me.username;
      if (caps.storiesFullName) storyInsert.full_name = me.full_name || me.name;
      if (caps.storiesAvatarUrl) storyInsert.avatar_url = me.avatar_url || null;
      if (caps.storiesText) storyInsert.text = rawText || null;
      if (caps.storiesCaption) storyInsert.caption = rawText || null;
      if (caps.storiesBgColor) storyInsert.bg_color = bgColor;
      if (caps.storiesDurationHours) storyInsert.duration_hours = durationHours;
      if (caps.storiesIsDeleted) storyInsert.is_deleted = false;
      if (caps.storiesSongTitle) {
        storyInsert.song_title = songTitle;
        storyInsert.song_artist = songArtist;
        storyInsert.song_url = songUrl;
      }

      const songCoverUrl = sanitizeUrl(req.body?.song_cover_url);
      const { data: story, error } = await sb
        .from('stories')
        .insert(storyInsert)
        .select('*')
        .single();

      if (error) throw error;
      if (songUrl) {
        await sb
          .from('notifications')
          .insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: 'story_meta',
            title: story.id,
            message: JSON.stringify({
              song_title: songTitle || 'Lagu Pilihan',
              song_artist: songArtist || 'Nongkrong Zone',
              song_url: songUrl,
              song_cover_url: songCoverUrl,
            }),
            post_id: null,
            is_read: true,
          })
          .then(
            () => null,
            () => null
          );
      }
      invalidateStoriesCache();
      broadcastToAll('story:updated', { reason: 'created', player_id: me.id });
      return res.status(201).json({
        story: {
          ...story,
          text: story.text ?? story.caption ?? (rawText || null),
          caption: story.caption ?? story.text ?? (rawText || null),
          bg_color: story.bg_color ?? bgColor,
          duration_hours: story.duration_hours ?? durationHours,
          song_title: story.song_title ?? songTitle,
          song_artist: story.song_artist ?? songArtist,
          song_url: story.song_url ?? songUrl,
          song_cover_url: songCoverUrl,
          player: me,
        },
      });
    } catch (err: any) {
      const msg = String(err?.message || 'Gagal membuat story');
      if (msg.toLowerCase().includes('row-level security')) {
        return res.status(500).json({
          error:
            'Supabase RLS memblokir INSERT ke tabel stories. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel stories di Supabase.',
        });
      }
      return res.status(500).json({ error: msg });
    }
  });

  // Delete Story: ONLY story owner OR Owner Faiz (is_owner)
  app.delete('/api/stories/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const caps = await detectSchemaCaps(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const storyId = req.params.id;
      if (!isUuid(storyId)) return res.status(400).json({ error: 'ID tidak valid' });
      const { data: existing } = await sb
        .from('stories')
        .select('*')
        .eq('id', storyId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Story tidak ditemukan' });

      const isStoryOwner =
        (existing.player_id && existing.player_id === me.id) ||
        (existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id));
      if (!isStoryOwner && !me.is_owner) {
        return res.status(403).json({ error: 'Akses ditolak' });
      }

      if (caps.storiesIsDeleted) {
        const { error } = await sb.from('stories').update({ is_deleted: true }).eq('id', storyId);
        if (error) throw error;
      } else {
        const { error } = await sb.from('stories').delete().eq('id', storyId);
        if (error) throw error;
      }
      invalidateStoriesCache();
      broadcastToAll('story:updated', { reason: 'deleted', id: storyId });
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menghapus story' });
    }
  });

  app.post('/api/stories/:id/view', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const storyId = req.params.id;
      if (!isUuid(storyId)) return res.status(400).json({ error: 'ID tidak valid' });

      const { data: existingView } = await sb
        .from('story_views')
        .select('id')
        .eq('story_id', storyId)
        .eq('player_id', me.id)
        .maybeSingle();

      if (!existingView) {
        const { error: insErr } = await sb
          .from('story_views')
          .insert({ story_id: storyId, player_id: me.id });
        if (insErr && !String(insErr.code || '')?.includes('23505')) {
          console.warn('[story_views insert]', insErr.message);
        }
        invalidateStoriesCache();
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal mencatat view story' });
    }
  });

  app.get('/api/stories/:id/views', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await ensureOwnerAndResolvePlayer(sb, req);
      const storyId = req.params.id;
      if (!isUuid(storyId)) return res.status(400).json({ error: 'ID tidak valid' });

      const [{ data: viewRows }, { data: reactRows }] = await Promise.all([
        sb.from('story_views').select('*').eq('story_id', storyId),
        sb.from('story_reacts').select('*').eq('story_id', storyId).order('created_at', { ascending: false }),
      ]);

      const allIds = [
        ...(viewRows || []).map((v) => v.player_id),
        ...(reactRows || []).map((r) => r.player_id),
      ];
      const pMap = await getPlayersMap(sb, allIds);

      return res.json({
        viewers: (viewRows || []).map((v) => ({ ...v, player: pMap.get(v.player_id) || null })),
        reacts: (reactRows || []).map((r) => ({ ...r, player: pMap.get(r.player_id) || null })),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat penonton story' });
    }
  });

  app.post('/api/stories/:id/react', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const storyId = req.params.id;
      const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim().slice(0, 12) : '';
      if (!isUuid(storyId) || !emoji) return res.status(400).json({ error: 'Emoji tidak valid' });

      const { data: story } = await sb
        .from('stories')
        .select('id, player_id')
        .eq('id', storyId)
        .eq('is_deleted', false)
        .maybeSingle();
      if (!story) return res.status(404).json({ error: 'Story tidak ditemukan' });

      const { data: react, error } = await sb
        .from('story_reacts')
        .insert({ story_id: storyId, player_id: me.id, emoji })
        .select('*')
        .single();
      if (error) throw error;

      if (story.player_id !== me.id) {
        const { data: notif } = await sb
          .from('notifications')
          .insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: 'story_react',
            title: `@${me.username} bereaksi ${emoji} ke story kamu`,
            is_read: false,
          })
          .select('*')
          .single();
        if (notif) {
          broadcastToPlayer(story.player_id, 'notification:new', { ...notif, from_player: me });
        }
      }

      invalidateStoriesCache();
      return res.status(201).json({ react: { ...react, player: me } });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal react story' });
    }
  });

  app.post('/api/stories/:id/reply', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const storyId = req.params.id;
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!isUuid(storyId) || !text) return res.status(400).json({ error: 'Balasan tidak boleh kosong' });

      const { data: story } = await sb
        .from('stories')
        .select('*')
        .eq('id', storyId)
        .eq('is_deleted', false)
        .maybeSingle();
      if (!story) return res.status(404).json({ error: 'Story tidak ditemukan' });

      const blocks = await getBlockedSet(sb, me.id);
      if (blocks.anyBlocked.has(story.player_id)) {
        return res.status(403).json({ error: 'Pengguna diblokir' });
      }

      const { data: message, error } = await sb
        .from('messages')
        .insert({
          sender_id: me.id,
          receiver_id: story.player_id,
          group_id: null,
          text: `[Balas Story] ${text}`,
          media_url: story.media_url,
          media_type: story.media_type,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false,
        })
        .select('*')
        .single();
      if (error) throw error;

      const hydratedMsg = { ...message, sender: me, delivered: isPlayerOnline(story.player_id) };
      broadcastToPlayer(story.player_id, 'message:new', hydratedMsg);
      broadcastToPlayer(me.id, 'message:new', hydratedMsg);

      if (story.player_id !== me.id) {
        void recordChatStreakActivity(sb, {
          targetType: 'dm',
          targetId: story.player_id,
          senderId: me.id,
          participantIds: [me.id, story.player_id],
        }).catch(() => {});

        const { data: notif } = await sb
          .from('notifications')
          .insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: 'story_reply',
            title: `@${me.username} membalas story kamu: "${text.slice(0, 40)}"`,
            is_read: false,
          })
          .select('*')
          .single();
        if (notif) {
          broadcastToPlayer(story.player_id, 'notification:new', { ...notif, from_player: me });
        }
      }

      return res.status(201).json({ message: hydratedMsg, peer_id: story.player_id });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal membalas story' });
    }
  });

  // Chat Conversations (1-1 DM & Groups)
  app.get('/api/chat/conversations', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      await ensurePresenceCaches(sb);
      const blocks = await getBlockedSet(sb, me.id);

      const [{ data: dmRows }, { data: myGroupRows }, { data: pinAndHiddenRows }] = await Promise.all([
        sb
          .from('messages')
          .select('*')
          .is('group_id', null)
          .or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`)
          .order('created_at', { ascending: false })
          .limit(300),
        sb.from('group_members').select('group_id').eq('player_id', me.id),
        sb
          .from('notifications')
          .select('type, message, created_at')
          .in('type', ['chat_pin', 'chat_hidden'])
          .eq('from_player_id', me.id),
      ]);

      const chatPinMap = new Map<string, string>();
      const chatHiddenMap = new Map<string, string>();
      for (const pr of pinAndHiddenRows || []) {
        if (typeof pr.message === 'string' && pr.message) {
          if (pr.type === 'chat_pin') {
            chatPinMap.set(pr.message, pr.created_at || new Date().toISOString());
          } else if (pr.type === 'chat_hidden') {
            chatHiddenMap.set(pr.message, pr.created_at || new Date().toISOString());
          }
        }
      }

      // Group DMs by peer (skipping deleted-for-all and deleted-for-me messages cleanly)
      const dmByPeer = new Map<string, { lastMessage: any; unreadCount: number }>();
      for (const m of dmRows || []) {
        if (m.is_deleted_for_all) continue;
        const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
        if (deletedFor.includes(me.id)) continue;
        const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
        if (!peerId) continue;

        if (!dmByPeer.has(peerId)) {
          dmByPeer.set(peerId, { lastMessage: m, unreadCount: 0 });
        }
        if (m.receiver_id === me.id && !m.is_read && !blocks.anyBlocked.has(peerId)) {
          dmByPeer.get(peerId)!.unreadCount += 1;
        }
      }

      const groupIds = Array.from(new Set((myGroupRows || []).map((g) => g.group_id)));
      let groupsData: any[] = [];
      let allMembersRows: any[] = [];
      let groupMsgs: any[] = [];

      if (groupIds.length > 0) {
        const [gRes, gmRes, msgRes] = await Promise.all([
          sb.from('chat_groups').select('*').in('id', groupIds),
          sb.from('group_members').select('*').in('group_id', groupIds),
          sb
            .from('messages')
            .select('*')
            .in('group_id', groupIds)
            .order('created_at', { ascending: false })
            .limit(300),
        ]);
        groupsData = gRes.data || [];
        allMembersRows = gmRes.data || [];
        groupMsgs = msgRes.data || [];
      }

      const peerIds = Array.from(dmByPeer.keys());
      const memberPlayerIds = allMembersRows.map((m) => m.player_id);
      const dmRoomKeys = peerIds.map((pid) => resolveRoomAppearanceKey(me.id, 'dm', pid));
      const groupRoomKeys = groupsData.map((g) => resolveRoomAppearanceKey(me.id, 'group', g.id));
      const [playersMap, streakStatesMap, myRestoreUsed] = await Promise.all([
        getPlayersMap(sb, [...peerIds, ...memberPlayerIds]),
        loadRoomStreaksMap(sb, [...dmRoomKeys, ...groupRoomKeys]),
        getMonthlyRestoreUsed(sb, me.id),
      ]);

      const conversations: any[] = [];

      for (const [peerId, info] of dmByPeer.entries()) {
        const peer = playersMap.get(peerId);
        if (!peer) continue;
        const hasBlockedMe = blocks.blockedMe.has(peerId);
        const isBlockedByMe = blocks.blockedByMe.has(peerId);
        const displayPeer = hasBlockedMe
          ? {
              ...peer,
              name: 'Pengguna tidak ditemukan',
              full_name: 'Pengguna tidak ditemukan',
              avatar_url: null,
              telegram_avatar_url: null,
              bio: '',
              border_id: null,
              is_owner: false,
              role: 'user',
              is_online: false,
              last_seen_at: null,
              online_status_hidden: true,
              has_blocked_me: true,
              is_blocked_by_me: isBlockedByMe,
            }
          : attachPresenceToPlayer(
              {
                ...peer,
                has_blocked_me: false,
                is_blocked_by_me: isBlockedByMe,
              },
              me
            );
        const pinnedAt = chatPinMap.get(`dm:${peerId}`) || null;
        const rk = resolveRoomAppearanceKey(me.id, 'dm', peerId);
        const streakView = buildClientStreakInfo(
          streakStatesMap.get(rk) || createEmptyStreakState(rk, 'dm'),
          { targetType: 'dm', targetId: peerId, viewerId: me.id, peerId, monthlyRestoreUsed: myRestoreUsed }
        );
        conversations.push({
          type: 'dm',
          id: peerId,
          peer: displayPeer,
          last_message: {
            ...info.lastMessage,
            delivered: isPlayerOnline(peerId) || info.lastMessage.is_read,
          },
          unread_count: info.unreadCount,
          is_pinned: Boolean(pinnedAt),
          pinned_at: pinnedAt,
          streak: streakView,
        });
      }

      for (const g of groupsData) {
        const members = allMembersRows
          .filter((m) => m.group_id === g.id)
          .map((m) => playersMap.get(m.player_id))
          .filter(Boolean)
          .map((m) => attachPresenceToPlayer(m, me));
        const lastRaw = groupMsgs.find((m) => {
          if (m.group_id !== g.id) return false;
          if (m.is_deleted_for_all) return false;
          const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
          return !deletedFor.includes(me.id);
        });
        const hiddenAt = chatHiddenMap.get(`group:${g.id}`) || null;
        if (hiddenAt) {
          const lastMs = lastRaw?.created_at ? new Date(lastRaw.created_at).getTime() : 0;
          const hiddenMs = new Date(hiddenAt).getTime();
          if (!lastRaw || lastMs <= hiddenMs) {
            continue;
          }
        }
        const pinnedAt = chatPinMap.get(`group:${g.id}`) || null;
        const grk = resolveRoomAppearanceKey(me.id, 'group', g.id);
        const groupStreakView = buildClientStreakInfo(
          streakStatesMap.get(grk) || createEmptyStreakState(grk, 'group'),
          { targetType: 'group', targetId: g.id, viewerId: me.id, monthlyRestoreUsed: myRestoreUsed }
        );
        conversations.push({
          type: 'group',
          id: g.id,
          group: { ...g, members, streak: groupStreakView },
          last_message: lastRaw || null,
          unread_count: 0,
          is_pinned: Boolean(pinnedAt),
          pinned_at: pinnedAt,
          streak: groupStreakView,
        });
      }

      conversations.sort((a, b) => {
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

      return res.json({ conversations });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat obrolan' });
    }
  });

  // Pin / Unpin Conversation (DM or Group, per user)
  app.post('/api/chat/pin', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType = req.body?.target_type === 'group' ? 'group' : req.body?.target_type === 'dm' ? 'dm' : null;
      const targetId = typeof req.body?.target_id === 'string' ? req.body.target_id.trim() : '';
      if (!targetType || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }
      const key = `${targetType}:${targetId}`;
      const { data: existingPins } = await sb
        .from('notifications')
        .select('id')
        .eq('type', 'chat_pin')
        .eq('from_player_id', me.id)
        .eq('message', key);

      if (existingPins && existingPins.length > 0) {
        await sb
          .from('notifications')
          .delete()
          .eq('type', 'chat_pin')
          .eq('from_player_id', me.id)
          .eq('message', key);
        return res.json({ ok: true, is_pinned: false, pinned_at: null });
      }

      const { data: inserted, error: insErr } = await sb
        .from('notifications')
        .insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'chat_pin',
          title: targetType,
          message: key,
          post_id: null,
          is_read: true,
        })
        .select('created_at')
        .single();
      if (insErr) throw insErr;

      return res.json({
        ok: true,
        is_pinned: true,
        pinned_at: inserted?.created_at || new Date().toISOString(),
      });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal menyematkan obrolan' });
    }
  });

  // Delete / Clear entire chat room from current user's inbox
  app.delete('/api/chat/conversations/:targetType/:targetId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType =
        req.params.targetType === 'dm' ? 'dm' : req.params.targetType === 'group' ? 'group' : null;
      const targetId = typeof req.params.targetId === 'string' ? req.params.targetId.trim() : '';
      if (!targetType || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }

      const key = `${targetType}:${targetId}`;
      await sb
        .from('notifications')
        .delete()
        .eq('type', 'chat_pin')
        .eq('from_player_id', me.id)
        .eq('message', key);

      if (targetType === 'dm') {
        const { data: msgRows } = await sb
          .from('messages')
          .select('id, deleted_for_user_ids')
          .is('group_id', null)
          .or(
            `and(sender_id.eq.${me.id},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${me.id})`
          );
        const toUpdate = (msgRows || []).filter((m) => {
          const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
          return !arr.includes(me.id);
        });
        await Promise.all(
          toUpdate.map((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return sb
              .from('messages')
              .update({ deleted_for_user_ids: [...arr, me.id] })
              .eq('id', m.id);
          })
        );
      } else {
        const { data: msgRows } = await sb
          .from('messages')
          .select('id, deleted_for_user_ids')
          .eq('group_id', targetId);
        const toUpdate = (msgRows || []).filter((m) => {
          const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
          return !arr.includes(me.id);
        });
        await Promise.all(
          toUpdate.map((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return sb
              .from('messages')
              .update({ deleted_for_user_ids: [...arr, me.id] })
              .eq('id', m.id);
          })
        );

        await sb
          .from('notifications')
          .delete()
          .eq('type', 'chat_hidden')
          .eq('from_player_id', me.id)
          .eq('message', key);

        await sb.from('notifications').insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'chat_hidden',
          title: 'group',
          message: key,
          post_id: null,
          is_read: true,
        });
      }

      return res.json({ ok: true });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal menghapus obrolan' });
    }
  });

  // DM thread
  app.get('/api/chat/dm/:peerId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      await ensurePresenceCaches(sb);
      const peerId = req.params.peerId;
      if (!isUuid(peerId)) return res.status(400).json({ error: 'ID tidak valid' });

      const blocks = await getBlockedSet(sb, me.id);
      const { data: peer } = await sb.from('players').select('*').eq('id', peerId).maybeSingle();
      if (!peer) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });

      const normalizedPeer = attachPresenceToPlayer(normalizePlayer(peer), me);
      if (blocks.anyBlocked.has(peerId)) {
        const hasBlockedMe = blocks.blockedMe.has(peerId);
        return res.json({
          peer: hasBlockedMe
            ? {
                ...normalizedPeer,
                name: 'Pengguna tidak ditemukan',
                full_name: 'Pengguna tidak ditemukan',
                avatar_url: null,
                telegram_avatar_url: null,
                bio: '',
                border_id: null,
                is_owner: false,
                role: 'user',
                is_online: false,
                last_seen_at: null,
                online_status_hidden: true,
                is_blocked_by_me: blocks.blockedByMe.has(peerId),
                has_blocked_me: true,
              }
            : {
                ...normalizedPeer,
                is_blocked_by_me: blocks.blockedByMe.has(peerId),
                has_blocked_me: false,
              },
          messages: [],
          blocked: true,
        });
      }

      // Mark incoming messages as read!
      const readAt = new Date().toISOString();
      const { data: updatedRead } = await sb
        .from('messages')
        .update({ is_read: true, read_at: readAt })
        .eq('sender_id', peerId)
        .eq('receiver_id', me.id)
        .is('group_id', null)
        .eq('is_read', false)
        .select('id');

      if (updatedRead && updatedRead.length > 0) {
        broadcastToPlayer(peerId, 'chat:read', {
          reader_id: me.id,
          peer_id: me.id,
          read_at: readAt,
          message_ids: updatedRead.map((u) => u.id),
        });
      }

      const { data: rawMsgs, error } = await sb
        .from('messages')
        .select('*')
        .is('group_id', null)
        .or(`and(sender_id.eq.${me.id},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${me.id})`)
        .order('created_at', { ascending: true })
        .limit(200);

      if (error) throw error;
      const roomKey = resolveRoomAppearanceKey(me.id, 'dm', peerId);
      const [messages, appearance, rawStreak, restoreUsed] = await Promise.all([
        hydrateMessages(sb, rawMsgs || [], me.id),
        loadRoomChatAppearance(sb, roomKey),
        loadRoomStreakState(sb, roomKey, 'dm'),
        getMonthlyRestoreUsed(sb, me.id),
      ]);
      const streak = buildClientStreakInfo(rawStreak, {
        targetType: 'dm',
        targetId: peerId,
        viewerId: me.id,
        peerId,
        monthlyRestoreUsed: restoreUsed,
      });
      return res.json({ peer: normalizedPeer, messages, blocked: false, appearance, roomKey, streak });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat chat' });
    }
  });

  // Group thread
  app.get('/api/chat/groups/:groupId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      await ensurePresenceCaches(sb);
      const groupId = req.params.groupId;
      if (!isUuid(groupId)) return res.status(400).json({ error: 'ID grup tidak valid' });

      const { data: membership } = await sb
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('player_id', me.id)
        .maybeSingle();
      if (!membership) return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });

      const groupRoomKey = resolveRoomAppearanceKey(me.id, 'group', groupId);
      const [{ data: group }, { data: memberRows }, { data: rawMsgs }, appearance, rawStreak, restoreUsed] =
        await Promise.all([
          sb.from('chat_groups').select('*').eq('id', groupId).maybeSingle(),
          sb.from('group_members').select('player_id').eq('group_id', groupId),
          sb
            .from('messages')
            .select('*')
            .eq('group_id', groupId)
            .order('created_at', { ascending: true })
            .limit(200),
          loadRoomChatAppearance(sb, groupRoomKey),
          loadRoomStreakState(sb, groupRoomKey, 'group'),
          getMonthlyRestoreUsed(sb, me.id),
        ]);

      if (!group) return res.status(404).json({ error: 'Grup tidak ditemukan' });
      const playersMap = await getPlayersMap(
        sb,
        (memberRows || []).map((m) => m.player_id)
      );
      const members = Array.from(playersMap.values()).map((m) => attachPresenceToPlayer(m, me));
      const messages = await hydrateMessages(sb, rawMsgs || [], me.id);
      const streak = buildClientStreakInfo(rawStreak, {
        targetType: 'group',
        targetId: groupId,
        viewerId: me.id,
        monthlyRestoreUsed: restoreUsed,
      });

      return res.json({
        group: { ...group, members, streak },
        messages,
        appearance,
        roomKey: groupRoomKey,
        streak,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat grup' });
    }
  });

  const ALLOWED_CHAT_THEME_IDS = new Set([
    'cotton-candy',
    'sakura-milk',
    'peach-boba',
    'lavender-cloud',
    'matcha-berry',
    'midnight-cyber',
    'emerald-tactical',
    'crimson-carbon',
    'cobalt-storm',
    'noir-gold',
  ]);
  const ALLOWED_CHAT_WALLPAPER_IDS = new Set([
    'wp-sweet-ribbon',
    'wp-fluffy-cloud',
    'wp-sakura-breeze',
    'wp-strawberry-boba',
    'wp-butterfly-garden',
    'wp-topo-stealth',
    'wp-nebula-orbit',
    'wp-ocean-waves',
    'wp-cyber-trace',
    'wp-arctic-aurora',
  ]);

  function resolveRoomAppearanceKey(
    myId: string,
    targetType: 'dm' | 'group',
    targetId: string
  ): string {
    if (targetType === 'group') return `group:${targetId}`;
    return `dm:${[myId, targetId].sort().join(':')}`;
  }

  // =========================================================================
  // SERVER-AUTHORITATIVE TIKTOK-STYLE CHAT STREAK ENGINE (DM & GROUP)
  // - Uses Asia/Jakarta (WIB) calendar days so distant devices share the exact clock
  // - DM Mochi Pet hatches immediately on Day 1 ("hatch") when chatting and grows over time
  // - Group streak unlocks immediately on Day 1 above group name once >= 3 group members chat
  // - 5 free restores per user per calendar month
  // - Reaching 200 streak grants +200 Coin to both DM users or all group members
  // =========================================================================
  const STREAK_MONTHLY_RESTORE_LIMIT = 5;
  const STREAK_UNLOCK_DAYS = 1;
  const STREAK_REWARD_TARGET = 200;
  const STREAK_REWARD_COINS = 200;
  const STREAK_RESTORE_WINDOW_DAYS = 7;

  interface StoredStreakState {
    room_key: string;
    target_type: 'dm' | 'group';
    streak_count: number;
    best_streak: number;
    last_completed_day: string | null;
    today_day: string | null;
    today_senders: string[];
    broken_streak: number;
    broken_at_day: string | null;
    reward_200_claimed: boolean;
    pet_name: string;
    pet_pats: number;
    updated_at: string;
  }

  const streakRoomLockMap = new Map<string, Promise<unknown>>();
  function withRoomStreakLock<T>(roomKey: string, fn: () => Promise<T>): Promise<T> {
    const prev = streakRoomLockMap.get(roomKey) || Promise.resolve();
    const next = prev.then(fn, fn);
    streakRoomLockMap.set(
      roomKey,
      next.catch(() => {})
    );
    return next;
  }

  function getWibDateKey(dateInput: Date | number = Date.now()): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(dateInput));
  }

  function shiftYmdDays(ymd: string, deltaDays: number): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '').trim());
    if (!m) return getWibDateKey();
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
    const y = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }

  function getWibMonthKey(dateInput: Date | number = Date.now()): string {
    return getWibDateKey(dateInput).slice(0, 7);
  }

  function createEmptyStreakState(roomKey: string, targetType: 'dm' | 'group'): StoredStreakState {
    return {
      room_key: roomKey,
      target_type: targetType,
      streak_count: 0,
      best_streak: 0,
      last_completed_day: null,
      today_day: null,
      today_senders: [],
      broken_streak: 0,
      broken_at_day: null,
      reward_200_claimed: false,
      pet_name: 'Mochi-Bi',
      pet_pats: 0,
      updated_at: new Date().toISOString(),
    };
  }

  function normalizeStoredStreakState(
    raw: any,
    roomKey: string,
    targetType: 'dm' | 'group'
  ): StoredStreakState {
    const base = createEmptyStreakState(roomKey, targetType);
    if (!raw || typeof raw !== 'object') return base;
    return {
      room_key: roomKey,
      target_type: raw.target_type === 'group' ? 'group' : targetType,
      streak_count: Math.max(0, Math.trunc(Number(raw.streak_count || 0))),
      best_streak: Math.max(0, Math.trunc(Number(raw.best_streak || 0))),
      last_completed_day:
        typeof raw.last_completed_day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.last_completed_day)
          ? raw.last_completed_day
          : null,
      today_day:
        typeof raw.today_day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.today_day)
          ? raw.today_day
          : null,
      today_senders: Array.isArray(raw.today_senders)
        ? Array.from(new Set(raw.today_senders.map((id: any) => String(id)).filter(Boolean)))
        : [],
      broken_streak: Math.max(0, Math.trunc(Number(raw.broken_streak || 0))),
      broken_at_day:
        typeof raw.broken_at_day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.broken_at_day)
          ? raw.broken_at_day
          : null,
      reward_200_claimed: Boolean(raw.reward_200_claimed),
      pet_name:
        typeof raw.pet_name === 'string' && raw.pet_name.trim()
          ? raw.pet_name.trim().slice(0, 24)
          : 'Mochi-Bi',
      pet_pats: Math.max(0, Math.trunc(Number(raw.pet_pats || 0))),
      updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : base.updated_at,
    };
  }

  function rollStreakExpiration(state: StoredStreakState, todayStr = getWibDateKey()): StoredStreakState {
    const yesterdayStr = shiftYmdDays(todayStr, -1);
    const next: StoredStreakState = {
      ...state,
      today_senders: state.today_day === todayStr ? [...state.today_senders] : [],
      today_day: state.today_day === todayStr ? todayStr : null,
    };

    const requiredTodaySenders = next.target_type === 'dm' ? 2 : 3;
    if (next.last_completed_day === todayStr && next.today_senders.length < requiredTodaySenders) {
      if (next.streak_count <= 1) {
        next.streak_count = 0;
        if (next.best_streak <= 1) next.best_streak = 0;
        next.last_completed_day = null;
      } else {
        next.streak_count = Math.max(1, next.streak_count - 1);
        next.last_completed_day = yesterdayStr;
      }
    }

    if (next.last_completed_day && next.last_completed_day < yesterdayStr) {
      if (next.streak_count >= STREAK_UNLOCK_DAYS) {
        next.broken_streak = Math.max(next.broken_streak, next.streak_count);
        next.broken_at_day = shiftYmdDays(next.last_completed_day, 2);
      } else {
        next.reward_200_claimed = false;
      }
      next.streak_count = 0;
    }

    if (
      next.broken_streak >= STREAK_UNLOCK_DAYS &&
      next.broken_at_day &&
      todayStr > shiftYmdDays(next.broken_at_day, STREAK_RESTORE_WINDOW_DAYS)
    ) {
      next.broken_streak = 0;
      next.broken_at_day = null;
      next.reward_200_claimed = false;
    }

    return next;
  }

  function buildClientStreakInfo(
    rawState: StoredStreakState,
    opts: {
      targetType: 'dm' | 'group';
      targetId: string;
      viewerId: string;
      peerId?: string;
      monthlyRestoreUsed: number;
      justUnlocked200?: boolean;
      milestoneUnlocked?: number | null;
    }
  ) {
    const todayStr = getWibDateKey();
    const state = rollStreakExpiration(rawState, todayStr);
    const isActive = state.streak_count >= STREAK_UNLOCK_DAYS;
    const displayStreak = isActive ? state.streak_count : 0;
    const daysUntilUnlock =
      !isActive && state.streak_count > 0 ? Math.max(0, STREAK_UNLOCK_DAYS - state.streak_count) : 0;
    const todaySenders = state.today_day === todayStr ? state.today_senders : [];
    const requiredTodaySenders = opts.targetType === 'dm' ? 2 : 3;
    const todayCompleted =
      state.last_completed_day === todayStr && todaySenders.length >= requiredTodaySenders;
    const canRestore = state.broken_streak >= STREAK_UNLOCK_DAYS && !isActive;
    const restoreUsed = Math.max(0, Math.min(STREAK_MONTHLY_RESTORE_LIMIT, opts.monthlyRestoreUsed));
    const restoreRemaining = Math.max(0, STREAK_MONTHLY_RESTORE_LIMIT - restoreUsed);

    let petStage: 'egg' | 'hatch' | 'spark' | 'scarf' | 'aura' | 'royal' | 'broken' = 'egg';
    let petMood: 'happy' | 'waiting' | 'broken' | 'sleeping' = 'sleeping';
    if (isActive) {
      if (state.streak_count >= 200) petStage = 'royal';
      else if (state.streak_count >= 50) petStage = 'aura';
      else if (state.streak_count >= 14) petStage = 'scarf';
      else if (state.streak_count >= 3) petStage = 'spark';
      else petStage = 'hatch';
      petMood = todayCompleted ? 'happy' : 'waiting';
    } else if (canRestore) {
      petStage = 'broken';
      petMood = 'broken';
    }

    return {
      room_key: state.room_key,
      target_type: opts.targetType,
      target_id: opts.targetId,
      streak_count: state.streak_count,
      display_streak: displayStreak,
      is_active: isActive,
      days_until_unlock: daysUntilUnlock,
      best_streak: Math.max(state.best_streak, state.streak_count),
      last_completed_day: state.last_completed_day,
      today_day: todayStr,
      today_completed: todayCompleted,
      today_senders: todaySenders,
      required_today_senders: requiredTodaySenders,
      i_sent_today: todaySenders.includes(opts.viewerId),
      peer_sent_today: opts.peerId ? todaySenders.includes(opts.peerId) : undefined,
      can_restore: canRestore,
      broken_streak: canRestore ? state.broken_streak : 0,
      broken_at_day: canRestore ? state.broken_at_day : null,
      monthly_restore_limit: STREAK_MONTHLY_RESTORE_LIMIT,
      monthly_restore_used: restoreUsed,
      monthly_restore_remaining: restoreRemaining,
      reward_200_claimed: state.reward_200_claimed,
      reward_200_just_unlocked: Boolean(opts.justUnlocked200),
      milestone_unlocked: opts.milestoneUnlocked ?? null,
      pet_stage: petStage,
      pet_name: state.pet_name || 'Mochi-Bi',
      pet_mood: petMood,
      pet_pats: state.pet_pats || 0,
      updated_at: state.updated_at,
    };
  }

  async function loadRoomStreakState(
    sb: SupabaseClient,
    roomKey: string,
    targetType: 'dm' | 'group'
  ): Promise<StoredStreakState> {
    const { data: row } = await sb
      .from('notifications')
      .select('message')
      .eq('type', 'chat_streak')
      .eq('title', roomKey)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!row || typeof row.message !== 'string') {
      return createEmptyStreakState(roomKey, targetType);
    }
    try {
      return normalizeStoredStreakState(JSON.parse(row.message), roomKey, targetType);
    } catch {
      return createEmptyStreakState(roomKey, targetType);
    }
  }

  async function loadRoomStreaksMap(
    sb: SupabaseClient,
    roomKeys: string[]
  ): Promise<Map<string, StoredStreakState>> {
    const map = new Map<string, StoredStreakState>();
    const uniqueKeys = Array.from(new Set(roomKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) return map;

    const { data: rows } = await sb
      .from('notifications')
      .select('title, message, created_at')
      .eq('type', 'chat_streak')
      .in('title', uniqueKeys)
      .order('created_at', { ascending: false });

    for (const r of rows || []) {
      const rk = String(r.title || '').trim();
      if (!rk || map.has(rk) || typeof r.message !== 'string') continue;
      const targetType: 'dm' | 'group' = rk.startsWith('group:') ? 'group' : 'dm';
      try {
        map.set(rk, normalizeStoredStreakState(JSON.parse(r.message), rk, targetType));
      } catch {
        // ignore invalid json
      }
    }
    return map;
  }

  async function saveRoomStreakState(
    sb: SupabaseClient,
    actorId: string,
    state: StoredStreakState
  ): Promise<void> {
    const payload: StoredStreakState = {
      ...state,
      updated_at: new Date().toISOString(),
    };
    await sb.from('notifications').delete().eq('type', 'chat_streak').eq('title', payload.room_key);
    const { error } = await sb.from('notifications').insert({
      user_id: null,
      to_player_id: null,
      from_player_id: actorId,
      type: 'chat_streak',
      title: payload.room_key,
      message: JSON.stringify(payload),
      post_id: null,
      is_read: true,
    });
    if (error) {
      console.warn('[chat_streak save warning]', error.message);
    }
  }

  async function getMonthlyRestoreUsed(
    sb: SupabaseClient,
    playerId: string,
    monthKey = getWibMonthKey()
  ): Promise<number> {
    const { data: rows } = await sb
      .from('notifications')
      .select('message')
      .eq('type', 'streak_restore_quota')
      .eq('from_player_id', playerId)
      .eq('title', monthKey)
      .order('created_at', { ascending: false })
      .limit(1);

    const raw = rows?.[0]?.message;
    if (!raw) return 0;
    try {
      const parsed = JSON.parse(raw);
      return Math.max(0, Math.trunc(Number(parsed?.used || 0)));
    } catch {
      const num = Number(raw);
      return Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : 0;
    }
  }

  async function setMonthlyRestoreUsed(
    sb: SupabaseClient,
    playerId: string,
    used: number,
    monthKey = getWibMonthKey()
  ): Promise<void> {
    await sb
      .from('notifications')
      .delete()
      .eq('type', 'streak_restore_quota')
      .eq('from_player_id', playerId)
      .eq('title', monthKey);

    await sb.from('notifications').insert({
      user_id: null,
      to_player_id: null,
      from_player_id: playerId,
      type: 'streak_restore_quota',
      title: monthKey,
      message: JSON.stringify({ used, month: monthKey, updated_at: new Date().toISOString() }),
      post_id: null,
      is_read: true,
    });
  }

  async function award200StreakCoins(
    sb: SupabaseClient,
    opts: {
      targetType: 'dm' | 'group';
      targetId: string;
      participantIds: string[];
      streakCount: number;
    }
  ) {
    const uniqueIds = Array.from(new Set(opts.participantIds.filter(isUuid)));
    if (uniqueIds.length === 0) return;

    const { data: playerRows } = await sb.from('players').select('*').in('id', uniqueIds);
    const label =
      opts.targetType === 'dm'
        ? `🎉 Streak Chat Pribadi ${opts.streakCount} Hari! +${STREAK_REWARD_COINS} Coin`
        : `🎉 Streak Grup ${opts.streakCount} Hari! +${STREAK_REWARD_COINS} Coin`;

    await Promise.allSettled(
      (playerRows || []).map(async (pRow: any) => {
        const currentCoins = Number(pRow.coins ?? pRow.balance ?? 0);
        const isOwnerAcc = isUnlimitedOwner(pRow);
        const nextCoins = isOwnerAcc ? OWNER_COINS : currentCoins + STREAK_REWARD_COINS;

        const updatedPlayer = await updatePlayerCoinsAndBalance(sb, pRow.id, nextCoins);
        await recordTransferTransaction(sb, {
          senderId: pRow.id,
          recipientId: pRow.id,
          amount: STREAK_REWARD_COINS,
          senderUsername: pRow.username || 'system',
          recipientUsername: pRow.username || 'player',
          txType: 'streak_reward',
          note: `${opts.targetType === 'dm' ? 'DM' : 'Grup'} ${opts.streakCount} Streak`,
        });

        const notif = await insertNotificationSafe(sb, {
          toPlayerId: pRow.id,
          fromPlayerId: pRow.id,
          type: 'transfer',
          title: 'Bonus 200 Streak!',
          message: label,
        });

        const notifId = notif?.id || crypto.randomUUID();
        const normalizedUpdated = attachPresenceToPlayer(normalizePlayer(updatedPlayer || pRow), pRow);
        broadcastToPlayer(pRow.id, 'coin:transfer_received', {
          notification_id: notifId,
          amount: STREAK_REWARD_COINS,
          new_coins: nextCoins,
          title: 'Bonus 200 Streak!',
          message: label,
          from_player: compactPlayerForClient(normalizedUpdated),
        });
        if (notif) {
          broadcastToPlayer(pRow.id, 'notification:new', {
            ...notif,
            from_player: compactPlayerForClient(normalizedUpdated),
          });
        }
        broadcastToPlayer(pRow.id, 'player:updated', {
          player: compactPlayerForClient(normalizedUpdated, { includePrivate: true }),
        });
      })
    );
  }

  async function broadcastStreakToParticipants(
    sb: SupabaseClient,
    state: StoredStreakState,
    opts: {
      targetType: 'dm' | 'group';
      targetId: string;
      participantIds: string[];
      justUnlocked200?: boolean;
      milestoneUnlocked?: number | null;
      petPattedBy?: string | null;
      petPattedByName?: string | null;
    }
  ) {
    const uniqueIds = Array.from(new Set(opts.participantIds.filter(isUuid)));
    await Promise.allSettled(
      uniqueIds.map(async (pid) => {
        const used = await getMonthlyRestoreUsed(sb, pid);
        const otherPeerId =
          opts.targetType === 'dm' ? uniqueIds.find((id) => id !== pid) || opts.targetId : undefined;
        const streakView = buildClientStreakInfo(state, {
          targetType: opts.targetType,
          targetId: opts.targetType === 'dm' ? otherPeerId || opts.targetId : opts.targetId,
          viewerId: pid,
          peerId: otherPeerId,
          monthlyRestoreUsed: used,
          justUnlocked200: opts.justUnlocked200,
          milestoneUnlocked: opts.milestoneUnlocked ?? null,
        });
        broadcastToPlayer(pid, 'chat:streak_updated', {
          roomKey: state.room_key,
          target_type: opts.targetType,
          target_id: opts.targetType === 'dm' ? otherPeerId || opts.targetId : opts.targetId,
          streak: streakView,
          pet_patted_by: opts.petPattedBy || null,
          pet_patted_by_name: opts.petPattedByName || null,
        });
      })
    );
  }

  async function recordChatStreakActivity(
    sb: SupabaseClient,
    opts: {
      targetType: 'dm' | 'group';
      targetId: string;
      senderId: string;
      participantIds: string[];
    }
  ) {
    const uniqueParticipants = Array.from(new Set(opts.participantIds.filter(isUuid)));
    const roomKey =
      opts.targetType === 'group'
        ? `group:${opts.targetId}`
        : `dm:${uniqueParticipants.slice().sort().join(':')}`;

    return withRoomStreakLock(roomKey, async () => {
      const todayStr = getWibDateKey();
      const yesterdayStr = shiftYmdDays(todayStr, -1);
      const rawLoaded = await loadRoomStreakState(sb, roomKey, opts.targetType);
      const state = rollStreakExpiration(rawLoaded, todayStr);

      if (state.today_day !== todayStr) {
        state.today_day = todayStr;
        state.today_senders = [];
      }
      if (!state.today_senders.includes(opts.senderId)) {
        state.today_senders.push(opts.senderId);
      }

      const dmCompleted =
        opts.targetType === 'dm' && state.today_senders.length >= 2;
      const groupReqCount = 3;
      const groupCompleted =
        opts.targetType === 'group' && state.today_senders.length >= groupReqCount;

      let justUnlocked200 = false;
      let milestoneUnlocked: number | null = null;
      if ((dmCompleted || groupCompleted) && state.last_completed_day !== todayStr) {
        if (state.last_completed_day === yesterdayStr) {
          state.streak_count = Math.max(1, state.streak_count + 1);
        } else {
          state.streak_count = 1;
          state.reward_200_claimed = false;
          state.broken_streak = 0;
          state.broken_at_day = null;
        }
        state.last_completed_day = todayStr;
        state.best_streak = Math.max(state.best_streak, state.streak_count);
        if (state.streak_count >= STREAK_UNLOCK_DAYS) {
          state.broken_streak = 0;
          state.broken_at_day = null;
        }
        if (state.streak_count >= 10 && state.streak_count % 10 === 0) {
          milestoneUnlocked = state.streak_count;
        }
        if (state.streak_count >= STREAK_REWARD_TARGET && !state.reward_200_claimed) {
          state.reward_200_claimed = true;
          justUnlocked200 = true;
        }
      }

      await saveRoomStreakState(sb, opts.senderId, state);

      if (justUnlocked200) {
        await award200StreakCoins(sb, {
          targetType: opts.targetType,
          targetId: opts.targetId,
          participantIds: uniqueParticipants,
          streakCount: state.streak_count,
        });
      }

      await broadcastStreakToParticipants(sb, state, {
        targetType: opts.targetType,
        targetId: opts.targetId,
        participantIds: uniqueParticipants,
        justUnlocked200,
        milestoneUnlocked,
      });

      const senderUsed = await getMonthlyRestoreUsed(sb, opts.senderId);
      const otherPeerId =
        opts.targetType === 'dm'
          ? uniqueParticipants.find((id) => id !== opts.senderId) || opts.targetId
          : undefined;
      return buildClientStreakInfo(state, {
        targetType: opts.targetType,
        targetId: opts.targetId,
        viewerId: opts.senderId,
        peerId: otherPeerId,
        monthlyRestoreUsed: senderUsed,
        justUnlocked200,
        milestoneUnlocked,
      });
    });
  }

  // Restore broken chat streak (5 free restores per user per month)
  app.post('/api/chat/streak/restore', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType = req.body?.target_type === 'group' ? 'group' : req.body?.target_type === 'dm' ? 'dm' : null;
      const targetId = typeof req.body?.target_id === 'string' ? req.body.target_id.trim() : '';
      if (!targetType || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }

      let participantIds: string[] = [];
      if (targetType === 'group') {
        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', targetId);
        participantIds = Array.from(new Set((memberRows || []).map((m: any) => String(m.player_id)).filter(isUuid)));
        if (!participantIds.includes(me.id)) {
          return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });
        }
      } else {
        const { data: peer } = await sb.from('players').select('id').eq('id', targetId).maybeSingle();
        if (!peer) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
        participantIds = Array.from(new Set([me.id, targetId]));
      }

      const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
      const result = await withRoomStreakLock(roomKey, async () => {
        const monthKey = getWibMonthKey();
        const used = await getMonthlyRestoreUsed(sb, me.id, monthKey);
        if (used >= STREAK_MONTHLY_RESTORE_LIMIT) {
          throw Object.assign(new Error('Jatah pemulihan api gratis bulan ini (5x) sudah habis.'), { status: 400 });
        }

        const todayStr = getWibDateKey();
        const yesterdayStr = shiftYmdDays(todayStr, -1);
        const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType), todayStr);
        if (state.streak_count >= STREAK_UNLOCK_DAYS || state.broken_streak < STREAK_UNLOCK_DAYS) {
          throw Object.assign(new Error('Api streak tidak sedang padam atau sudah melewati batas pemulihan.'), { status: 400 });
        }

        const requiredSenders = targetType === 'dm' ? 2 : 3;
        const todayAlreadyMet =
          state.today_day === todayStr && state.today_senders.length >= requiredSenders;
        const restoredCount = state.broken_streak + (todayAlreadyMet ? 1 : 0);
        state.streak_count = Math.max(STREAK_UNLOCK_DAYS, restoredCount);
        state.best_streak = Math.max(state.best_streak, state.streak_count);
        state.last_completed_day = todayAlreadyMet ? todayStr : yesterdayStr;
        state.broken_streak = 0;
        state.broken_at_day = null;

        let justUnlocked200 = false;
        let milestoneUnlocked: number | null = null;
        if (todayAlreadyMet && state.streak_count >= 10 && state.streak_count % 10 === 0) {
          milestoneUnlocked = state.streak_count;
        }
        if (state.streak_count >= STREAK_REWARD_TARGET && !state.reward_200_claimed) {
          state.reward_200_claimed = true;
          justUnlocked200 = true;
        }

        const nextUsed = used + 1;
        await setMonthlyRestoreUsed(sb, me.id, nextUsed, monthKey);
        await saveRoomStreakState(sb, me.id, state);

        if (justUnlocked200) {
          await award200StreakCoins(sb, {
            targetType,
            targetId,
            participantIds,
            streakCount: state.streak_count,
          });
        }

        await broadcastStreakToParticipants(sb, state, {
          targetType,
          targetId,
          participantIds,
          justUnlocked200,
          milestoneUnlocked,
        });

        const peerId = targetType === 'dm' ? targetId : undefined;
        return buildClientStreakInfo(state, {
          targetType,
          targetId,
          viewerId: me.id,
          peerId,
          monthlyRestoreUsed: nextUsed,
          justUnlocked200,
          milestoneUnlocked,
        });
      });

      return res.json({ ok: true, streak: result });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal memulihkan api streak' });
    }
  });

  // Pat / interact with DM Streak Pet (syncs real-time hearts between both phones)
  app.post('/api/chat/streak/pat', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType = req.body?.target_type === 'group' ? 'group' : 'dm';
      const targetId = typeof req.body?.target_id === 'string' ? req.body.target_id.trim() : '';
      if (!isUuid(targetId)) return res.status(400).json({ error: 'Target tidak valid' });

      let participantIds: string[] = [me.id, targetId];
      if (targetType === 'group') {
        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', targetId);
        participantIds = Array.from(new Set((memberRows || []).map((m: any) => String(m.player_id)).filter(isUuid)));
        if (!participantIds.includes(me.id)) {
          return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });
        }
      }

      const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
      const streakView = await withRoomStreakLock(roomKey, async () => {
        const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType));
        state.pet_pats = (state.pet_pats || 0) + 1;
        await saveRoomStreakState(sb, me.id, state);
        await broadcastStreakToParticipants(sb, state, {
          targetType,
          targetId,
          participantIds,
          petPattedBy: me.id,
          petPattedByName: me.name || me.username,
        });
        const used = await getMonthlyRestoreUsed(sb, me.id);
        return buildClientStreakInfo(state, {
          targetType,
          targetId,
          viewerId: me.id,
          peerId: targetType === 'dm' ? targetId : undefined,
          monthlyRestoreUsed: used,
        });
      });

      return res.json({ ok: true, streak: streakView });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menyapa pet streak' });
    }
  });

  // Rename DM or Group Streak Pet (syncs real-time to both DM users or all group members)
  app.post('/api/chat/streak/rename', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType = req.body?.target_type === 'group' ? 'group' : req.body?.target_type === 'dm' ? 'dm' : null;
      const targetId = typeof req.body?.target_id === 'string' ? req.body.target_id.trim() : '';
      const rawName = typeof req.body?.pet_name === 'string' ? req.body.pet_name.replace(/\s+/g, ' ').trim() : '';
      const cleanName = rawName.slice(0, 24);
      if (!targetType || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }
      if (!cleanName) {
        return res.status(400).json({ error: 'Nama streak wajib diisi' });
      }

      let participantIds: string[] = [me.id, targetId];
      if (targetType === 'group') {
        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', targetId);
        participantIds = Array.from(new Set((memberRows || []).map((m: any) => String(m.player_id)).filter(isUuid)));
        if (!participantIds.includes(me.id)) {
          return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });
        }
      } else {
        const { data: peer } = await sb.from('players').select('id').eq('id', targetId).maybeSingle();
        if (!peer) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
        participantIds = Array.from(new Set([me.id, targetId]));
      }

      const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
      const streakView = await withRoomStreakLock(roomKey, async () => {
        const state = rollStreakExpiration(await loadRoomStreakState(sb, roomKey, targetType));
        if (state.streak_count < STREAK_UNLOCK_DAYS && state.broken_streak < STREAK_UNLOCK_DAYS) {
          throw Object.assign(new Error('Streak belum aktif untuk dinamai.'), { status: 400 });
        }
        state.pet_name = cleanName;
        await saveRoomStreakState(sb, me.id, state);
        await broadcastStreakToParticipants(sb, state, {
          targetType,
          targetId,
          participantIds,
        });
        const used = await getMonthlyRestoreUsed(sb, me.id);
        return buildClientStreakInfo(state, {
          targetType,
          targetId,
          viewerId: me.id,
          peerId: targetType === 'dm' ? targetId : undefined,
          monthlyRestoreUsed: used,
        });
      });

      return res.json({ ok: true, streak: streakView });
    } catch (err: any) {
      return res.status(err?.status || 500).json({ error: err?.message || 'Gagal menamai streak' });
    }
  });

  function sanitizeChatAppearanceInput(raw: any) {
    const rawWallpaper = typeof raw?.wallpaperId === 'string' ? raw.wallpaperId.trim() : '';
    const customWallpaperUrl = sanitizeUrl(raw?.customWallpaperUrl);
    const wallpaperDim = typeof raw?.wallpaperDim === 'boolean' ? raw.wallpaperDim : true;

    const wallpaperId =
      !customWallpaperUrl && rawWallpaper && ALLOWED_CHAT_WALLPAPER_IDS.has(rawWallpaper)
        ? rawWallpaper
        : null;

    // Tema warna chat bersifat personal (lokal per user); hanya wallpaper yang disinkronkan
    return {
      chatThemeId: null,
      wallpaperId,
      customWallpaperUrl,
      wallpaperDim,
    };
  }

  async function loadRoomChatAppearance(sb: SupabaseClient, roomKey: string) {
    const { data: row } = await sb
      .from('notifications')
      .select('message, from_player_id, created_at')
      .eq('type', 'chat_appearance')
      .eq('title', roomKey)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!row || typeof row.message !== 'string') return null;
    try {
      const parsed = JSON.parse(row.message);
      return sanitizeChatAppearanceInput(parsed);
    } catch {
      return null;
    }
  }

  // Get shared chat theme & wallpaper for a DM or Group
  app.get('/api/chat/appearance', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const targetType = String(req.query.target_type || '').trim() as 'dm' | 'group';
      const targetId = String(req.query.target_id || '').trim();
      if ((targetType !== 'dm' && targetType !== 'group') || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }

      if (targetType === 'group') {
        const { data: membership } = await sb
          .from('group_members')
          .select('id')
          .eq('group_id', targetId)
          .eq('player_id', me.id)
          .maybeSingle();
        if (!membership) return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });
      } else {
        const { data: peer } = await sb.from('players').select('id').eq('id', targetId).maybeSingle();
        if (!peer) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }

      const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
      const appearance = await loadRoomChatAppearance(sb, roomKey);
      return res.json({ appearance, roomKey });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal memuat tampilan obrolan' });
    }
  });

  // Update & broadcast shared chat theme & wallpaper for a DM or Group
  app.put('/api/chat/appearance', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      if ((me as any).is_guest) {
        return res.status(401).json({ error: 'Silakan login terlebih dahulu' });
      }

      const targetType = String(req.body?.target_type || '').trim() as 'dm' | 'group';
      const targetId = String(req.body?.target_id || '').trim();
      if ((targetType !== 'dm' && targetType !== 'group') || !isUuid(targetId)) {
        return res.status(400).json({ error: 'Target obrolan tidak valid' });
      }

      let recipientIds: string[] = [];
      if (targetType === 'group') {
        const { data: membership } = await sb
          .from('group_members')
          .select('id')
          .eq('group_id', targetId)
          .eq('player_id', me.id)
          .maybeSingle();
        if (!membership) return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });

        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', targetId);
        recipientIds = Array.from(
          new Set([me.id, ...(memberRows || []).map((m: any) => String(m.player_id)).filter(Boolean)])
        );
      } else {
        const { data: peer } = await sb.from('players').select('id').eq('id', targetId).maybeSingle();
        if (!peer) return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(targetId)) {
          return res.status(403).json({ error: 'Tidak dapat mengubah tema obrolan yang diblokir' });
        }
        recipientIds = Array.from(new Set([me.id, targetId]));
      }

      const appearance = sanitizeChatAppearanceInput(req.body);
      const roomKey = resolveRoomAppearanceKey(me.id, targetType, targetId);
      const isDefaultReset =
        !appearance.chatThemeId && !appearance.wallpaperId && !appearance.customWallpaperUrl;

      await sb
        .from('notifications')
        .delete()
        .eq('type', 'chat_appearance')
        .eq('title', roomKey);

      const savedPayload = {
        ...appearance,
        updatedBy: me.id,
        updatedAt: new Date().toISOString(),
      };

      const { error: insertErr } = await sb.from('notifications').insert({
        user_id: null,
        to_player_id: null,
        from_player_id: me.id,
        type: 'chat_appearance',
        title: roomKey,
        message: JSON.stringify(savedPayload),
        post_id: null,
        is_read: true,
      });
      if (insertErr) throw insertErr;

      const wsPayload = {
        roomKey,
        target_type: targetType,
        target_id: targetId,
        appearance,
        is_reset: isDefaultReset,
        updated_by: compactPlayerForClient(me),
      };
      for (const pid of recipientIds) {
        broadcastToPlayer(pid, 'chat:appearance', wsPayload);
      }

      return res.json({ ok: true, roomKey, appearance });
    } catch (err: any) {
      if (err?.status === 401) return res.status(401).json({ error: err.message });
      return res.status(500).json({ error: err?.message || 'Gagal menyinkronkan tema obrolan' });
    }
  });

  // Create group
  app.post('/api/chat/groups', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const avatarUrl = sanitizeUrl(req.body?.avatar_url);
      const memberIds: string[] = Array.isArray(req.body?.member_ids)
        ? req.body.member_ids.filter((id: unknown): id is string => isUuid(id))
        : [];

      if (!name) return res.status(400).json({ error: 'Nama grup wajib diisi' });

      const { data: group, error } = await sb
        .from('chat_groups')
        .insert({
          name: name.slice(0, 60),
          avatar_url: avatarUrl,
          created_by: me.id,
        })
        .select('*')
        .single();
      if (error) throw error;

      const uniqueMembers = Array.from(new Set([me.id, ...memberIds]));
      await sb.from('group_members').upsert(
        uniqueMembers.map((pid) => ({ group_id: group.id, player_id: pid })),
        { onConflict: 'group_id,player_id' }
      );

      const playersMap = await getPlayersMap(sb, uniqueMembers);
      return res.status(201).json({ group: { ...group, members: Array.from(playersMap.values()) } });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal membuat grup' });
    }
  });

  // Add member to group
  app.post('/api/chat/groups/:groupId/members', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const groupId = req.params.groupId;
      const targetPlayerId = req.body?.player_id;
      if (!isUuid(groupId) || !isUuid(targetPlayerId)) {
        return res.status(400).json({ error: 'Parameter tidak valid' });
      }
      const { data: membership } = await sb
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('player_id', me.id)
        .maybeSingle();
      if (!membership) return res.status(403).json({ error: 'Akses ditolak' });

      const { error } = await sb
        .from('group_members')
        .upsert({ group_id: groupId, player_id: targetPlayerId }, { onConflict: 'group_id,player_id' });
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menambah anggota' });
    }
  });

  // Leave group (and clean up empty group)
  app.delete('/api/chat/groups/:groupId/leave', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const groupId = req.params.groupId;
      if (!isUuid(groupId)) return res.status(400).json({ error: 'ID grup tidak valid' });

      await sb.from('group_members').delete().eq('group_id', groupId).eq('player_id', me.id);
      const { data: remaining } = await sb
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .limit(1);
      if (!remaining || remaining.length === 0) {
        await sb.from('messages').delete().eq('group_id', groupId);
        await sb.from('chat_groups').delete().eq('id', groupId);
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal keluar grup' });
    }
  });

  // Send message (DM or Group)
  app.post('/api/chat/messages', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const receiverId = isUuid(req.body?.receiver_id) ? req.body.receiver_id : null;
      const groupId = isUuid(req.body?.group_id) ? req.body.group_id : null;
      const replyToId = isUuid(req.body?.reply_to_id) ? req.body.reply_to_id : null;
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : null;
      const mediaUrl = sanitizeUrl(req.body?.media_url);
      const allowedChatMediaTypes = new Set(['text', 'image', 'video', 'audio', 'sticker']);
      const rawMediaType = typeof req.body?.media_type === 'string' ? req.body.media_type.trim() : '';
      const mediaType = allowedChatMediaTypes.has(rawMediaType)
        ? rawMediaType
        : mediaUrl
          ? /^data:audio\/|\.(mp3|m4a|wav|ogg|webm|aac|flac)(\?|$)/i.test(mediaUrl)
            ? 'audio'
            : /\.(mp4|mov|m4v)(\?|$)/i.test(mediaUrl)
              ? 'video'
              : 'image'
          : 'text';

      if (!receiverId && !groupId) {
        return res.status(400).json({ error: 'Tujuan pesan wajib diisi' });
      }
      if (!text && !mediaUrl) {
        return res.status(400).json({ error: 'Pesan tidak boleh kosong' });
      }

      if (receiverId) {
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(receiverId)) {
          return res.status(403).json({ error: 'Tidak dapat mengirim pesan ke pengguna yang diblokir' });
        }
      } else if (groupId) {
        const { data: membership } = await sb
          .from('group_members')
          .select('id')
          .eq('group_id', groupId)
          .eq('player_id', me.id)
          .maybeSingle();
        if (!membership) {
          return res.status(403).json({ error: 'Kamu bukan anggota grup ini' });
        }
      }

      const { data: inserted, error } = await sb
        .from('messages')
        .insert({
          sender_id: me.id,
          receiver_id: groupId ? null : receiverId,
          group_id: groupId,
          reply_to_id: replyToId,
          text: text || null,
          media_url: mediaUrl,
          media_type: mediaType,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false,
        })
        .select('*')
        .single();
      if (error) throw error;

      const [hydrated] = await hydrateMessages(sb, [inserted], me.id);

      let participantIds: string[] = [];
      if (receiverId) {
        participantIds = Array.from(new Set([me.id, receiverId]));
        broadcastToPlayer(receiverId, 'message:new', hydrated);
        broadcastToPlayer(me.id, 'message:new', hydrated);
      } else if (groupId) {
        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', groupId);
        participantIds = Array.from(
          new Set((memberRows || []).map((m: any) => String(m.player_id)).filter(isUuid))
        );
        for (const pid of participantIds) {
          broadcastToPlayer(pid, 'message:new', hydrated);
        }
      }

      let updatedStreak: any = null;
      try {
        if (receiverId) {
          updatedStreak = await recordChatStreakActivity(sb, {
            targetType: 'dm',
            targetId: receiverId,
            senderId: me.id,
            participantIds,
          });
        } else if (groupId) {
          updatedStreak = await recordChatStreakActivity(sb, {
            targetType: 'group',
            targetId: groupId,
            senderId: me.id,
            participantIds,
          });
        }
      } catch (streakErr) {
        console.warn('[chat streak record warning]', streakErr);
      }

      return res.status(201).json({ message: hydrated, streak: updatedStreak });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal mengirim pesan' });
    }
  });

  // React to message (supports multi-user grouped reactions stored cleanly)
  app.post('/api/chat/messages/:id/react', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const msgId = req.params.id;
      const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim().slice(0, 16) : null;
      if (!isUuid(msgId)) return res.status(400).json({ error: 'ID tidak valid' });

      const { data: existingReacts } = await sb
        .from('notifications')
        .select('id, message')
        .eq('type', 'msg_react')
        .eq('title', msgId)
        .eq('from_player_id', me.id);

      const hadSame = (existingReacts || []).some((r: any) => r.message === emoji);
      await sb
        .from('notifications')
        .delete()
        .eq('type', 'msg_react')
        .eq('title', msgId)
        .eq('from_player_id', me.id);

      if (emoji && !hadSame) {
        await sb.from('notifications').insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'msg_react',
          title: msgId,
          message: emoji,
          post_id: null,
          is_read: true,
        });
      }

      const { data: latestReact } = await sb
        .from('notifications')
        .select('message, from_player_id')
        .eq('type', 'msg_react')
        .eq('title', msgId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: updated, error } = await sb
        .from('messages')
        .update({
          react_emoji: latestReact?.message || null,
          react_by: latestReact?.from_player_id || null,
        })
        .eq('id', msgId)
        .select('*')
        .single();
      if (error) throw error;

      const [hydrated] = await hydrateMessages(sb, [updated], me.id);
      if (updated.receiver_id) {
        broadcastToPlayer(updated.receiver_id, 'message:updated', hydrated);
        broadcastToPlayer(updated.sender_id, 'message:updated', hydrated);
      } else if (updated.group_id) {
        const { data: memberRows } = await sb
          .from('group_members')
          .select('player_id')
          .eq('group_id', updated.group_id);
        for (const m of memberRows || []) {
          broadcastToPlayer(m.player_id, 'message:updated', hydrated);
        }
      }
      return res.json({ message: hydrated });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal react pesan' });
    }
  });

  // Mark single DM thread as read (called when receiving live msg in open chat)
  app.post('/api/chat/dm/:peerId/read', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const peerId = req.params.peerId;
      if (!isUuid(peerId)) return res.status(400).json({ error: 'ID tidak valid' });
      const readAt = new Date().toISOString();
      const { data: updated } = await sb
        .from('messages')
        .update({ is_read: true, read_at: readAt })
        .eq('sender_id', peerId)
        .eq('receiver_id', me.id)
        .is('group_id', null)
        .eq('is_read', false)
        .select('id');
      if (updated && updated.length > 0) {
        broadcastToPlayer(peerId, 'chat:read', {
          reader_id: me.id,
          peer_id: me.id,
          read_at: readAt,
          message_ids: updated.map((u) => u.id),
        });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal update status baca' });
    }
  });

  // Delete message (for me or hard-delete for everyone with no placeholder left behind)
  app.delete('/api/chat/messages/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const msgId = req.params.id;
      const scope = req.query.scope === 'all' ? 'all' : 'me';
      if (!isUuid(msgId)) return res.status(400).json({ error: 'ID tidak valid' });

      const { data: existing } = await sb.from('messages').select('*').eq('id', msgId).maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Pesan tidak ditemukan' });

      if (scope === 'all') {
        if (existing.sender_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({ error: 'Hanya pengirim yang bisa menghapus untuk semua' });
        }
        await Promise.all([
          sb.from('messages').update({ reply_to_id: null }).eq('reply_to_id', msgId),
          sb.from('notifications').delete().eq('type', 'msg_react').eq('title', msgId),
        ]);
        const { error: delErr } = await sb.from('messages').delete().eq('id', msgId);
        if (delErr) {
          await sb.from('messages').update({ is_deleted_for_all: true }).eq('id', msgId);
        }

        const deletedPayload = {
          id: msgId,
          sender_id: existing.sender_id,
          receiver_id: existing.receiver_id,
          group_id: existing.group_id,
        };
        if (existing.receiver_id) {
          broadcastToPlayer(existing.receiver_id, 'message:deleted', deletedPayload);
          broadcastToPlayer(existing.sender_id, 'message:deleted', deletedPayload);
        } else if (existing.group_id) {
          const { data: memberRows } = await sb
            .from('group_members')
            .select('player_id')
            .eq('group_id', existing.group_id);
          for (const m of memberRows || []) {
            broadcastToPlayer(m.player_id, 'message:deleted', deletedPayload);
          }
        }
        return res.json({ ok: true, deletedForAllId: msgId });
      } else {
        const currentDeleted: string[] = Array.isArray(existing.deleted_for_user_ids)
          ? existing.deleted_for_user_ids
          : [];
        if (!currentDeleted.includes(me.id)) {
          currentDeleted.push(me.id);
        }
        const { error } = await sb
          .from('messages')
          .update({ deleted_for_user_ids: currentDeleted })
          .eq('id', msgId);
        if (error) throw error;
        return res.json({ ok: true, deletedForMeId: msgId });
      }
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menghapus pesan' });
    }
  });

  // Notifications (supports both user_id & to_player_id + title & message columns; excludes internal records)
  const INTERNAL_NOTIF_TYPES = new Set([
    'post_view',
    'post_pin',
    'post_meta',
    'story_meta',
    'player_song',
    'catalog_item_state',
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
  const INTERNAL_NOTIF_FILTER =
    'type.is.null,type.not.in.(post_view,post_pin,post_meta,story_meta,player_song,catalog_item_state,chat_pin,chat_hidden,chat_appearance,chat_streak,streak_restore_quota,border_drop_meta,gift_drop_meta,gift_bag,gift_pin,gift_order,msg_react,presence_seen,presence_privacy,border_owned,nobar_room,nobar_msg,nobar_msg_react,sticker_global,sticker_user,sticker_saved,comment_meta)';

  app.get('/api/notifications', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      let { data: rows, error } = await sb
        .from('notifications')
        .select('*')
        .or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`)
        .or(INTERNAL_NOTIF_FILTER)
        .order('created_at', { ascending: false })
        .limit(40);
      if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
        const retry = await sb
          .from('notifications')
          .select('*')
          .eq('to_player_id', me.id)
          .or(INTERNAL_NOTIF_FILTER)
          .order('created_at', { ascending: false })
          .limit(40);
        rows = retry.data;
        error = retry.error;
      }
      if (error) throw error;

      const visibleRows = (rows || []).filter((n: any) => !INTERNAL_NOTIF_TYPES.has(String(n.type || '')));
      const fromIds = visibleRows.map((n: any) => n.from_player_id).filter(Boolean);
      const pMap = await getPlayersMap(sb, fromIds);
      const notifications = visibleRows.map((n: any) => {
        const fromP = n.from_player_id ? pMap.get(n.from_player_id) || null : null;
        if (n.type === 'gift_received' && String(n.message || '').includes('[GIVEAWAY_SELF]')) {
          const gid = resolveGiftIdFromRow(n);
          const gName = gid ? SERVER_GIFT_BY_ID.get(gid)?.name || gid : 'Gift';
          return {
            ...n,
            message: `Selamat! Gift "${gName}" masuk ke koleksi profil kamu.`,
            from_player: fromP ? compactPlayerForClient(fromP) : null,
          };
        }
        const { cleanMessage, note } = parseGiftNotificationMessage(n.message);
        const formattedMessage = note
          ? `${cleanMessage} — Catatan: "${note}"`
          : cleanMessage || n.message;
        return {
          ...n,
          message: formattedMessage,
          from_player: fromP ? compactPlayerForClient(fromP) : null,
        };
      });
      const unreadCount = notifications.filter((n: any) => !n.is_read).length;
      return res.json({ notifications, unreadCount });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat notifikasi' });
    }
  });

  app.post('/api/notifications/read-all', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const { error } = await sb
        .from('notifications')
        .update({ is_read: true })
        .or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`)
        .or(INTERNAL_NOTIF_FILTER)
        .eq('is_read', false);
      if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
        await sb
          .from('notifications')
          .update({ is_read: true })
          .eq('to_player_id', me.id)
          .or(INTERNAL_NOTIF_FILTER)
          .eq('is_read', false);
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menandai notifikasi' });
    }
  });

  app.post('/api/notifications/:id/read', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const notifId = req.params.id;
      if (!isUuid(notifId)) return res.status(400).json({ error: 'ID tidak valid' });
      const { error } = await sb
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notifId)
        .or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`);
      if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
        await sb
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notifId)
          .eq('to_player_id', me.id);
      }
      return res.json({ ok: true, id: notifId, is_read: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal menandai notifikasi' });
    }
  });

  // ==========================================
  // STORE: GIFTS CATALOG, BAG & LIVE GIFTING
  // ==========================================
  const SERVER_GIFT_CATALOG = [
    {
      id: 'love',
      name: 'Love',
      price_coins: 200,
      category: 'Romantis',
      accent_color: '#FF2D55',
      secondary_color: '#FF7EB6',
      glow_color: 'rgba(255, 45, 85, 0.42)',
      description: 'Hati cinta berdetak dengan kilau romantis',
    },
    {
      id: 'bunga',
      name: 'Buket Tulip Pink',
      price_coins: 250,
      category: 'Romantis',
      accent_color: '#F472B6',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 114, 182, 0.44)',
      description: 'Buket bunga tulip pink lucu dengan pita pastel',
    },
    {
      id: 'pita_pink',
      name: 'Pita Pink',
      price_coins: 250,
      category: 'Lucu',
      accent_color: '#EC4899',
      secondary_color: '#F9A8D4',
      glow_color: 'rgba(236, 72, 153, 0.4)',
      description: 'Pita satin pink manis berkilau mutiara',
    },
    {
      id: 'lolipop',
      name: 'Lolipop',
      price_coins: 300,
      category: 'Lucu',
      accent_color: '#F472B6',
      secondary_color: '#38BDF8',
      glow_color: 'rgba(244, 114, 182, 0.4)',
      description: 'Permen lolipop pelangi berputar manis',
    },
    {
      id: 'coklat',
      name: 'Coklat',
      price_coins: 350,
      category: 'Manis',
      accent_color: '#D97706',
      secondary_color: '#92400E',
      glow_color: 'rgba(217, 119, 6, 0.42)',
      description: 'Box coklat kotak kecil spesial penuh cinta',
    },
    {
      id: 'bola',
      name: 'Bola',
      price_coins: 400,
      category: 'Sport',
      accent_color: '#22C55E',
      secondary_color: '#E2E8F0',
      glow_color: 'rgba(34, 197, 94, 0.38)',
      description: 'Bola bintang berputar energik',
    },
    {
      id: 'tongkat_sihir',
      name: 'Tongkat Sihir',
      price_coins: 450,
      category: 'Lucu',
      accent_color: '#A855F7',
      secondary_color: '#FDE047',
      glow_color: 'rgba(168, 85, 247, 0.46)',
      description: 'Tongkat sihir ajaib berkilau bintang gemas',
    },
    {
      id: 'beruang_coklat',
      name: 'Beruang Coklat',
      price_coins: 500,
      category: 'Lucu',
      accent_color: '#C27838',
      secondary_color: '#FDE68A',
      glow_color: 'rgba(194, 120, 56, 0.42)',
      description: 'Boneka beruang coklat lucu melambaikan hati',
    },
    {
      id: 'beruang_pink',
      name: 'Beruang Pink',
      price_coins: 550,
      category: 'Lucu',
      accent_color: '#FB7185',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(251, 113, 133, 0.44)',
      description: 'Boneka beruang pink gemas penuh cinta',
    },
    {
      id: 'kue_ultah',
      name: 'Kue Ulang Tahun',
      price_coins: 650,
      category: 'Spesial',
      accent_color: '#F59E0B',
      secondary_color: '#F472B6',
      glow_color: 'rgba(245, 158, 11, 0.44)',
      description: 'Kue ulang tahun bertingkat dengan lilin menyala',
    },
    {
      id: 'gelang_cewe',
      name: 'Gelang Couple Cewe',
      price_coins: 700,
      category: 'Couple',
      accent_color: '#F472B6',
      secondary_color: '#FDE68A',
      glow_color: 'rgba(244, 114, 182, 0.44)',
      description: 'Gelang mutiara rose-gold dengan liontin hati',
    },
    {
      id: 'gelang_cowo',
      name: 'Gelang Couple Cowo',
      price_coins: 700,
      category: 'Couple',
      accent_color: '#38BDF8',
      secondary_color: '#6366F1',
      glow_color: 'rgba(56, 189, 248, 0.44)',
      description: 'Gelang rantai obsidian-biru dengan liontin mahkota',
    },
    {
      id: 'cincin_cewe',
      name: 'Cincin Couple Cewe',
      price_coins: 850,
      category: 'Couple',
      tag: 'Couple',
      accent_color: '#F472B6',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 114, 182, 0.48)',
      description: 'Cincin couple pink lucu bermahkota permata hati berkilau',
    },
    {
      id: 'cincin_cowo',
      name: 'Cincin Couple Cowo',
      price_coins: 850,
      category: 'Couple',
      tag: 'Couple',
      accent_color: '#38BDF8',
      secondary_color: '#1D4ED8',
      glow_color: 'rgba(56, 189, 248, 0.48)',
      description: 'Cincin couple biru keren bergaya sapphire armor berkilau',
    },
    {
      id: 'medali',
      name: 'Medali',
      price_coins: 800,
      category: 'Sultan',
      accent_color: '#FACC15',
      secondary_color: '#EF4444',
      glow_color: 'rgba(250, 204, 21, 0.45)',
      description: 'Medali juara emas 3D berkilau kehormatan',
    },
    {
      id: 'cincin',
      name: 'Cincin',
      price_coins: 900,
      category: 'Sultan',
      accent_color: '#67E8F9',
      secondary_color: '#A78BFA',
      glow_color: 'rgba(103, 232, 249, 0.46)',
      description: 'Cincin berlian mewah memancarkan cahaya',
    },
    {
      id: 'kotak_cincin',
      name: 'Kotak Cincin',
      price_coins: 950,
      category: 'Sultan',
      tag: 'Luxury',
      accent_color: '#F43F5E',
      secondary_color: '#67E8F9',
      glow_color: 'rgba(244, 63, 94, 0.48)',
      description: 'Kotak beludru terbuka berisi cincin berlian berkilau',
    },
    {
      id: 'mahkota',
      name: 'Mahkota',
      price_coins: 950,
      category: 'Sultan',
      accent_color: '#FFD60A',
      secondary_color: '#F97316',
      glow_color: 'rgba(255, 214, 10, 0.48)',
      description: 'Mahkota emas kerajaan bertatahkan permata',
    },
    {
      id: 'rocket',
      name: 'Rocket',
      price_coins: 1000,
      category: 'Sultan',
      accent_color: '#EF4444',
      secondary_color: '#38BDF8',
      glow_color: 'rgba(239, 68, 68, 0.48)',
      description: 'Roket luar angkasa meluncur dengan api menyala',
    },
    {
      id: 'kemerdekaan',
      name: 'Semarak Merdeka',
      price_coins: 450,
      category: 'Perayaan',
      tag: '17 Agustus',
      accent_color: '#EF4444',
      secondary_color: '#F8FAFC',
      glow_color: 'rgba(239, 68, 68, 0.44)',
      description: 'Bendera Merah Putih & keseruan lomba 17an meriah',
    },
    {
      id: 'lebaran',
      name: 'Ketupat Lebaran',
      price_coins: 500,
      category: 'Perayaan',
      tag: 'Idul Fitri',
      accent_color: '#22C55E',
      secondary_color: '#FACC15',
      glow_color: 'rgba(34, 197, 94, 0.42)',
      description: 'Ketupat janur hijau dan bulan sabit spesial Lebaran',
    },
    {
      id: 'natal',
      name: 'Pohon Natal',
      price_coins: 550,
      category: 'Perayaan',
      tag: 'Hari Natal',
      accent_color: '#16A34A',
      secondary_color: '#EF4444',
      glow_color: 'rgba(22, 163, 74, 0.44)',
      description: 'Pohon Natal bercahaya bintang dan kado meriah',
    },
    {
      id: 'valentine',
      name: 'Kado Valentine',
      price_coins: 600,
      category: 'Perayaan',
      tag: 'Kasih Sayang',
      accent_color: '#FB7185',
      secondary_color: '#F43F5E',
      glow_color: 'rgba(251, 113, 133, 0.46)',
      description: 'Buket bunga cantik & box coklat manis spesial Valentine',
    },
    {
      id: 'tahun_baru',
      name: 'Tahun Baru',
      price_coins: 750,
      category: 'Perayaan',
      tag: 'New Year',
      accent_color: '#F59E0B',
      secondary_color: '#38BDF8',
      glow_color: 'rgba(245, 158, 11, 0.46)',
      description: 'Ledakan kembang api emas & bintang meriah Tahun Baru',
    },
    {
      id: 'girlfriend_day',
      name: 'Girlfriend Day',
      price_coins: 850,
      category: 'Perayaan',
      tag: 'Girlfriend',
      accent_color: '#F472B6',
      secondary_color: '#FDA4AF',
      glow_color: 'rgba(244, 114, 182, 0.46)',
      description: 'Hadiah tiara cinta & pita pink manis Girlfriend Day',
    },
    {
      id: 'boyfriend_day',
      name: 'Boyfriend Day',
      price_coins: 850,
      category: 'Perayaan',
      tag: 'Boyfriend',
      accent_color: '#38BDF8',
      secondary_color: '#818CF8',
      glow_color: 'rgba(56, 189, 248, 0.46)',
      description: 'Kado jam elegan & mahkota biru spesial Boyfriend Day',
    },
    {
      id: 'spiderman',
      name: 'Spider-Man',
      price_coins: 800,
      category: 'Superhero',
      tag: 'Spider-Verse',
      accent_color: '#EF4444',
      secondary_color: '#3B82F6',
      glow_color: 'rgba(239, 68, 68, 0.48)',
      description: 'Topeng Spider-Man keren dengan jaring laba-laba bercahaya',
    },
    {
      id: 'ironman',
      name: 'Iron Man',
      price_coins: 900,
      category: 'Superhero',
      tag: 'Armor Tech',
      accent_color: '#FACC15',
      secondary_color: '#DC2626',
      glow_color: 'rgba(239, 68, 68, 0.48)',
      description: 'Helm Iron Man & reaktor energi biru menyala keren',
    },
    {
      id: 'batman',
      name: 'Batman',
      price_coins: 900,
      category: 'Superhero',
      tag: 'Dark Knight',
      accent_color: '#FACC15',
      secondary_color: '#94A3B8',
      glow_color: 'rgba(250, 204, 21, 0.44)',
      description: 'Lambang kelelawar Batman bersinar di langit malam',
    },
    {
      id: 'rockstar',
      name: 'Rockstar Guitar',
      price_coins: 950,
      category: 'Musik',
      tag: 'Rockstar',
      accent_color: '#EF4444',
      secondary_color: '#FACC15',
      glow_color: 'rgba(239, 68, 68, 0.48)',
      description: 'Gitar listrik Rockstar menyala dengan efek panggung & nada musik',
    },
    {
      id: 'rockstar_pink',
      name: 'Pink Rockstar Guitar',
      price_coins: 950,
      category: 'Cewe',
      tag: 'Pink Rockstar',
      accent_color: '#F472B6',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 114, 182, 0.5)',
      description: 'Gitar listrik pink lucu dengan pita, hati berkilau & nada musik',
    },
    {
      id: 'pink_keycap',
      name: 'Pinky Keycap',
      price_coins: 550,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 114, 182, 0.46)',
      description: 'Tombol keyboard mekanik pink pastel lucu dengan kilau hati',
    },
    {
      id: 'pastel_bouquet',
      name: 'Blossom Bouquet',
      price_coins: 700,
      category: 'Cewe',
      tag: '3D Cute Pink',
      accent_color: '#EC4899',
      secondary_color: '#FDE68A',
      glow_color: 'rgba(236, 72, 153, 0.52)',
      description: 'Buket bunga 3D rimbun pastel pink dengan pita satin & kelopak melayang',
    },
    {
      id: 'pink_locket',
      name: 'Sweetheart Locket',
      price_coins: 750,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#FB7185',
      secondary_color: '#FDE047',
      glow_color: 'rgba(251, 113, 133, 0.48)',
      description: 'Liontin hati emas-pink keberuntungan dengan permata bercahaya',
    },
    {
      id: 'frost_wreath',
      name: 'Frosty Pink Wreath',
      price_coins: 750,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#A5F3FC',
      glow_color: 'rgba(244, 114, 182, 0.44)',
      description: 'Karangan bunga musim dingin pastel pink dengan pita lucu',
    },
    {
      id: 'sakura_bloom',
      name: 'Sakura Petal',
      price_coins: 800,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#F9A8D4',
      secondary_color: '#FFF1F2',
      glow_color: 'rgba(249, 168, 212, 0.5)',
      description: 'Bunga sakura pink mekar dengan kelopak melayang lembut',
    },
    {
      id: 'starlight_diary',
      name: 'Starry Diary',
      price_coins: 600,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#EC4899',
      secondary_color: '#FDE047',
      glow_color: 'rgba(236, 72, 153, 0.45)',
      description: 'Buku catatan bintang pink gemas lengkap dengan pena berkilau',
    },
    {
      id: 'berry_treat',
      name: 'Strawberry Box',
      price_coins: 500,
      category: 'Cewe',
      tag: '3D Cute Pink',
      accent_color: '#F43F5E',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 63, 94, 0.52)',
      description: 'Kotak kado 3D pastel pink terbuka penuh stroberi gemoy memantul & kilau hati',
    },
    {
      id: 'pink_bells',
      name: 'Melody Bells',
      price_coins: 650,
      category: 'Cewe',
      tag: '3D Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#FACC15',
      glow_color: 'rgba(244, 114, 182, 0.52)',
      description: 'Sepasang lonceng 3D glossy pink-emas berdenting dengan pita satin & nada cinta',
    },
    {
      id: 'pink_heels',
      name: 'Cloud Heels',
      price_coins: 900,
      category: 'Cewe',
      tag: '3D Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#BAE6FD',
      glow_color: 'rgba(244, 114, 182, 0.54)',
      description: 'Sepatu hak tinggi kristal 3D pink pastel dengan pita manis di atas awan lembut',
    },
    {
      id: 'pink_elixir',
      name: 'Crush Elixir',
      price_coins: 650,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#EC4899',
      secondary_color: '#F9A8D4',
      glow_color: 'rgba(236, 72, 153, 0.48)',
      description: 'Botol ramuan hati pink bergelembung cinta ajaib',
    },
    {
      id: 'pink_solitaire',
      name: 'Rosy Diamond Ring',
      price_coins: 1000,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#E0F2FE',
      glow_color: 'rgba(244, 114, 182, 0.52)',
      description: 'Cincin berlian rose-pink mewah dengan kilau permata spektakuler',
    },
    {
      id: 'crystal_rose',
      name: 'Forever Rose',
      price_coins: 850,
      category: 'Cewe',
      tag: '3D Cute Pink',
      accent_color: '#F43F5E',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 63, 94, 0.54)',
      description: 'Mawar pink 3D abadi bercahaya di dalam kubah kaca kristal berpita manis',
    },
    {
      id: 'glam_dryer',
      name: 'Glam Hairdryer',
      price_coins: 900,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#F472B6',
      secondary_color: '#FDE68A',
      glow_color: 'rgba(244, 114, 182, 0.46)',
      description: 'Hairdryer kecantikan pink pearl dengan hembusan kilau manis',
    },
    {
      id: 'pink_parfum',
      name: 'Florette Parfum',
      price_coins: 850,
      category: 'Cewe',
      tag: 'Cute Pink',
      accent_color: '#EC4899',
      secondary_color: '#FCE7F3',
      glow_color: 'rgba(236, 72, 153, 0.48)',
      description: 'Botol parfum kristal pink mewah dengan semprotan kilau bunga',
    },
    {
      id: 'cyber_keycap',
      name: 'Cyber Keycap',
      price_coins: 600,
      category: 'Cowo',
      tag: '3D Cool Men',
      accent_color: '#38BDF8',
      secondary_color: '#0F172A',
      glow_color: 'rgba(56, 189, 248, 0.54)',
      description: 'Tombol keyboard mekanik isometrik 3D dengan lampu RGB & hologram petir',
    },
    {
      id: 'executive_pen',
      name: 'Signature Fountain Pen',
      price_coins: 800,
      category: 'Cowo',
      tag: '3D Cool Men',
      accent_color: '#94A3B8',
      secondary_color: '#FACC15',
      glow_color: 'rgba(56, 189, 248, 0.5)',
      description: 'Pena tinta emas 18K & obsidian 3D dengan goresan cahaya neon biru',
    },
    {
      id: 'retro_cruiser',
      name: 'Chrome Cruiser',
      price_coins: 1000,
      category: 'Cowo',
      tag: '3D Cool Men',
      accent_color: '#3B82F6',
      secondary_color: '#E2E8F0',
      glow_color: 'rgba(59, 130, 246, 0.56)',
      description: 'Mobil sport klasik 3D biru metalik, velg krom berputar & neon underglow',
    },
    {
      id: 'chrono_watch',
      name: 'Titanium Watch',
      price_coins: 950,
      category: 'Cowo',
      tag: '3D Cool Men',
      accent_color: '#60A5FA',
      secondary_color: '#CBD5E1',
      glow_color: 'rgba(96, 165, 250, 0.54)',
      description: 'Jam tangan mekanik titanium 3D dengan roda tourbillon & jarum berputar',
    },
    {
      id: 'fresh_socks_pink',
      name: 'Fresh Socks Pink Love',
      price_coins: 650,
      category: 'Cewe',
      tag: '3D Fresh Socks',
      accent_color: '#F472B6',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(244, 114, 182, 0.54)',
      description: 'Kaos kaki 3D gemas ala Fresh Socks berwarna pink pastel dengan pita & kilau love manis',
    },
    {
      id: 'fresh_socks_blue',
      name: 'Fresh Socks Blue Cool',
      price_coins: 650,
      category: 'Cowo',
      tag: '3D Fresh Socks',
      accent_color: '#38BDF8',
      secondary_color: '#1D4ED8',
      glow_color: 'rgba(56, 189, 248, 0.54)',
      description: 'Kaos kaki 3D keren ala Fresh Socks berwarna biru elektrik dengan garis sporty & emblem petir',
    },
    {
      id: 'fresh_socks_spiderman',
      name: 'Spider-Man Biru Merah',
      price_coins: 800,
      category: 'Cowo',
      tag: '3D Spider-Man',
      accent_color: '#EF4444',
      secondary_color: '#2563EB',
      glow_color: 'rgba(239, 68, 68, 0.54)',
      description: 'Fresh Socks & topeng Spider-Man 3D merah biru dengan jaring laba-laba berkilau untuk cowo',
    },
    {
      id: 'spidergwen',
      name: 'Fresh Socks Spider-Gwen',
      price_coins: 800,
      category: 'Cewe',
      tag: '3D Fresh Socks',
      accent_color: '#EC4899',
      secondary_color: '#67E8F9',
      glow_color: 'rgba(236, 72, 153, 0.54)',
      description: 'Kaos kaki Fresh Socks Spider-Gwen 3D putih pink pastel dengan jaring laba-laba, aksen cyan & emblem topeng Gwen',
    },
    {
      id: 'tas_cowo',
      name: 'Carbon Crossbody Cool',
      price_coins: 1200,
      category: 'Cowo',
      tag: '3D Tas Streetwear',
      accent_color: '#38BDF8',
      secondary_color: '#0F172A',
      glow_color: 'rgba(56, 189, 248, 0.56)',
      description: 'Tas selempang 3D carbon-fiber hitam matte & aksen biru kobalt dengan gesper titanium, resleting detail & kilau cahaya realistis untuk cowo',
    },
    {
      id: 'tas_cewe',
      name: 'Pearl Quilted Bag',
      price_coins: 1200,
      category: 'Cewe',
      tag: '3D Tas Luxury Cute',
      accent_color: '#F472B6',
      secondary_color: '#FDF2F8',
      glow_color: 'rgba(244, 114, 182, 0.54)',
      description: 'Tas tangan 3D kulit pink pastel berlapis jahitan quilted dengan tali mutiara, pita satin, gembok hati emas & gantungan gemas untuk cewe',
    },
    {
      id: 'eskrim_cewe',
      name: 'Es Krim Berry Cute',
      price_coins: 550,
      category: 'Cewe',
      tag: '3D Es Krim Cute',
      accent_color: '#FB7185',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(251, 113, 133, 0.54)',
      description: 'Es krim swirl 3D stroberi & krim pink manis dengan buah ceri, taburan sprinkle & efek kilau gemas untuk cewe',
    },
    {
      id: 'eskrim_cowo',
      name: 'Cyber Frost Cone',
      price_coins: 550,
      category: 'Cowo',
      tag: '3D Es Krim Cool',
      accent_color: '#22D3EE',
      secondary_color: '#0F172A',
      glow_color: 'rgba(34, 211, 238, 0.54)',
      description: 'Es krim cone dark cokelat & kristal es biru neon dingin beranimasi 3D keren untuk cowo',
    },
    {
      id: 'pedang_cowo',
      name: 'Cyber Blade Cowo',
      price_coins: 950,
      category: 'Cowo',
      tag: '3D Pedang Cool',
      accent_color: '#38BDF8',
      secondary_color: '#0F172A',
      glow_color: 'rgba(56, 189, 248, 0.58)',
      description: 'Pedang 3D titanium obsidian & bilah energi biru elektrik dengan efek kilau tebasan keren untuk cowo',
    },
    {
      id: 'pedang_cewe',
      name: 'Starlight Ribbon Sword',
      price_coins: 950,
      category: 'Cewe',
      tag: '3D Pedang Cute',
      accent_color: '#F472B6',
      secondary_color: '#FDE68A',
      glow_color: 'rgba(244, 114, 182, 0.58)',
      description: 'Pedang kristal 3D pastel pink berkilau dengan pelindung hati emas, pita satin & bintang lucu untuk cewe',
    },
    {
      id: 'cupid_cewe',
      name: 'Cupid Charm Pink',
      price_coins: 850,
      category: 'Cewe',
      tag: '3D Cupid Cute',
      accent_color: '#FB7185',
      secondary_color: '#FBCFE8',
      glow_color: 'rgba(251, 113, 133, 0.58)',
      description: 'Liontin Cupid 3D hati pink bersayap malaikat mengepak dengan panah cinta emas & charm gantung lucu untuk cewe',
    },
    {
      id: 'cupid_cowo',
      name: 'Cupid Charm Royal',
      price_coins: 850,
      category: 'Cowo',
      tag: '3D Cupid Cool',
      accent_color: '#38BDF8',
      secondary_color: '#1D4ED8',
      glow_color: 'rgba(56, 189, 248, 0.56)',
      description: 'Liontin Cupid 3D safir biru & obsidian bersayap metalik dengan panah cahaya & charm gantung keren untuk cowo',
    },
    {
      id: 'headphone_cewe',
      name: 'Pearl Cat Headphone',
      price_coins: 650,
      category: 'Cewe',
      tag: '3D Headphone Cute',
      accent_color: '#F472B6',
      secondary_color: '#FDF2F8',
      glow_color: 'rgba(244, 114, 182, 0.56)',
      description: 'Headphone 3D mutiara pink pastel bertelinga kucing, pita satin & gelombang suara gemas beranimasi untuk cewe',
    },
    {
      id: 'headphone_cowo',
      name: 'Cyber Bass Headphone',
      price_coins: 650,
      category: 'Cowo',
      tag: '3D Headphone Cool',
      accent_color: '#38BDF8',
      secondary_color: '#0F172A',
      glow_color: 'rgba(56, 189, 248, 0.58)',
      description: 'Headphone studio 3D carbon obsidian dengan slider titanium, cincin LED biru elektrik & bass pulse keren untuk cowo',
    },
    {
      id: 'puding_kucing_cewe',
      name: 'Puding Kucing Berry',
      price_coins: 450,
      category: 'Cewe',
      tag: '3D Puding Cute',
      accent_color: '#FB7185',
      secondary_color: '#FFF1F2',
      glow_color: 'rgba(251, 113, 133, 0.54)',
      description: 'Puding kucing stroberi kenyal goyang-goyang di atas piring renda pastel dengan ceri & sendok dessert lucu untuk cewe',
    },
    {
      id: 'puding_kucing_cowo',
      name: 'Puding Kucing Choco',
      price_coins: 450,
      category: 'Cowo',
      tag: '3D Puding Cool',
      accent_color: '#38BDF8',
      secondary_color: '#1E293B',
      glow_color: 'rgba(56, 189, 248, 0.54)',
      description: 'Puding kucing cokelat karamel kenyal goyang-goyang di atas piring obsidian dengan kacamata keren & sendok titanium untuk cowo',
    },
    {
      id: 'gameboy_cewe',
      name: 'Gameboy Pastel Pink',
      price_coins: 800,
      category: 'Cewe',
      tag: '3D Gameboy Cute',
      accent_color: '#F472B6',
      secondary_color: '#FCE7F3',
      glow_color: 'rgba(244, 114, 182, 0.56)',
      description: 'Konsol Gameboy retro 3D pink pastel dengan layar animasi pixel kucing lucu, tombol pastel & charm bintang untuk cewe',
    },
    {
      id: 'gameboy_cowo',
      name: 'Gameboy Cyber Smoke',
      price_coins: 800,
      category: 'Cowo',
      tag: '3D Gameboy Cool',
      accent_color: '#38BDF8',
      secondary_color: '#0F172A',
      glow_color: 'rgba(56, 189, 248, 0.58)',
      description: 'Konsol Gameboy retro 3D hitam smoke translucent dengan layar arcade neon biru, D-pad presisi & LED daya keren untuk cowo',
    },
  ] as const;

  const SERVER_GIFT_BY_ID = new Map<string, (typeof SERVER_GIFT_CATALOG)[number]>(
    SERVER_GIFT_CATALOG.map((g) => [g.id, g])
  );

  const GIFT_NOTE_MARKER = '\n[NOTE]:';
  function encodeGiftNotificationMessage(baseMessage: string, rawNote?: string | null): string {
    const cleanNote = String(rawNote || '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 120);
    if (!cleanNote) return baseMessage;
    return `${baseMessage}${GIFT_NOTE_MARKER}${cleanNote}`;
  }

  function parseGiftNotificationMessage(rawMessage?: string | null): {
    cleanMessage: string;
    note: string | null;
  } {
    const str = String(rawMessage || '');
    const idx = str.indexOf(GIFT_NOTE_MARKER);
    if (idx === -1) {
      return { cleanMessage: str, note: null };
    }
    const cleanMessage = str.slice(0, idx).trim();
    const note = str.slice(idx + GIFT_NOTE_MARKER.length).trim() || null;
    return { cleanMessage, note };
  }

  function resolveGiftIdFromRow(row: any): string | null {
    const rawTitle = String(row?.title || '').trim();
    const rawTitleLower = rawTitle.toLowerCase();
    const rawMsg = String(row?.message || '').trim().toLowerCase();
    if (rawTitleLower === 'motor_cowo' || rawTitleLower === 'turbo superbike' || rawMsg.includes('gift turbo superbike')) {
      return 'tas_cowo';
    }
    if (rawTitleLower === 'motor_cewe' || rawTitleLower === 'vespa pink cute' || rawMsg.includes('gift vespa pink cute')) {
      return 'tas_cewe';
    }
    if (SERVER_GIFT_BY_ID.has(rawTitle)) return rawTitle;
    if (rawTitleLower === 'bunga mawar' || rawMsg.includes('gift bunga mawar')) {
      return 'bunga';
    }
    for (const g of SERVER_GIFT_CATALOG) {
      if (rawTitleLower === g.name.toLowerCase()) return g.id;
      if (rawMsg.includes(`gift ${g.name.toLowerCase()}`)) return g.id;
    }
    return null;
  }

  async function fetchPlayerGiftBagRows(sb: SupabaseClient, playerId: string): Promise<any[]> {
    let { data: rows, error } = await sb
      .from('notifications')
      .select('id, title, message, created_at')
      .eq('type', 'gift_bag')
      .or(`user_id.eq.${playerId},to_player_id.eq.${playerId}`)
      .order('created_at', { ascending: true })
      .limit(500);
    if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
      const retry = await sb
        .from('notifications')
        .select('id, title, message, created_at')
        .eq('type', 'gift_bag')
        .eq('to_player_id', playerId)
        .order('created_at', { ascending: true })
        .limit(500);
      rows = retry.data;
    }
    return rows || [];
  }

  async function fetchPlayerGiftBagCounts(
    sb: SupabaseClient,
    playerId: string
  ): Promise<Record<string, number>> {
    const rows = await fetchPlayerGiftBagRows(sb, playerId);
    const counts: Record<string, number> = {};
    for (const r of rows) {
      const gid = resolveGiftIdFromRow(r);
      if (gid) {
        counts[gid] = (counts[gid] || 0) + 1;
      }
    }
    return counts;
  }

  async function insertGiftBagRow(
    sb: SupabaseClient,
    playerId: string,
    gift: (typeof SERVER_GIFT_CATALOG)[number]
  ) {
    const payloads: Array<Record<string, any>> = [
      {
        user_id: playerId,
        to_player_id: playerId,
        from_player_id: playerId,
        type: 'gift_bag',
        title: gift.id,
        message: gift.name,
        is_read: true,
      },
      {
        to_player_id: playerId,
        from_player_id: playerId,
        type: 'gift_bag',
        title: gift.id,
        message: gift.name,
        is_read: true,
      },
      {
        user_id: playerId,
        type: 'gift_bag',
        title: gift.id,
        message: gift.name,
        is_read: true,
      },
    ];
    for (const payload of payloads) {
      const { data, error } = await sb.from('notifications').insert(payload).select('id').maybeSingle();
      if (!error && data) return data;
      const msg = String(error?.message || '');
      if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
        throw error;
      }
    }
    throw new Error('Gagal menyimpan gift ke Tas Gift');
  }

  app.get('/api/gifts/catalog', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const [me, catalogStates] = await Promise.all([
        resolveViewerOrGuest(sb, req),
        fetchCatalogStateMap(sb),
      ]);
      const archivedGiftIds: string[] = [];
      const deletedGiftIds: string[] = [];
      for (const g of SERVER_GIFT_CATALOG) {
        const st = catalogStates.get(`gift:${g.id}`);
        if (st === 'archived') archivedGiftIds.push(g.id);
        if (st === 'deleted') deletedGiftIds.push(g.id);
      }
      const hiddenGiftIds = [...archivedGiftIds, ...deletedGiftIds];
      const hiddenSet = new Set(hiddenGiftIds);
      const visibleGifts = SERVER_GIFT_CATALOG.filter((g) => !hiddenSet.has(g.id));
      if (!me) {
        return res.json({
          gifts: visibleGifts,
          hiddenGiftIds,
          archivedGiftIds,
          deletedGiftIds,
          bagCounts: {},
          coins: 0,
        });
      }
      const bagCounts = await fetchPlayerGiftBagCounts(sb, me.id);
      return res.json({
        gifts: visibleGifts,
        hiddenGiftIds,
        archivedGiftIds,
        deletedGiftIds,
        bagCounts,
        coins: resolveRowBalance(me),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat katalog gift' });
    }
  });

  app.get('/api/players/:id/gifts', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await resolveViewerOrGuest(sb, req);
      const rawParam = String(req.params.id || '').trim();
      if (!rawParam) return res.status(400).json({ error: 'ID atau username diperlukan' });
      const cleanParam = rawParam.replace(/^@/, '');

      let targetPlayer: any = null;
      if (isUuid(rawParam)) {
        const { data } = await sb.from('players').select('*').eq('id', rawParam).maybeSingle();
        targetPlayer = data;
      } else {
        const { data } = await sb
          .from('players')
          .select('*')
          .ilike('username', cleanParam)
          .maybeSingle();
        targetPlayer = data;
      }

      if (!targetPlayer) {
        return res.json({ receivedCount: 0, summaryByGift: {}, recentGifts: [], bagItems: [] });
      }

      const [receivedRes, pinRes, orderRes, bagRows] = await Promise.all([
        (async () => {
          let { data: rows, error } = await sb
            .from('notifications')
            .select('*')
            .eq('type', 'gift_received')
            .or(`user_id.eq.${targetPlayer.id},to_player_id.eq.${targetPlayer.id}`)
            .order('created_at', { ascending: false })
            .limit(200);
          if (error && /column|schema cache|PGRST204/i.test(String(error.message || ''))) {
            const retry = await sb
              .from('notifications')
              .select('*')
              .eq('type', 'gift_received')
              .eq('to_player_id', targetPlayer.id)
              .order('created_at', { ascending: false })
              .limit(200);
            rows = retry.data;
            error = retry.error;
          }
          if (error) throw error;
          return rows || [];
        })(),
        sb
          .from('notifications')
          .select('message, created_at')
          .eq('type', 'gift_pin')
          .eq('from_player_id', targetPlayer.id),
        sb
          .from('notifications')
          .select('message, created_at')
          .eq('type', 'gift_order')
          .eq('from_player_id', targetPlayer.id)
          .order('created_at', { ascending: false })
          .limit(1),
        me && me.id === targetPlayer.id
          ? fetchPlayerGiftBagRows(sb, targetPlayer.id)
          : Promise.resolve([] as any[]),
      ]);

      let giftOrder: string[] = [];
      const orderRow = orderRes.data?.[0];
      if (orderRow && typeof orderRow.message === 'string') {
        try {
          const parsedOrder = JSON.parse(orderRow.message);
          if (Array.isArray(parsedOrder)) {
            giftOrder = parsedOrder.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
          }
        } catch {
          // ignore malformed giftOrder json
        }
      }
      const orderIndexMap = new Map<string, number>(giftOrder.map((id, idx) => [id, idx]));

      const pinMap = new Map<string, string>();
      for (const pRow of pinRes.data || []) {
        if (typeof pRow.message === 'string' && pRow.message) {
          pinMap.set(pRow.message, pRow.created_at || new Date().toISOString());
        }
      }

      const selfCompact = compactPlayerForClient(normalizePlayer(targetPlayer));
      const list = receivedRes;
      const fromIds = list.map((r: any) => r.from_player_id).filter(Boolean);
      const pMap = await getPlayersMap(sb, fromIds);

      const summaryByGift: Record<string, number> = {};
      const recentGifts: any[] = [];
      let receivedCount = 0;

      const catalogStates = await fetchCatalogStateMap(sb);
      const deletedGiftSet = new Set<string>(
        SERVER_GIFT_CATALOG.filter((g) => catalogStates.get(`gift:${g.id}`) === 'deleted').map((g) => g.id)
      );

      for (const r of list) {
        const gid = resolveGiftIdFromRow(r);
        if (!gid || deletedGiftSet.has(gid)) continue;
        receivedCount += 1;
        summaryByGift[gid] = (summaryByGift[gid] || 0) + 1;
        const { cleanMessage, note } = parseGiftNotificationMessage(r.message);
        const rawMsgLower = String(r.message || '').toLowerCase();
        const noteLower = String(note || '').toLowerCase();
        const isSelfGiveaway =
          rawMsgLower.includes('[giveaway_self]') ||
          rawMsgLower.includes('bagi-bagi gift') ||
          noteLower.includes('hadiah bagi-bagi gift');
        const isSelfAttributed = isSelfGiveaway || r.from_player_id === targetPlayer.id;
        const fromP = isSelfAttributed
          ? null
          : r.from_player_id
            ? pMap.get(r.from_player_id) || null
            : null;
        const pinnedAt = pinMap.get(r.id) || null;
        recentGifts.push({
          id: r.id,
          gift_id: gid,
          from_player_id: isSelfAttributed ? targetPlayer.id : r.from_player_id || '',
          to_player_id: targetPlayer.id,
          from_player: isSelfAttributed
            ? selfCompact
            : fromP
              ? compactPlayerForClient(fromP)
              : null,
          note: isSelfAttributed ? null : note,
          message: isSelfAttributed ? '' : cleanMessage,
          created_at: r.created_at,
          is_pinned: Boolean(pinnedAt),
          pinned_at: pinnedAt,
          item_kind: 'received',
          is_self_attributed: isSelfAttributed,
        });
      }

      const sortWithCustomOrder = (a: any, b: any) => {
        const aIdx = orderIndexMap.has(a.id) ? orderIndexMap.get(a.id)! : -1;
        const bIdx = orderIndexMap.has(b.id) ? orderIndexMap.get(b.id)! : -1;
        if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
        if (aIdx !== -1 && bIdx === -1) return b.is_pinned ? 1 : -1;
        if (aIdx === -1 && bIdx !== -1) return a.is_pinned ? -1 : 1;
        const ap = a.is_pinned ? 1 : 0;
        const bp = b.is_pinned ? 1 : 0;
        if (ap !== bp) return bp - ap;
        if (ap && bp) {
          return String(b.pinned_at || '').localeCompare(String(a.pinned_at || ''));
        }
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      };

      recentGifts.sort(sortWithCustomOrder);

      const isSelfViewer = Boolean(me && me.id === targetPlayer.id);
      const bagCounts: Record<string, number> = {};
      const bagItems: any[] = [];
      if (isSelfViewer) {
        for (const r of bagRows) {
          const gid = resolveGiftIdFromRow(r);
          if (!gid || deletedGiftSet.has(gid)) continue;
          bagCounts[gid] = (bagCounts[gid] || 0) + 1;
          const pinnedAt = pinMap.get(r.id) || null;
          bagItems.push({
            id: r.id,
            gift_id: gid,
            from_player_id: targetPlayer.id,
            to_player_id: targetPlayer.id,
            from_player: selfCompact,
            note: null,
            message: r.message || '',
            created_at: r.created_at,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt,
            item_kind: 'bag',
            is_self_attributed: true,
          });
        }
        bagItems.sort(sortWithCustomOrder);
      }

      return res.json({
        receivedCount,
        summaryByGift,
        recentGifts: recentGifts.slice(0, 120),
        giftOrder,
        ...(isSelfViewer ? { bagCounts, bagItems } : {}),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Gagal memuat riwayat gift' });
    }
  });

  app.post('/api/gifts/reorder', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const rawIds: unknown[] = Array.isArray(req.body?.ordered_ids) ? req.body.ordered_ids : [];
      const orderedIds: string[] = Array.from(
        new Set<string>(
          rawIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim())
        )
      ).slice(0, 250);

      await sb
        .from('notifications')
        .delete()
        .eq('type', 'gift_order')
        .eq('from_player_id', me.id);

      const serialized = JSON.stringify(orderedIds);
      const payloads: Array<Record<string, any>> = [
        {
          user_id: me.id,
          to_player_id: me.id,
          from_player_id: me.id,
          type: 'gift_order',
          title: 'gift_order',
          message: serialized,
          is_read: true,
        },
        {
          to_player_id: me.id,
          from_player_id: me.id,
          type: 'gift_order',
          title: 'gift_order',
          message: serialized,
          is_read: true,
        },
        {
          from_player_id: me.id,
          type: 'gift_order',
          title: 'gift_order',
          message: serialized,
          is_read: true,
        },
      ];
      let saved = false;
      for (const payload of payloads) {
        const { error } = await sb.from('notifications').insert(payload);
        if (!error) {
          saved = true;
          break;
        }
        const msg = String(error.message || '');
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
          throw error;
        }
      }
      if (!saved) {
        return res.status(500).json({ error: 'Gagal menyimpan urutan gift' });
      }
      return res.json({ ok: true, giftOrder: orderedIds });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal mengatur posisi gift' });
    }
  });

  app.post('/api/gifts/pin', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const giftRecordId = typeof req.body?.gift_record_id === 'string' ? req.body.gift_record_id.trim() : '';
      if (!isUuid(giftRecordId)) {
        return res.status(400).json({ error: 'ID gift tidak valid' });
      }

      const { data: row } = await sb
        .from('notifications')
        .select('id, type, user_id, to_player_id, from_player_id')
        .eq('id', giftRecordId)
        .maybeSingle();
      if (!row) return res.status(404).json({ error: 'Gift tidak ditemukan' });

      const ownsReceived =
        row.type === 'gift_received' && (row.to_player_id === me.id || row.user_id === me.id);
      const ownsBag =
        row.type === 'gift_bag' &&
        (row.from_player_id === me.id || row.to_player_id === me.id || row.user_id === me.id);
      if (!ownsReceived && !ownsBag) {
        return res.status(403).json({ error: 'Kamu hanya bisa menyematkan gift milikmu sendiri' });
      }

      const { data: existingPins } = await sb
        .from('notifications')
        .select('id')
        .eq('type', 'gift_pin')
        .eq('from_player_id', me.id)
        .eq('message', giftRecordId);

      const forceUnpin = req.body?.unpin === true;
      if ((existingPins && existingPins.length > 0) || forceUnpin) {
        await sb
          .from('notifications')
          .delete()
          .eq('type', 'gift_pin')
          .eq('from_player_id', me.id)
          .eq('message', giftRecordId);
        return res.json({ ok: true, is_pinned: false, pinned_at: null });
      }

      const { data: inserted, error: insErr } = await sb
        .from('notifications')
        .insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: 'gift_pin',
          title: row.type,
          message: giftRecordId,
          post_id: null,
          is_read: true,
        })
        .select('created_at')
        .single();
      if (insErr) throw insErr;

      return res.json({
        ok: true,
        is_pinned: true,
        pinned_at: inserted?.created_at || new Date().toISOString(),
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal menyematkan gift' });
    }
  });

  app.delete('/api/gifts/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const giftRecordId = String(req.params.id || '').trim();
      if (!isUuid(giftRecordId)) {
        return res.status(400).json({ error: 'ID gift tidak valid' });
      }

      const { data: row } = await sb
        .from('notifications')
        .select('id, type, user_id, to_player_id, from_player_id')
        .eq('id', giftRecordId)
        .maybeSingle();
      if (!row) return res.status(404).json({ error: 'Gift tidak ditemukan' });

      const ownsReceived =
        row.type === 'gift_received' && (row.to_player_id === me.id || row.user_id === me.id);
      const ownsBag =
        row.type === 'gift_bag' &&
        (row.from_player_id === me.id || row.to_player_id === me.id || row.user_id === me.id);
      if (!ownsReceived && !ownsBag) {
        return res.status(403).json({ error: 'Kamu hanya bisa menghapus gift milikmu sendiri' });
      }

      await Promise.all([
        sb.from('notifications').delete().eq('type', 'gift_pin').eq('message', giftRecordId),
        sb.from('notifications').delete().eq('id', giftRecordId),
      ]);

      return res.json({ ok: true, deletedId: giftRecordId });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal menghapus gift' });
    }
  });

  app.post('/api/gifts/buy', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }
      const giftId = String(req.body?.gift_id || '').trim();
      const gift = SERVER_GIFT_BY_ID.get(giftId);
      const catalogStates = await fetchCatalogStateMap(sb);
      const gState = catalogStates.get(`gift:${giftId}`);
      if (!gift || gState === 'archived' || gState === 'deleted') {
        return res.status(400).json({ error: 'Gift tidak tersedia atau telah diarsipkan' });
      }
      const rawQty = Number(req.body?.quantity ?? 1);
      const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(20, Math.trunc(rawQty))) : 1;
      const totalCost = gift.price_coins * quantity;

      const { data: freshPlayer, error: fetchErr } = await sb
        .from('players')
        .select('*')
        .eq('id', me.id)
        .eq('is_banned', false)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!freshPlayer) return res.status(404).json({ error: 'Akun tidak ditemukan' });

      const callerIsOwner = isUnlimitedOwner(freshPlayer);
      let nextCoins = OWNER_COINS;

      if (!callerIsOwner) {
        const currentCoins = resolveRowBalance(freshPlayer);
        if (currentCoins < totalCost) {
          return res.status(400).json({ error: 'Coin kamu tidak cukup untuk membeli gift ini' });
        }
        nextCoins = currentCoins - totalCost;
        const updatedRow = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
        if (updatedRow) {
          await syncProfilesTable(sb, updatedRow).catch(() => null);
        }
      }

      for (let i = 0; i < quantity; i++) {
        await insertGiftBagRow(sb, me.id, gift);
      }

      const bagCounts = await fetchPlayerGiftBagCounts(sb, me.id);
      return res.json({
        ok: true,
        gift,
        quantity,
        coins: nextCoins,
        bagCounts,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal membeli gift', code: err?.code });
    }
  });

  app.post('/api/gifts/send', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const giftId = String(req.body?.gift_id || '').trim();
      const gift = SERVER_GIFT_BY_ID.get(giftId);
      const catalogStates = await fetchCatalogStateMap(sb);
      const gState = catalogStates.get(`gift:${giftId}`);
      if (!gift || gState === 'archived' || gState === 'deleted') {
        return res.status(400).json({ error: 'Gift tidak tersedia atau telah diarsipkan' });
      }

      const rawToId = typeof req.body?.to_player_id === 'string' ? req.body.to_player_id.trim() : '';
      const rawToUsername =
        typeof req.body?.to_username === 'string'
          ? req.body.to_username.trim().replace(/^@/, '')
          : '';
      if (!rawToId && !rawToUsername) {
        return res.status(400).json({ error: 'Pilih penerima gift terlebih dahulu' });
      }

      const recipientQuery =
        rawToId && isUuid(rawToId)
          ? sb.from('players').select('*').eq('id', rawToId).eq('is_banned', false).maybeSingle()
          : sb.from('players').select('*').ilike('username', rawToUsername).eq('is_banned', false).maybeSingle();

      const senderQuery = sb
        .from('players')
        .select('*')
        .eq('id', me.id)
        .eq('is_banned', false)
        .maybeSingle();

      const [gate, recipientRes, senderRes] = await Promise.all([
        requireOwnerAndChannelGate(sb, me),
        recipientQuery,
        senderQuery,
      ]);

      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const recipientRow = recipientRes.data;
      if (!recipientRow) {
        return res.status(404).json({ error: 'Pengguna tujuan tidak ditemukan' });
      }
      if (recipientRow.id === me.id) {
        return res.status(400).json({ error: 'Tidak bisa mengirim gift ke diri sendiri' });
      }

      if (senderRes.error) throw senderRes.error;
      const freshSender = senderRes.data;
      if (!freshSender) return res.status(404).json({ error: 'Akun pengirim tidak ditemukan' });

      let senderCoinsAfter = isUnlimitedOwner(freshSender)
        ? OWNER_COINS
        : resolveRowBalance(freshSender);
      let updatedSenderRow = freshSender;

      if (!isUnlimitedOwner(freshSender)) {
        const currentBalance = resolveRowBalance(freshSender);
        if (currentBalance < gift.price_coins) {
          return res.status(400).json({ error: 'Coin kamu tidak cukup untuk mengirim gift ini' });
        }
        const nextCoins = currentBalance - gift.price_coins;
        const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
        if (!deductedSender) {
          return res.status(400).json({ error: 'Coin tidak cukup' });
        }
        updatedSenderRow = deductedSender;
        senderCoinsAfter = resolveRowBalance(deductedSender);
        void syncProfilesTable(sb, deductedSender).catch(() => null);
      }

      const normSender = normalizePlayer(updatedSenderRow);
      const compactSender = compactPlayerForClient(normSender);
      const normRecipient = normalizePlayer(recipientRow);
      const compactRecipient = compactPlayerForClient(normRecipient);

      const cleanNote =
        typeof req.body?.note === 'string'
          ? req.body.note.replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
          : '';
      const baseNotifMsg = `${normSender.name || normSender.username} mengirim gift ${gift.name}`;
      const encodedNotifMsg = encodeGiftNotificationMessage(baseNotifMsg, cleanNote);
      const humanNotifMsg = cleanNote
        ? `${baseNotifMsg} — Catatan: "${cleanNote}"`
        : baseNotifMsg;
      const notif = await insertNotificationSafe(sb, {
        toPlayerId: recipientRow.id,
        fromPlayerId: me.id,
        type: 'gift_received',
        title: gift.id,
        message: encodedNotifMsg,
      });

      void recordTransferTransaction(sb, {
        senderId: me.id,
        recipientId: recipientRow.id,
        amount: gift.price_coins,
        senderUsername: normSender.username,
        recipientUsername: normRecipient.username,
        txType: 'gift',
        note: cleanNote
          ? `Gift ${gift.name} ke @${normRecipient.username}: ${cleanNote}`
          : `Gift ${gift.name} ke @${normRecipient.username}`,
      }).catch(() => false);

      if (notif) {
        broadcastToPlayer(recipientRow.id, 'notification:new', {
          ...notif,
          title: notif.title || gift.id,
          message: humanNotifMsg,
          from_player: compactSender,
        });
      }

      broadcastToPlayer(recipientRow.id, 'gift:received', {
        gift,
        from_player: compactSender,
        to_player_id: recipientRow.id,
        recipient_username: normRecipient.username,
        note: cleanNote || null,
        notification_id: notif?.id || null,
      });

      const record = {
        id: notif?.id || `gift-${Date.now()}`,
        gift_id: gift.id,
        from_player_id: me.id,
        to_player_id: recipientRow.id,
        from_player: compactSender,
        note: cleanNote || null,
        message: baseNotifMsg,
        created_at: notif?.created_at || new Date().toISOString(),
      };

      const nobarRoomId =
        typeof req.body?.nobar_room_id === 'string' ? req.body.nobar_room_id.trim() : '';
      if (nobarRoomId) {
        try {
          await triggerNobarSupportAnnouncement(sb, {
            roomId: nobarRoomId,
            kind: 'gift',
            senderRow: updatedSenderRow,
            recipientRow,
            gift,
            note: cleanNote || null,
          });
        } catch {
          // non-fatal
        }
      }

      return res.json({
        ok: true,
        gift,
        usedFromBag: false,
        senderCoins: senderCoinsAfter,
        bagCounts: {},
        recipient: compactRecipient,
        record,
      });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal mengirim gift', code: err?.code });
    }
  });

  // =========================================================================
  // NOBAR (YOUTUBE WATCH-PARTY) REST API
  // =========================================================================
  app.get('/api/nobar/rooms', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 1500);
      const viewer = await resolveViewerOrGuest(sb, req);
      const publicRooms = Array.from(nobarRooms.values())
        .filter((r) => !r.is_closed && r.visibility === 'public')
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const serialized = await serializeNobarRooms(sb, publicRooms, viewer, false);
      return res.json({ rooms: serialized, server_now_ms: Date.now() });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal memuat daftar room nobar' });
    }
  });

  app.post('/api/nobar/rooms', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await ensureNobarLoaded(sb);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const parsedYt = parseYouTubeVideoUrl(String(req.body?.youtube_url || ''));
      if (!parsedYt) {
        return res.status(400).json({
          error: 'Hanya link video YouTube yang diperbolehkan untuk Nobar (contoh: youtube.com/watch?v=... atau youtu.be/...)',
        });
      }

      const rawTitle = String(req.body?.title || '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 80);
      const title = rawTitle || `Bioskop ${me.name || me.username}`;
      const visibility: 'public' | 'private' =
        req.body?.visibility === 'private' ? 'private' : 'public';

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const room: ServerNobarRoom = {
        id: crypto.randomUUID(),
        code: generateNobarRoomCode(),
        title,
        host_player_id: me.id,
        visibility,
        video_id: parsedYt.videoId,
        youtube_url: parsedYt.canonicalUrl,
        playback_state: 'paused',
        anchor_position_sec: 0,
        anchor_server_ms: nowMs,
        playback_rate: 1,
        created_at: nowIso,
        updated_at: nowIso,
        authorized_player_ids: [me.id],
        active_viewers: { [me.id]: nowMs },
      };

      nobarRooms.set(room.id, room);
      nobarCodeToRoomId.set(room.code, room.id);
      nobarMessagesByRoom.set(room.id, []);
      if (!nobarRoomViewers.has(room.id)) nobarRoomViewers.set(room.id, new Set());
      nobarRoomViewers.get(room.id)!.add(me.id);
      if (!nobarAuthorizedPrivateAccess.has(room.id)) {
        nobarAuthorizedPrivateAccess.set(room.id, new Set());
      }
      nobarAuthorizedPrivateAccess.get(room.id)!.add(me.id);

      await persistNobarRoom(sb, room);

      const [serialized] = await serializeNobarRooms(sb, [room], me, true);
      if (room.visibility === 'public') {
        broadcastToAll('nobar:lobby_updated', { room_id: room.id });
      }
      return res.json({ room: serialized, messages: [], server_now_ms: Date.now() });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal membuat room nobar' });
    }
  });

  app.post('/api/nobar/rooms/join-code', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 300);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const code = String(req.body?.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      if (!code || code.length < 4) {
        return res.status(400).json({ error: 'Masukkan kode room yang valid' });
      }
      const roomId = nobarCodeToRoomId.get(code);
      const room = roomId ? nobarRooms.get(roomId) : undefined;
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Kode room tidak ditemukan atau bioskop sudah ditutup' });
      }

      if (!nobarAuthorizedPrivateAccess.has(room.id)) {
        nobarAuthorizedPrivateAccess.set(room.id, new Set());
      }
      nobarAuthorizedPrivateAccess.get(room.id)!.add(me.id);
      const authSet = new Set(room.authorized_player_ids || []);
      authSet.add(me.id);
      room.authorized_player_ids = Array.from(authSet).slice(-250);
      markNobarViewerActive(room, me.id);
      await persistNobarRoom(sb, room);

      const [[serialized], messages] = await Promise.all([
        serializeNobarRooms(sb, [room], me, true),
        serializeNobarMessages(sb, room.id, me),
      ]);
      broadcastToNobarRoom(room.id, 'nobar:viewer_update', {
        room_id: room.id,
        viewer_count: serialized.viewer_count,
        viewers: serialized.viewers || [],
      });
      if (room.visibility === 'public') {
        broadcastToAll('nobar:lobby_updated', { room_id: room.id });
      }
      return res.json({ room: serialized, messages, server_now_ms: Date.now() });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal bergabung ke room' });
    }
  });

  app.get('/api/nobar/rooms/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 1000);
      const viewer = await resolveViewerOrGuest(sb, req);
      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan atau sudah berakhir' });
      }
      if (room.visibility === 'private') {
        const canEnterPrivate = Boolean(
          viewer &&
            (viewer.id === room.host_player_id ||
              isUnlimitedOwner(viewer) ||
              nobarAuthorizedPrivateAccess.get(room.id)?.has(viewer.id) ||
              room.authorized_player_ids?.includes(viewer.id))
        );
        if (!canEnterPrivate) {
          return res.status(403).json({
            error: 'Room private hanya bisa dimasuki lewat kode room',
          });
        }
      }
      if (req.query.hb === '1' && viewer?.id) {
        const viewerChanged = markNobarViewerActive(room, viewer.id);
        const lastVPersist = nobarHeartbeatLastPersist.get(`v:${room.id}`) || 0;
        if (viewerChanged || Date.now() - lastVPersist > 6000) {
          nobarHeartbeatLastPersist.set(`v:${room.id}`, Date.now());
          await persistNobarRoom(sb, room);
        }
        if (viewerChanged) {
          const [tempSer] = await serializeNobarRooms(sb, [room], viewer, true);
          if (tempSer) {
            broadcastToNobarRoom(room.id, 'nobar:viewer_update', {
              room_id: room.id,
              viewer_count: tempSer.viewer_count,
              viewers: tempSer.viewers || [],
            });
          }
        }
      }
      const [[serialized], messages] = await Promise.all([
        serializeNobarRooms(sb, [room], viewer, true),
        serializeNobarMessages(sb, room.id, viewer),
      ]);
      return res.json({ room: serialized, messages, server_now_ms: Date.now() });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal memuat room nobar' });
    }
  });

  app.post('/api/nobar/rooms/:id/join', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan atau sudah ditutup' });
      }
      if (room.visibility === 'private') {
        const providedCode = String(req.body?.code || '').trim().toUpperCase();
        const allowed =
          me.id === room.host_player_id ||
          isUnlimitedOwner(me) ||
          nobarAuthorizedPrivateAccess.get(room.id)?.has(me.id) ||
          room.authorized_player_ids?.includes(me.id) ||
          (providedCode && providedCode === room.code);
        if (!allowed) {
          return res.status(403).json({ error: 'Masukkan kode room untuk masuk ke room private' });
        }
        if (!nobarAuthorizedPrivateAccess.has(room.id)) {
          nobarAuthorizedPrivateAccess.set(room.id, new Set());
        }
        nobarAuthorizedPrivateAccess.get(room.id)!.add(me.id);
        const authSet = new Set(room.authorized_player_ids || []);
        authSet.add(me.id);
        room.authorized_player_ids = Array.from(authSet).slice(-250);
      }

      markNobarViewerActive(room, me.id);
      await persistNobarRoom(sb, room);

      const [[serialized], messages] = await Promise.all([
        serializeNobarRooms(sb, [room], me, true),
        serializeNobarMessages(sb, room.id, me),
      ]);
      broadcastToNobarRoom(room.id, 'nobar:viewer_update', {
        room_id: room.id,
        viewer_count: serialized.viewer_count,
        viewers: serialized.viewers || [],
      });
      if (room.visibility === 'public') {
        broadcastToAll('nobar:lobby_updated', { room_id: room.id });
      }
      return res.json({ room: serialized, messages, server_now_ms: Date.now() });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal bergabung ke room nobar' });
    }
  });

  app.post('/api/nobar/rooms/:id/leave', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 500);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room) return res.json({ ok: true });

      removeNobarViewerActive(room, me.id);
      await persistNobarRoom(sb, room);
      const [serialized] = await serializeNobarRooms(sb, [room], me, true);
      broadcastToNobarRoom(room.id, 'nobar:viewer_update', {
        room_id: room.id,
        viewer_count: serialized.viewer_count,
        viewers: serialized.viewers || [],
      });
      if (room.visibility === 'public') {
        broadcastToAll('nobar:lobby_updated', { room_id: room.id });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal keluar room nobar' });
    }
  });

  app.post('/api/nobar/rooms/:id/control', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan' });
      }
      const result = await applyNobarControlAction(sb, room, me.id, req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }
      return res.json({ ok: true, room: result.room, server_now_ms: result.server_now_ms });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal mengontrol pemutaran' });
    }
  });

  app.delete('/api/nobar/rooms/:id', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan' });
      }
      if (room.host_player_id !== me.id && !isUnlimitedOwner(me)) {
        return res.status(403).json({ error: 'Hanya host atau owner yang dapat menutup room' });
      }
      room.is_closed = true;
      room.updated_at = new Date().toISOString();
      nobarRooms.delete(room.id);
      nobarCodeToRoomId.delete(room.code.toUpperCase());
      await persistNobarRoom(sb, room);

      broadcastToNobarRoom(room.id, 'nobar:closed', {
        room_id: room.id,
        closed_by: me.username,
      });
      nobarRoomViewers.delete(room.id);
      nobarRoomSockets.delete(room.id);
      nobarAuthorizedPrivateAccess.delete(room.id);
      if (room.visibility === 'public') {
        broadcastToAll('nobar:lobby_updated', { room_id: room.id });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal menutup room nobar' });
    }
  });

  app.post('/api/nobar/rooms/:id/messages', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const gate = await requireOwnerAndChannelGate(sb, me);
      if (!gate.ok) {
        return res.status(403).json({
          error: 'OWNER_GATE_REQUIRED',
          message: gate.message,
          follows_owner: gate.follows_owner,
          joined_channel: gate.joined_channel,
        });
      }

      const roomId = String(req.params.id || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan' });
      }
      if (
        room.visibility === 'private' &&
        me.id !== room.host_player_id &&
        !isUnlimitedOwner(me) &&
        !nobarAuthorizedPrivateAccess.get(room.id)?.has(me.id) &&
        !room.authorized_player_ids?.includes(me.id)
      ) {
        return res.status(403).json({ error: 'Akses room private ditolak' });
      }

      const cleanText = String(req.body?.text || '').trim().slice(0, 600);
      const stickerUrl = sanitizeUrl(req.body?.sticker_url);
      if (!cleanText && !stickerUrl) {
        return res.status(400).json({ error: 'Pesan tidak boleh kosong' });
      }
      const stickerId =
        stickerUrl && typeof req.body?.sticker_id === 'string' && req.body.sticker_id.trim()
          ? req.body.sticker_id.trim().slice(0, 80)
          : null;
      const stickerName =
        stickerUrl && typeof req.body?.sticker_name === 'string' && req.body.sticker_name.trim()
          ? req.body.sticker_name.trim().slice(0, 48)
          : null;
      const stickerCategory =
        stickerUrl && typeof req.body?.sticker_category === 'string' && req.body.sticker_category.trim()
          ? req.body.sticker_category.trim().slice(0, 36)
          : null;
      const stickerCreator =
        stickerUrl && typeof req.body?.sticker_creator === 'string' && req.body.sticker_creator.trim()
          ? req.body.sticker_creator.trim().slice(0, 48)
          : null;

      const replyToId =
        typeof req.body?.reply_to_id === 'string' && req.body.reply_to_id.trim()
          ? req.body.reply_to_id.trim()
          : null;

      const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
      const replyOrig = replyToId ? roomMsgs.find((m) => m.id === replyToId) || null : null;

      const msg: ServerNobarMessage = {
        id: crypto.randomUUID(),
        room_id: room.id,
        player_id: me.id,
        text: cleanText,
        kind: stickerUrl ? 'sticker' : 'chat',
        ...(stickerUrl
          ? {
              sticker_url: stickerUrl,
              sticker_id: stickerId,
              sticker_name: stickerName,
              sticker_category: stickerCategory,
              sticker_creator: stickerCreator,
            }
          : {}),
        reply_to_id: replyOrig ? replyOrig.id : null,
        created_at: new Date().toISOString(),
      };
      roomMsgs.push(msg);
      if (roomMsgs.length > 250) roomMsgs.shift();
      nobarMessagesByRoom.set(room.id, roomMsgs);
      await persistNobarMessage(sb, msg);

      const pMap = await fetchNobarPlayerMap(
        sb,
        replyOrig ? [me.id, replyOrig.player_id] : [me.id],
        me
      );
      const sender = pMap.get(me.id) || attachPresenceToPlayer(compactPlayerForClient(me), me);
      const replySender = replyOrig ? pMap.get(replyOrig.player_id) : null;
      const serializedMsg = {
        ...msg,
        sender,
        reply_to: replyOrig
          ? {
              id: replyOrig.id,
              player_id: replyOrig.player_id,
              sender_name: replySender?.name || 'Pengguna',
              sender_username: replySender?.username || 'user',
              text: replyOrig.text || (replyOrig.kind === 'sticker' ? 'Stiker' : ''),
              sticker_url: replyOrig.sticker_url ? sanitizeUrl(replyOrig.sticker_url) : null,
            }
          : null,
        reactions: [],
      };

      broadcastToNobarRoom(room.id, 'nobar:message:new', {
        room_id: room.id,
        message: serializedMsg,
      });
      return res.json({ message: serializedMsg });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal mengirim pesan nobar' });
    }
  });

  app.delete('/api/nobar/rooms/:id/messages/:msgId', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const msgId = String(req.params.msgId || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan' });
      }
      const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
      const target = roomMsgs.find((m) => m.id === msgId);
      if (!target) {
        return res.status(404).json({ error: 'Pesan tidak ditemukan' });
      }
      const canDelete =
        target.player_id === me.id || room.host_player_id === me.id || isUnlimitedOwner(me);
      if (!canDelete) {
        return res.status(403).json({ error: 'Tidak memiliki izin menghapus pesan ini' });
      }

      nobarRecentlyDeletedMsgIds.set(msgId, Date.now());
      nobarMessagesByRoom.set(
        room.id,
        roomMsgs.filter((m) => m.id !== msgId)
      );
      nobarReactionsByMsg.delete(msgId);
      await deletePersistedNobarMessage(sb, msgId);

      broadcastToNobarRoom(room.id, 'nobar:message:deleted', {
        room_id: room.id,
        message_id: msgId,
      });
      return res.json({ ok: true, message_id: msgId });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal menghapus pesan nobar' });
    }
  });

  app.post('/api/nobar/rooms/:id/messages/:msgId/react', async (req: Request, res: Response) => {
    const sb = getSupabase();
    if (!sb) return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    try {
      await syncNobarFromDb(sb, 250);
      const me = await ensureOwnerAndResolvePlayer(sb, req);
      const roomId = String(req.params.id || '').trim();
      const msgId = String(req.params.msgId || '').trim();
      const room = nobarRooms.get(roomId);
      if (!room || room.is_closed) {
        return res.status(404).json({ error: 'Room nobar tidak ditemukan' });
      }
      const roomMsgs = nobarMessagesByRoom.get(room.id) || [];
      const target = roomMsgs.find((m) => m.id === msgId);
      if (!target) {
        return res.status(404).json({ error: 'Pesan tidak ditemukan' });
      }

      const rawEmoji = typeof req.body?.emoji === 'string' ? req.body.emoji.trim().slice(0, 16) : '';
      if (!rawEmoji) {
        return res.status(400).json({ error: 'Emoji reaction wajib diisi' });
      }

      let msgReactMap = nobarReactionsByMsg.get(msgId);
      if (!msgReactMap) {
        msgReactMap = new Map<string, Set<string>>();
        nobarReactionsByMsg.set(msgId, msgReactMap);
      }

      const existingSet = msgReactMap.get(rawEmoji);
      const alreadySame = Boolean(existingSet?.has(me.id));
      for (const [em, pidSet] of msgReactMap.entries()) {
        pidSet.delete(me.id);
        if (pidSet.size === 0) msgReactMap.delete(em);
      }
      if (!alreadySame) {
        if (!msgReactMap.has(rawEmoji)) msgReactMap.set(rawEmoji, new Set());
        msgReactMap.get(rawEmoji)!.add(me.id);
      }

      nobarRecentLocalReactMs.set(msgId, Date.now());
      await persistNobarMsgReactionState(sb, msgId, room.id);

      const allSerialized = await serializeNobarMessages(sb, room.id, me);
      const updatedMsg = allSerialized.find((m) => m.id === msgId);
      if (updatedMsg) {
        broadcastToNobarRoom(room.id, 'nobar:message:updated', {
          room_id: room.id,
          message: updatedMsg,
        });
      }
      return res.json({ message: updatedMsg });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      return res.status(status).json({ error: err?.message || 'Gagal memberi reaction pesan' });
    }
  });

  app.use((err: any, _req: Request, res: Response, _next: (e?: any) => void) => {
    console.error('[express error]', err);
    if (res.headersSent) return;
    const status = typeof err?.status === 'number' ? err.status : 500;
    return res.status(status).json({ error: err?.message || 'Internal server error' });
  });

  return app;
  })();
  return cachedAppPromise;
}

async function startServer() {
  let readyApp: express.Express | null = null;
  let readyError: Error | null = null;
  let initPromise: Promise<express.Express>;

  const server = http.createServer((req, res) => {
    if (readyApp) {
      readyApp(req, res);
      return;
    }
    if (readyError) {
      if (!res.headersSent) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
      }
      res.end(JSON.stringify({ error: 'Server initialization failed' }));
      return;
    }
    initPromise
      .then((app) => {
        app(req, res);
      })
      .catch(() => {
        if (!res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
        }
        if (!res.writableEnded) res.end(JSON.stringify({ error: 'Server starting' }));
      });
  });

  // Prevent reverse-proxy (nginx / Cloud Run) 502 / ERR_CONNECTION_RESET due to Node 5s default keepAliveTimeout
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = 120000;
  server.on('clientError', (_err, socket) => {
    if (socket && !socket.destroyed && socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    }
  });

  // WebSocket server on /ws attached cleanly via noServer
  const wss = new WebSocketServer({ noServer: true });
  wss.on('error', (err) => {
    console.warn('[wss] WebSocketServer warning:', err?.message || err);
  });

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {
      // Prevent unhandled socket errors during upgrade
    });
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname !== '/ws') {
        if (!socket.destroyed) socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      if (!socket.destroyed) socket.destroy();
    }
  });

  let activeListenPort = PORT;
  let retriedFallbackPort = false;

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err?.code === 'EADDRINUSE' && !retriedFallbackPort && CLI_PORT_ARG === null && activeListenPort === 8080) {
      retriedFallbackPort = true;
      activeListenPort = 3000;
      console.warn('[server] Port 8080 already in use (reverse proxy); falling back to port 3000');
      setTimeout(() => {
        server.listen(activeListenPort, '0.0.0.0', () => {
          console.log(`Nongkrong Zone server listening on http://0.0.0.0:${activeListenPort}`);
        });
      }, 50);
      return;
    }
    console.error('[server] Listen error:', err);
    process.exit(1);
  });

  server.listen(activeListenPort, '0.0.0.0', () => {
    console.log(`Nongkrong Zone server listening on http://0.0.0.0:${activeListenPort}`);
  });

  initPromise = (async () => {
    const app = await createApp();

    // Vite or Static production serving
    const isRunningUnderTsx =
      process.execArgv.some((arg) => arg.includes('tsx')) ||
      process.argv.some((arg) => arg.includes('tsx')) ||
      process.env.npm_lifecycle_event === 'dev';
    const serverDir = path.dirname(fileURLToPath(import.meta.url));
    const cwdDistDir = path.resolve(process.cwd(), 'dist');
    const localDistDir = path.resolve(serverDir, 'dist');
    const distDir = fs.existsSync(path.join(cwdDistDir, 'index.html')) ? cwdDistDir : localDistDir;
    const distIndexPath = path.join(distDir, 'index.html');

    const isProdMode =
      process.env.NODE_ENV === 'production' ||
      (!isRunningUnderTsx &&
        (Boolean(process.env.K_SERVICE || process.env.K_REVISION) || fs.existsSync(distIndexPath)));

    if (isProdMode) {
      if (fs.existsSync(distDir)) {
        app.use(
          express.static(distDir, {
            setHeaders(res, filePath) {
              if (filePath.endsWith('.html')) {
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
                res.setHeader('Pragma', 'no-cache');
              } else if (/[/\\]assets[/\\]/.test(filePath)) {
                res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
              }
            },
          })
        );
      }
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
          return next();
        }
        if (
          req.path.startsWith('/assets/') ||
          /\.(js|mjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf)$/i.test(req.path)
        ) {
          return res.status(404).end();
        }
        if (!fs.existsSync(distIndexPath)) {
          return res.status(200).send('OK');
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        return res.sendFile(distIndexPath);
      });
    } else {
      const vitePkg = 'vite';
      const { createServer: createViteServer } = await import(vitePkg);
      const vite = await createViteServer({
        server: { middlewareMode: true, allowedHosts: true, hmr: false },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }

    readyApp = app;
    return app;
  })();

  initPromise.catch((err) => {
    readyError = err instanceof Error ? err : new Error(String(err));
    console.error('[server] App init failed:', err);
  });

  const sbRealtime = getSupabase();
  const wsPlayerNameCache = new Map<string, string>();

  wss.on('connection', (ws, req) => {
    ws.on('error', () => {
      // Prevent abrupt client disconnects or malformed frames from crashing the server
    });
    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const playerId = url.searchParams.get('playerId');
    if (playerId && isUuid(playerId)) {
      const wasOnline = isPlayerOnline(playerId);
      if (!wsClients.has(playerId)) wsClients.set(playerId, new Set());
      wsClients.get(playerId)!.add(ws);
      if (!wasOnline && sbRealtime) {
        void broadcastPresenceUpdate(sbRealtime, playerId);
      }

      ws.on('message', async (raw) => {
        try {
          const parsed = JSON.parse(String(raw || ''));
          if (!parsed || typeof parsed !== 'object') return;
          if (parsed.event === 'ping') {
            playerLastSeenMap.set(playerId, new Date().toISOString());
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  event: 'pong',
                  payload: {
                    server_now_ms: Date.now(),
                    client_ts:
                      parsed.payload && typeof parsed.payload === 'object'
                        ? parsed.payload.client_ts ?? null
                        : null,
                  },
                })
              );
            }
            return;
          }
          if (parsed.event === 'nobar:subscribe' && parsed.payload && typeof parsed.payload === 'object') {
            const roomId = String((parsed.payload as Record<string, any>).room_id || '').trim();
            if (!roomId || !sbRealtime) return;
            await syncNobarFromDb(sbRealtime, 300);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ event: 'nobar:closed', payload: { room_id: roomId } }));
              }
              return;
            }
            if (
              room.visibility === 'private' &&
              room.host_player_id !== playerId &&
              !nobarAuthorizedPrivateAccess.get(roomId)?.has(playerId) &&
              !room.authorized_player_ids?.includes(playerId)
            ) {
              return;
            }
            if (!nobarRoomSockets.has(roomId)) nobarRoomSockets.set(roomId, new Set());
            nobarRoomSockets.get(roomId)!.add(ws);
            const viewerChanged = markNobarViewerActive(room, playerId);
            if (viewerChanged) {
              void persistNobarRoom(sbRealtime, room);
            }

            const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  event: 'nobar:sync',
                  payload: {
                    room: serialized,
                    server_now_ms: Date.now(),
                    actor_id: room.host_player_id,
                    action: 'subscribe',
                  },
                })
              );
            }
            if (viewerChanged) {
              broadcastToNobarRoom(roomId, 'nobar:viewer_update', {
                room_id: roomId,
                viewer_count: serialized.viewer_count,
                viewers: serialized.viewers || [],
              });
              if (room.visibility === 'public') {
                broadcastToAll('nobar:lobby_updated', { room_id: roomId });
              }
            }
            return;
          }
          if (parsed.event === 'nobar:unsubscribe' && parsed.payload && typeof parsed.payload === 'object') {
            const roomId = String((parsed.payload as Record<string, any>).room_id || '').trim();
            if (!roomId) return;
            nobarRoomSockets.get(roomId)?.delete(ws);
            const stillHasSocket = Array.from(nobarRoomSockets.get(roomId) || []).some(
              (sock) => wsClients.get(playerId)?.has(sock)
            );
            if (!stillHasSocket) {
              const room = nobarRooms.get(roomId);
              if (room && sbRealtime) {
                removeNobarViewerActive(room, playerId);
                void persistNobarRoom(sbRealtime, room);
                const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
                broadcastToNobarRoom(roomId, 'nobar:viewer_update', {
                  room_id: roomId,
                  viewer_count: serialized.viewer_count,
                  viewers: serialized.viewers || [],
                });
                if (room.visibility === 'public') {
                  broadcastToAll('nobar:lobby_updated', { room_id: roomId });
                }
              } else {
                nobarRoomViewers.get(roomId)?.delete(playerId);
              }
            }
            return;
          }
          if (parsed.event === 'nobar:control' && parsed.payload && typeof parsed.payload === 'object') {
            const p = parsed.payload as Record<string, any>;
            const roomId = String(p.room_id || '').trim();
            if (!roomId || !sbRealtime) return;
            await ensureNobarLoaded(sbRealtime);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed) return;
            await applyNobarControlAction(sbRealtime, room, playerId, p);
            return;
          }
          if (parsed.event === 'nobar:heartbeat' && parsed.payload && typeof parsed.payload === 'object') {
            const p = parsed.payload as Record<string, any>;
            const roomId = String(p.room_id || '').trim();
            if (!roomId || !sbRealtime) return;
            await ensureNobarLoaded(sbRealtime);
            const room = nobarRooms.get(roomId);
            if (!room || room.is_closed || room.host_player_id !== playerId) return;
            const reportedPos = Number(p.position_sec);
            if (!Number.isFinite(reportedPos) || reportedPos < 0) return;
            const reportedState =
              p.playback_state === 'playing' || p.playback_state === 'paused'
                ? p.playback_state
                : room.playback_state;
            const nowMs = Date.now();
            const expectedPos = computeNobarPositionSec(room, nowMs);
            if (Math.abs(reportedPos - expectedPos) > 0.65 || reportedState !== room.playback_state) {
              room.anchor_position_sec = Math.min(86400, Math.round(reportedPos * 1000) / 1000);
              room.anchor_server_ms = nowMs;
              room.playback_state = reportedState;
              room.updated_at = new Date(nowMs).toISOString();
              const lastPersist = nobarHeartbeatLastPersist.get(room.id) || 0;
              if (nowMs - lastPersist > 5000) {
                nobarHeartbeatLastPersist.set(room.id, nowMs);
                void persistNobarRoom(sbRealtime, room);
              }
              const [serialized] = await serializeNobarRooms(sbRealtime, [room], { id: playerId }, true);
              broadcastToNobarRoom(room.id, 'nobar:sync', {
                room: serialized,
                server_now_ms: nowMs,
                actor_id: playerId,
                action: 'heartbeat',
              });
            }
            return;
          }
          if (parsed.event === 'nobar:typing' && parsed.payload && typeof parsed.payload === 'object') {
            const p = parsed.payload as Record<string, any>;
            const roomId = String(p.room_id || '').trim();
            if (!roomId) return;
            const isTyping = Boolean(p.is_typing);
            let senderName = wsPlayerNameCache.get(playerId) || '';
            if (!senderName && sbRealtime) {
              const { data: pr } = await sbRealtime
                .from('players')
                .select('name, username')
                .eq('id', playerId)
                .maybeSingle();
              senderName = pr?.name || pr?.username || 'Penonton';
              wsPlayerNameCache.set(playerId, senderName);
            }
            broadcastToNobarRoom(roomId, 'nobar:typing', {
              room_id: roomId,
              sender_id: playerId,
              sender_name: senderName || 'Penonton',
              is_typing: isTyping,
            });
            return;
          }
          if (parsed.event === 'chat:typing' && parsed.payload && typeof parsed.payload === 'object') {
            const p = parsed.payload as Record<string, any>;
            const isTyping = Boolean(p.is_typing);
            let senderName = wsPlayerNameCache.get(playerId) || '';
            if (!senderName && sbRealtime) {
              const { data: pr } = await sbRealtime
                .from('players')
                .select('name, username')
                .eq('id', playerId)
                .maybeSingle();
              senderName = pr?.name || pr?.username || 'Seseorang';
              wsPlayerNameCache.set(playerId, senderName);
            }
            if (isUuid(p.receiver_id)) {
              broadcastToPlayer(String(p.receiver_id), 'chat:typing', {
                sender_id: playerId,
                sender_name: senderName || 'Seseorang',
                receiver_id: String(p.receiver_id),
                is_typing: isTyping,
              });
            } else if (isUuid(p.group_id) && sbRealtime) {
              const { data: members } = await sbRealtime
                .from('group_members')
                .select('player_id')
                .eq('group_id', String(p.group_id));
              const isMember = (members || []).some((m: any) => m.player_id === playerId);
              if (isMember) {
                for (const m of members || []) {
                  if (m.player_id !== playerId) {
                    broadcastToPlayer(m.player_id, 'chat:typing', {
                      sender_id: playerId,
                      sender_name: senderName || 'Anggota',
                      group_id: String(p.group_id),
                      is_typing: isTyping,
                    });
                  }
                }
              }
            }
          }
        } catch {
          // Ignore malformed WS payloads
        }
      });

      ws.on('close', () => {
        // Clean up any Nobar room subscriptions held by this socket
        for (const [rId, sockSet] of nobarRoomSockets.entries()) {
          if (!sockSet.has(ws)) continue;
          sockSet.delete(ws);
          if (sockSet.size === 0) nobarRoomSockets.delete(rId);
          const remainingForPlayer = Array.from(sockSet).some((s) =>
            wsClients.get(playerId)?.has(s) && s !== ws
          );
          if (!remainingForPlayer) {
            nobarRoomViewers.get(rId)?.delete(playerId);
            const room = nobarRooms.get(rId);
            if (room && sbRealtime) {
              void serializeNobarRooms(sbRealtime, [room], { id: playerId }, true)
                .then(([serialized]) => {
                  if (!serialized) return;
                  broadcastToNobarRoom(rId, 'nobar:viewer_update', {
                    room_id: rId,
                    viewer_count: serialized.viewer_count,
                    viewers: serialized.viewers || [],
                  });
                  if (room.visibility === 'public') {
                    broadcastToAll('nobar:lobby_updated', { room_id: rId });
                  }
                })
                .catch(() => {});
            }
          }
        }
        wsClients.get(playerId)?.delete(ws);
        if (wsClients.get(playerId)?.size === 0) {
          wsClients.delete(playerId);
          const offlineAt = new Date().toISOString();
          if (sbRealtime) {
            void persistLastSeen(sbRealtime, playerId, offlineAt)
              .then(() => broadcastPresenceUpdate(sbRealtime, playerId))
              .catch(() => {});
          } else {
            playerLastSeenMap.set(playerId, offlineAt);
          }
        }
      });
    }
  });

  await initPromise;

  const gracefulShutdown = () => {
    try {
      checkpointSqliteDb('TRUNCATE');
    } catch {
      // ignore
    }
    try {
      wss.close();
    } catch {
      // ignore
    }
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };
  process.once('SIGTERM', gracefulShutdown);
  process.once('SIGINT', gracefulShutdown);
}

if (!IS_SERVERLESS) {
  process.on('uncaughtException', (err) => {
    console.error('[server uncaughtException]', err);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[server unhandledRejection]', reason);
  });
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

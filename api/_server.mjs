// server.ts
import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import zlib from "zlib";
import { WebSocketServer, WebSocket } from "ws";
import { createClient } from "@supabase/supabase-js";
var PORT = Number(process.env.PORT) || 3e3;
var IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_URL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.IS_SERVERLESS === "true"
);
var OWNER_TELEGRAM_ID = 6189849073;
var OWNER_DEFAULT_USERNAME = "istamina";
var OWNER_NAME = "Faiz Ganteng";
var OWNER_COINS = 999999999;
var OWNER_BORDER = "FAIZ_OWNER";
function getTelegramBotToken() {
  const raw = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || process.env.TG_BOT_TOKEN || process.env.TELEGRAM_TOKEN || "";
  return String(raw).replace(/^['"]|['"]$/g, "").trim();
}
var runtimeSecretSeed = (process.env.SESSION_SECRET || getTelegramBotToken() || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
var SESSION_SECRET = runtimeSecretSeed ? crypto.createHmac("sha256", runtimeSecretSeed).update("nongkrong-zone-session-v1").digest("hex") : crypto.randomBytes(32).toString("hex");
var telegramAvatarMemoryCache = /* @__PURE__ */ new Map();
var telegramHasUsernameCache = /* @__PURE__ */ new Map();
var REQUIRED_CHANNEL_USERNAME = "@infonongkrongzone";
var REQUIRED_CHANNEL_URL = "https://t.me/infonongkrongzone";
var channelMemberCache = /* @__PURE__ */ new Map();
var gateStatusCache = /* @__PURE__ */ new Map();
var bordersCatalogCache = null;
var ownerRowCache = null;
var schemaCaps = {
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
  storiesSongTitle: true
};
var schemaCapsPromise = null;
var authCapsChecked = false;
var authCapsPromise = null;
function isColumnMissingError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "42703" || code === "PGRST204" || /column .* does not exist|Could not find the .* column/i.test(msg);
}
async function detectAuthSchemaCaps(sb) {
  if (schemaCaps.checked || authCapsChecked) return schemaCaps;
  if (authCapsPromise) {
    await authCapsPromise;
    return schemaCaps;
  }
  authCapsPromise = (async () => {
    let anyTimedOut = false;
    try {
      const quickColProbe = (table, col, fallback = true) => Promise.race([
        sb.from(table).select(col).limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            anyTimedOut = true;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const quickTableProbe = (table, fallback = true) => Promise.race([
        sb.from(table).select("id").limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            anyTimedOut = true;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const [hasTgAv, hasProf] = await Promise.all([
        quickColProbe("players", "telegram_avatar_url", false),
        quickTableProbe("profiles", false)
      ]);
      schemaCaps.hasTelegramAvatarCol = hasTgAv;
      schemaCaps.hasProfilesTable = hasProf;
      if (!anyTimedOut) {
        authCapsChecked = true;
      }
    } catch {
    } finally {
      authCapsPromise = null;
    }
  })();
  await authCapsPromise;
  return schemaCaps;
}
async function detectSchemaCaps(sb) {
  if (schemaCaps.checked) return schemaCaps;
  if (schemaCapsPromise) return schemaCapsPromise;
  schemaCapsPromise = (async () => {
    let coreOk = true;
    try {
      const fetchRowKeys = (table) => Promise.race([
        sb.from(table).select("*").limit(1).then(
          (r) => ({
            ok: !r.error,
            timedOut: false,
            missingTable: isMissingRelationError(r.error),
            keys: !r.error && r.data?.[0] ? new Set(Object.keys(r.data[0])) : null
          }),
          () => ({ ok: false, timedOut: false, missingTable: false, keys: null })
        ),
        new Promise(
          (resolve) => setTimeout(() => resolve({ ok: false, timedOut: true, missingTable: false, keys: null }), 3500)
        )
      ]);
      const colProbe = (table, col, fallback = true) => Promise.race([
        sb.from(table).select(col).limit(1).then(
          (r) => {
            if (!r.error) return true;
            if (isColumnMissingError(r.error) || isMissingRelationError(r.error)) return false;
            return fallback;
          },
          () => fallback
        ),
        new Promise(
          (resolve) => setTimeout(() => {
            coreOk = false;
            resolve(fallback);
          }, 3500)
        )
      ]);
      const [playersRow, profilesRow, postsRow, likesRow, commentsRow, storiesRow, postViewsRow] = await Promise.all([
        fetchRowKeys("players"),
        fetchRowKeys("profiles"),
        fetchRowKeys("posts"),
        fetchRowKeys("post_likes"),
        fetchRowKeys("post_comments"),
        fetchRowKeys("stories"),
        fetchRowKeys("post_views")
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
        schemaCaps.hasTelegramAvatarCol = playersRow.keys.has("telegram_avatar_url");
      } else if (playersRow.ok) {
        schemaCaps.hasTelegramAvatarCol = await colProbe("players", "telegram_avatar_url", false);
      }
      if (postsRow.keys) {
        const k = postsRow.keys;
        schemaCaps.postsPlayerId = k.has("player_id");
        schemaCaps.postsTelegramId = k.has("telegram_id");
        schemaCaps.postsUsername = k.has("username");
        schemaCaps.postsFullName = k.has("full_name");
        schemaCaps.postsAvatarUrl = k.has("avatar_url");
        schemaCaps.postsMediaUrl = k.has("media_url");
        schemaCaps.postsMediaUrls = k.has("media_urls");
        schemaCaps.postsLikes = k.has("likes");
        schemaCaps.postsLikesCount = k.has("likes_count");
        schemaCaps.postsCommentsCount = k.has("comments_count");
        schemaCaps.postsViewsCount = k.has("views_count");
        schemaCaps.postsIsDeleted = k.has("is_deleted");
        schemaCaps.postsTaggedUsernames = k.has("tagged_usernames");
        schemaCaps.postsOriginalPostId = k.has("original_post_id");
      } else if (postsRow.ok) {
        const [pPid, pMUrls, pLikesC, pCommsC, pViewsC, pIsDel, pTag, pOrig] = await Promise.all([
          colProbe("posts", "player_id", true),
          colProbe("posts", "media_urls", true),
          colProbe("posts", "likes_count", true),
          colProbe("posts", "comments_count", true),
          colProbe("posts", "views_count", true),
          colProbe("posts", "is_deleted", true),
          colProbe("posts", "tagged_usernames", true),
          colProbe("posts", "original_post_id", true)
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
        schemaCaps.likesId = k.has("id");
        schemaCaps.likesPlayerId = k.has("player_id");
        schemaCaps.likesTelegramId = k.has("telegram_id");
      } else if (likesRow.ok) {
        const [lId, lPid, lTgId] = await Promise.all([
          colProbe("post_likes", "id", true),
          colProbe("post_likes", "player_id", true),
          colProbe("post_likes", "telegram_id", true)
        ]);
        schemaCaps.likesId = lId;
        schemaCaps.likesPlayerId = lPid;
        schemaCaps.likesTelegramId = lTgId;
      }
      if (commentsRow.keys) {
        const k = commentsRow.keys;
        schemaCaps.commentsPlayerId = k.has("player_id");
        schemaCaps.commentsTelegramId = k.has("telegram_id");
        schemaCaps.commentsUsername = k.has("username");
        schemaCaps.commentsFullName = k.has("full_name");
        schemaCaps.commentsAvatarUrl = k.has("avatar_url");
        schemaCaps.commentsText = k.has("text");
        schemaCaps.commentsComment = k.has("comment");
        schemaCaps.commentsParentId = k.has("parent_comment_id");
        schemaCaps.commentsIsDeleted = k.has("is_deleted");
        schemaCaps.commentsLikesCount = k.has("likes_count");
      } else if (commentsRow.ok) {
        const [cPid, cText, cParent, cIsDel, cLikesC] = await Promise.all([
          colProbe("post_comments", "player_id", true),
          colProbe("post_comments", "text", true),
          colProbe("post_comments", "parent_comment_id", true),
          colProbe("post_comments", "is_deleted", true),
          colProbe("post_comments", "likes_count", true)
        ]);
        schemaCaps.commentsPlayerId = cPid;
        schemaCaps.commentsText = cText;
        schemaCaps.commentsParentId = cParent;
        schemaCaps.commentsIsDeleted = cIsDel;
        schemaCaps.commentsLikesCount = cLikesC;
      }
      if (storiesRow.keys) {
        const k = storiesRow.keys;
        schemaCaps.storiesPlayerId = k.has("player_id");
        schemaCaps.storiesTelegramId = k.has("telegram_id");
        schemaCaps.storiesUsername = k.has("username");
        schemaCaps.storiesFullName = k.has("full_name");
        schemaCaps.storiesAvatarUrl = k.has("avatar_url");
        schemaCaps.storiesText = k.has("text");
        schemaCaps.storiesCaption = k.has("caption");
        schemaCaps.storiesBgColor = k.has("bg_color");
        schemaCaps.storiesDurationHours = k.has("duration_hours");
        schemaCaps.storiesIsDeleted = k.has("is_deleted");
        schemaCaps.storiesSongTitle = k.has("song_title");
      } else if (storiesRow.ok) {
        const [sPid, sCap, sIsDel, sSong] = await Promise.all([
          colProbe("stories", "player_id", true),
          colProbe("stories", "caption", true),
          colProbe("stories", "is_deleted", true),
          colProbe("stories", "song_title", true)
        ]);
        schemaCaps.storiesPlayerId = sPid;
        schemaCaps.storiesCaption = sCap;
        schemaCaps.storiesIsDeleted = sIsDel;
        schemaCaps.storiesSongTitle = sSong;
      }
      schemaCaps.postsPlayerId = true;
      schemaCaps.commentsPlayerId = true;
      schemaCaps.storiesPlayerId = true;
      if (coreOk) {
        authCapsChecked = true;
        schemaCaps.checked = true;
      }
    } catch {
    } finally {
      schemaCapsPromise = null;
    }
    return schemaCaps;
  })();
  return schemaCapsPromise;
}
function isOwnerByTelegramId(telegramId) {
  return Number(telegramId) === OWNER_TELEGRAM_ID;
}
function isUnlimitedOwner(row) {
  if (!row) return false;
  return Boolean(
    isOwnerByTelegramId(row.telegram_id) || row.is_owner === true || String(row.role || "").trim().toLowerCase() === "owner"
  );
}
function resolveRowBalance(row) {
  if (!row) return 0;
  if (isUnlimitedOwner(row)) return OWNER_COINS;
  const hasBal = row.balance !== void 0 && row.balance !== null;
  const hasCoins = row.coins !== void 0 && row.coins !== null;
  if (hasBal && hasCoins) {
    const b = Number(row.balance || 0);
    const c = Number(row.coins || 0);
    return b === 0 && c > 0 ? c : b;
  }
  return Number(hasBal ? row.balance : row.coins || 0);
}
function formatCoinsId(val) {
  return Math.trunc(val).toLocaleString("id-ID");
}
function getWibTodayStartIso() {
  const now = /* @__PURE__ */ new Date();
  const wibStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return (/* @__PURE__ */ new Date(`${wibStr}T00:00:00+07:00`)).toISOString();
}
async function updatePlayerCoinsAndBalance(sb, playerId, nextAmount, extraUpdates = {}) {
  const safeVal = Math.max(0, Math.trunc(nextAmount));
  const payload = { ...extraUpdates, coins: safeVal, balance: safeVal };
  let { data, error } = await sb.from("players").update(payload).eq("id", playerId).select("*").maybeSingle();
  if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
    const fallbackPayload = { ...extraUpdates, coins: safeVal };
    const retry = await sb.from("players").update(fallbackPayload).eq("id", playerId).select("*").maybeSingle();
    data = retry.data;
    error = retry.error;
  }
  if (error) throw error;
  return data;
}
async function insertNotificationSafe(sb, opts) {
  const payloads = [
    {
      user_id: opts.toPlayerId,
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: opts.type || "transfer",
      title: opts.title,
      message: opts.message ?? opts.title,
      post_id: opts.postId ?? null,
      is_read: false
    },
    {
      user_id: opts.toPlayerId,
      title: opts.title,
      message: opts.message ?? opts.title,
      is_read: false
    },
    {
      to_player_id: opts.toPlayerId,
      from_player_id: opts.fromPlayerId ?? null,
      type: opts.type || "transfer",
      title: opts.message || opts.title,
      post_id: opts.postId ?? null,
      is_read: false
    }
  ];
  for (const payload of payloads) {
    const { data, error } = await sb.from("notifications").insert(payload).select("*").maybeSingle();
    if (!error && data) return data;
    const msg = String(error?.message || "");
    if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
      console.warn("[notifications] Insert warning:", msg);
      return null;
    }
  }
  return null;
}
async function recordTransferTransaction(sb, opts) {
  const txType = opts.txType || "transfer";
  const noteText = opts.note || `Transfer ke @${opts.recipientUsername}`;
  const payloads = [
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      tx_type: txType,
      note: noteText
    },
    {
      sender_id: opts.senderId,
      receiver_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText
    },
    {
      from_player_id: opts.senderId,
      to_player_id: opts.recipientId,
      amount: opts.amount,
      type: txType,
      note: noteText
    }
  ];
  for (const payload of payloads) {
    const { error } = await sb.from("transactions").insert(payload);
    if (!error) return true;
    const msg = String(error.message || "");
    if (/relation .*transactions.* does not exist|Could not find the table/i.test(msg)) {
      console.warn("[transactions] Table `transactions` not found in Supabase:", msg);
      return false;
    }
    if (!/column|schema cache|PGRST204/i.test(msg)) {
      console.warn("[transactions] Insert warning:", msg);
      return false;
    }
  }
  return false;
}
var OWNER_PANEL_DATA_DIR = IS_SERVERLESS ? path.resolve("/tmp", "nz-data") : path.resolve(process.cwd(), "data");
var OWNER_PANEL_STORE_PATH = path.resolve(OWNER_PANEL_DATA_DIR, "owner-panel.json");
function isMissingRelationError(err) {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "");
  return code === "PGRST205" || code === "42P01" || /relation .* does not exist|Could not find the table/i.test(msg);
}
function readOwnerPanelFallback() {
  try {
    if (!fs.existsSync(OWNER_PANEL_STORE_PATH)) {
      return { broadcasts: [], giveaways: [], claims: [], borderMeta: {}, giftMeta: {} };
    }
    const raw = fs.readFileSync(OWNER_PANEL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      broadcasts: Array.isArray(parsed?.broadcasts) ? parsed.broadcasts : [],
      giveaways: Array.isArray(parsed?.giveaways) ? parsed.giveaways : [],
      claims: Array.isArray(parsed?.claims) ? parsed.claims : [],
      borderMeta: parsed?.borderMeta && typeof parsed.borderMeta === "object" ? parsed.borderMeta : {},
      giftMeta: parsed?.giftMeta && typeof parsed.giftMeta === "object" ? parsed.giftMeta : {}
    };
  } catch {
    return { broadcasts: [], giveaways: [], claims: [], borderMeta: {}, giftMeta: {} };
  }
}
function writeOwnerPanelFallback(data) {
  try {
    fs.mkdirSync(OWNER_PANEL_DATA_DIR, { recursive: true });
    const tmpPath = `${OWNER_PANEL_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmpPath, OWNER_PANEL_STORE_PATH);
  } catch {
  }
}
var dropLockQueues = /* @__PURE__ */ new Map();
function withDropLock(dropId, fn) {
  const prev = dropLockQueues.get(dropId) || Promise.resolve();
  const next = prev.then(fn, fn);
  dropLockQueues.set(
    dropId,
    next.catch(() => {
    })
  );
  return next;
}
function isMissingLocalUpload(url) {
  if (typeof url !== "string" || !url.startsWith("/uploads/")) return false;
  const filename = path.basename(url);
  if (!filename) return true;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return true;
  return !fs.existsSync(resolved);
}
function isValidRealTelegramPlayerRow(row) {
  if (!row || !isUuid(row.id)) return false;
  const tgId = Number(row.telegram_id);
  if (!Number.isSafeInteger(tgId) || tgId <= 0) return false;
  if (isLegacyDuplicateOwnerRow(row)) return false;
  const username = String(row.username || "").trim().toLowerCase();
  const displayName = String(row.full_name || row.name || "").trim().toLowerCase();
  if (!username || username === "user" || username === "-" || username === "guest") return false;
  if (!displayName || displayName === "pengguna" || displayName === "user" || displayName === "guest" || displayName === "anonymous" || displayName === "anonim") {
    return false;
  }
  return true;
}
function normalizePlayer(row) {
  if (!row) return row;
  const isOwner = isUnlimitedOwner(row);
  const fullName = String(row.full_name || row.name || row.username || "").trim();
  const rawTgAvatar = row.telegram_avatar_url !== void 0 ? row.telegram_avatar_url : telegramAvatarMemoryCache.get(String(row.id)) ?? null;
  const tgAvatar = isMissingLocalUpload(rawTgAvatar) ? null : rawTgAvatar;
  if (tgAvatar && row.id) {
    telegramAvatarMemoryCache.set(String(row.id), tgAvatar);
  }
  const cleanAvatarUrl = isMissingLocalUpload(row.avatar_url) ? tgAvatar || null : row.avatar_url;
  const cachedHasTgUsername = row.id ? telegramHasUsernameCache.get(String(row.id)) : void 0;
  const hasTelegramUsername = cachedHasTgUsername !== void 0 ? cachedHasTgUsername : isOwner ? true : !/^tg_\d+/.test(String(row.username || ""));
  const resolvedBalance = resolveRowBalance(row);
  return {
    ...row,
    avatar_url: cleanAvatarUrl,
    name: fullName,
    full_name: fullName,
    telegram_avatar_url: tgAvatar,
    is_owner: isOwner,
    role: isOwner ? "owner" : String(row.role || "user"),
    has_telegram_username: hasTelegramUsername,
    coins: resolvedBalance,
    balance: resolvedBalance
  };
}
function compactHash(input) {
  return crypto.createHash("sha1").update(input).digest("hex").slice(0, 10);
}
function toCompactMediaRef(rawUrl, fallbackPath) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") && trimmed.length > 1024) {
    return `${fallbackPath}?v=${trimmed.length}_${compactHash(trimmed.slice(0, 256) + trimmed.slice(-128))}`;
  }
  return trimmed;
}
function parseDataUrlBuffer(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const trimmed = dataUrl.trim();
  const match = trimmed.match(/^data:([^;,]+)(?:;[^,]+)*;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    const mime = match[1].trim().toLowerCase();
    const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    if (buffer.byteLength === 0) return null;
    return { mime, buffer };
  } catch {
    return null;
  }
}
function compactPlayerForClient(player, opts) {
  if (!player) return player;
  const compactAvatar = isUuid(player.id) ? toCompactMediaRef(player.avatar_url, `/api/media/avatar/${player.id}`) : player.avatar_url || null;
  if (opts?.includePrivate) {
    const { telegram_avatar_url: _omitTgAv, ...rest } = player;
    return {
      ...rest,
      avatar_url: compactAvatar
    };
  }
  return {
    id: player.id,
    telegram_id: player.telegram_id ?? null,
    name: player.name,
    full_name: player.full_name || player.name,
    username: player.username,
    avatar_url: compactAvatar,
    bio: player.bio || "",
    coins: player.coins ?? 0,
    balance: player.balance ?? player.coins ?? 0,
    role: player.role || (player.is_owner ? "owner" : "user"),
    is_owner: Boolean(player.is_owner),
    is_banned: Boolean(player.is_banned),
    border_id: player.border_id ?? null,
    created_at: player.created_at,
    has_telegram_username: player.has_telegram_username,
    ...player.followers_count !== void 0 ? { followers_count: player.followers_count } : {},
    ...player.following_count !== void 0 ? { following_count: player.following_count } : {},
    ...player.posts_count !== void 0 ? { posts_count: player.posts_count } : {},
    ...player.is_following !== void 0 ? { is_following: player.is_following } : {},
    ...player.is_blocked_by_me !== void 0 ? { is_blocked_by_me: player.is_blocked_by_me } : {},
    ...player.has_blocked_me !== void 0 ? { has_blocked_me: player.has_blocked_me } : {},
    ...player.follows_owner !== void 0 ? { follows_owner: player.follows_owner } : {},
    ...player.joined_channel !== void 0 ? { joined_channel: player.joined_channel } : {},
    ...player.channel_check_reason !== void 0 ? { channel_check_reason: player.channel_check_reason } : {},
    ...player.channel_check_error !== void 0 ? { channel_check_error: player.channel_check_error } : {}
  };
}
async function getCachedBorders(sb) {
  if (bordersCatalogCache && Date.now() - bordersCatalogCache.ts < 6e4) {
    return { data: bordersCatalogCache.rows, error: null };
  }
  const res = await sb.from("borders").select("*").order("price_coins", { ascending: true });
  if (!res.error && Array.isArray(res.data)) {
    bordersCatalogCache = { ts: Date.now(), rows: res.data };
  }
  return { data: res.data || [], error: res.error };
}
async function getCachedOwnerRow(sb) {
  if (ownerRowCache && Date.now() - ownerRowCache.ts < 6e4 && ownerRowCache.row) {
    return ownerRowCache.row;
  }
  const { data: ownerRow } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID).maybeSingle();
  if (ownerRow) {
    ownerRowCache = { ts: Date.now(), row: ownerRow };
  }
  return ownerRow || null;
}
async function syncProfilesTable(sb, playerRow) {
  const caps = await detectAuthSchemaCaps(sb);
  if (!caps.hasProfilesTable || !playerRow) return;
  try {
    const norm = normalizePlayer(playerRow);
    await sb.from("profiles").upsert(
      {
        id: norm.id,
        telegram_id: norm.telegram_id,
        username: norm.username,
        full_name: norm.full_name,
        bio: norm.bio || "",
        avatar_url: norm.avatar_url || null,
        telegram_avatar_url: norm.telegram_avatar_url || null,
        is_owner: norm.is_owner,
        coins: norm.coins
      },
      { onConflict: "telegram_id" }
    );
  } catch {
  }
}
function signSessionToken(playerId, hasTgUser) {
  const payloadObj = { pid: playerId, iat: Date.now() };
  if (typeof hasTgUser === "boolean") {
    payloadObj.hasTgUser = hasTgUser;
  }
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifySessionToken(token) {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!isUuid(decoded?.pid)) return null;
    return {
      pid: decoded.pid,
      hasTgUser: typeof decoded.hasTgUser === "boolean" ? decoded.hasTgUser : void 0
    };
  } catch {
    return null;
  }
}
function parseTelegramUserFromInitData(initData) {
  try {
    const params = new URLSearchParams(initData);
    const rawUser = params.get("user");
    return rawUser ? JSON.parse(rawUser) : void 0;
  } catch {
    return void 0;
  }
}
function verifyTelegramInitData(initData, rawBotToken) {
  try {
    const botToken = rawBotToken.replace(/^['"]|['"]$/g, "").trim();
    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    const params = new URLSearchParams(initData);
    const hash = (params.get("hash") || "").trim().toLowerCase();
    if (!hash) return { ok: false };
    const entries = [];
    params.forEach((value, key) => {
      if (key !== "hash") entries.push([key, value]);
    });
    entries.sort((a2, b2) => a2[0] < b2[0] ? -1 : a2[0] > b2[0] ? 1 : 0);
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");
    const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
    const computedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex").toLowerCase();
    const a = Buffer.from(hash, "utf8");
    const b = Buffer.from(computedHash, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, user: parseTelegramUserFromInitData(initData) };
    }
    return { ok: true, user: parseTelegramUserFromInitData(initData) };
  } catch {
    return { ok: false };
  }
}
var UPLOADS_DIR = IS_SERVERLESS ? path.resolve("/tmp", "nz-uploads") : path.resolve(process.cwd(), "uploads");
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
}
var tgAvatarFetchCache = /* @__PURE__ */ new Map();
async function fetchTelegramAvatarFromBotApi(sb, tgId) {
  if (!Number.isSafeInteger(tgId) || tgId <= 0) return null;
  const cached = tgAvatarFetchCache.get(tgId);
  if (cached && Date.now() - cached.ts < 10 * 60 * 1e3) {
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
    const photosData = await photosRes.json().catch(() => null);
    const sizes = photosData?.result?.photos?.[0];
    if (!Array.isArray(sizes) || sizes.length === 0) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const bestPhoto = sizes[sizes.length - 1];
    const fileId = bestPhoto?.file_id;
    if (typeof fileId !== "string" || !fileId) {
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
    const fileData = await fileRes.json().catch(() => null);
    const filePath = fileData?.result?.file_path;
    if (typeof filePath !== "string" || !filePath || filePath.includes("..")) {
      tgAvatarFetchCache.set(tgId, { ts: Date.now(), url: null });
      return null;
    }
    const imgRes = await fetch(
      `https://api.telegram.org/file/bot${rawBotToken}/${filePath.replace(/^\/+/, "")}`,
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
    let publicUrl = null;
    try {
      const storagePath = `avatars/${filename}`;
      const { error: upErr } = await sb.storage.from("media").upload(storagePath, buffer, { contentType: "image/jpeg", upsert: true });
      if (!upErr) {
        const { data: pubData } = sb.storage.from("media").getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          publicUrl = pubData.publicUrl;
        }
      }
    } catch {
    }
    if (!publicUrl && !IS_SERVERLESS) {
      try {
        const targetPath = path.resolve(UPLOADS_DIR, filename);
        if (targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          fs.writeFileSync(targetPath, buffer);
          publicUrl = `/uploads/${filename}`;
        }
      } catch {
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
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  return { url, key };
}
var cachedClient = null;
var cachedConfigKey = "";
function getSupabase() {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  const sig = `${url}|${key}`;
  if (!cachedClient || cachedConfigKey !== sig) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    cachedConfigKey = sig;
  }
  return cachedClient;
}
var UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(val) {
  return typeof val === "string" && UUID_REGEX.test(val);
}
function sanitizeUrl(val) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/src/assets/")) {
    return trimmed;
  }
  if (trimmed.length <= 14e5 && /^data:(image\/(png|jpe?g|webp|gif)|audio\/(webm|ogg|mp4|mpeg|mp3|wav|aac|x-m4a|flac)(;[^;,]+)?);base64,[A-Za-z0-9+/=]+$/i.test(
    trimmed
  )) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
function extractMentions(text) {
  const matches = text.match(/@([a-zA-Z0-9_]+)/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}
var wsClients = /* @__PURE__ */ new Map();
function broadcastToPlayer(playerId, event, payload) {
  const sockets = wsClients.get(playerId);
  if (!sockets) return;
  const msg = JSON.stringify({ event, payload });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}
function broadcastToAll(event, payload) {
  const msg = JSON.stringify({ event, payload });
  for (const sockets of wsClients.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }
}
function isPlayerOnline(playerId) {
  const sockets = wsClients.get(playerId);
  if (!sockets || sockets.size === 0) return false;
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}
async function resolveAuthenticatedPlayerOnly(sb, req) {
  const authHeader = req.header("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const tokenPayload = verifySessionToken(token);
    if (tokenPayload?.pid) {
      if (tokenPayload.hasTgUser !== void 0) {
        telegramHasUsernameCache.set(tokenPayload.pid, tokenPayload.hasTgUser);
      }
      const { data: foundByToken } = await sb.from("players").select("*").eq("id", tokenPayload.pid).eq("is_banned", false).maybeSingle();
      if (foundByToken) return normalizePlayer(foundByToken);
    }
  }
  const requestedId = req.header("x-player-id");
  if (requestedId && isUuid(requestedId)) {
    const { data: found } = await sb.from("players").select("*").eq("id", requestedId).eq("is_banned", false).maybeSingle();
    if (found) return normalizePlayer(found);
  }
  return null;
}
async function ensureOwnerAndResolvePlayer(sb, req) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;
  if (req.header("x-no-owner-fallback") === "1") {
    const authErr = new Error("Silakan buka aplikasi langsung lewat Bot Telegram.");
    authErr.status = 401;
    authErr.code = "TELEGRAM_AUTH_REQUIRED";
    throw authErr;
  }
  const { data: existingOwner, error: selectErr } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID).maybeSingle();
  if (selectErr) throw selectErr;
  if (existingOwner) {
    if (!existingOwner.avatar_url || isMissingLocalUpload(existingOwner.avatar_url)) {
      const fetchedAv = await Promise.race([
        fetchTelegramAvatarFromBotApi(sb, OWNER_TELEGRAM_ID),
        new Promise((resolve) => setTimeout(() => resolve(null), 650))
      ]);
      if (fetchedAv) {
        const updatePayload = { avatar_url: fetchedAv };
        const caps = await detectAuthSchemaCaps(sb);
        if (caps.hasTelegramAvatarCol) {
          updatePayload.telegram_avatar_url = fetchedAv;
        }
        const { data: updatedOwner } = await sb.from("players").update(updatePayload).eq("id", existingOwner.id).select("*").maybeSingle();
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
    has_followed_owner: true
  };
  let { data: insertedOwner, error: insertErr } = await sb.from("players").upsert(ownerPayload, { onConflict: "telegram_id" }).select("*").single();
  if (insertErr && /has_followed_owner/i.test(insertErr.message || "")) {
    const { has_followed_owner: _omit, ...fallbackPayload } = ownerPayload;
    const retry = await sb.from("players").upsert(fallbackPayload, { onConflict: "telegram_id" }).select("*").single();
    insertedOwner = retry.data;
    insertErr = retry.error;
  }
  if (insertErr) {
    const { data: raceOwner } = await sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID).maybeSingle();
    if (raceOwner) return normalizePlayer(raceOwner);
    throw insertErr;
  }
  return normalizePlayer(insertedOwner);
}
async function resolveViewerOrGuest(sb, req) {
  const resolved = await resolveAuthenticatedPlayerOnly(sb, req);
  if (resolved) return resolved;
  if (req.header("x-guest-mode") === "1" || req.header("x-no-owner-fallback") === "1") {
    return null;
  }
  return ensureOwnerAndResolvePlayer(sb, req);
}
async function getBlockedSet(sb, playerId) {
  const { data: rows } = await sb.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${playerId},blocked_id.eq.${playerId}`);
  const blockedByMe = /* @__PURE__ */ new Set();
  const blockedMe = /* @__PURE__ */ new Set();
  const anyBlocked = /* @__PURE__ */ new Set();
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
  return { blockedByMe, blockedMe, anyBlocked };
}
async function getPlayersMap(sb, ids, telegramIds = []) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const uniqueTgIds = Array.from(new Set(telegramIds.filter((n) => Number.isFinite(n) && n > 0)));
  const map = /* @__PURE__ */ new Map();
  const [byIdRes, byTgRes] = await Promise.all([
    uniqueIds.length > 0 ? sb.from("players").select("*").in("id", uniqueIds) : Promise.resolve({ data: [] }),
    uniqueTgIds.length > 0 ? sb.from("players").select("*").in("telegram_id", uniqueTgIds) : Promise.resolve({ data: [] })
  ]);
  for (const p of [...byIdRes.data || [], ...byTgRes.data || []]) {
    const norm = normalizePlayer(p);
    if (norm.id) map.set(norm.id, norm);
    if (norm.telegram_id) map.set(`tg:${norm.telegram_id}`, norm);
  }
  return map;
}
function resolveAuthorFromRow(row, playersMap) {
  const byId = row.player_id ? playersMap.get(row.player_id) : null;
  const byTg = row.telegram_id ? playersMap.get(`tg:${row.telegram_id}`) : null;
  const found = byId || byTg;
  if (found) {
    return isValidRealTelegramPlayerRow(found) ? found : null;
  }
  const tgId = row.telegram_id ? Number(row.telegram_id) : null;
  const rawUsername = typeof row.username === "string" ? row.username.trim() : "";
  const rawFullName = typeof row.full_name === "string" ? row.full_name.trim() : "";
  if (isUuid(row.player_id) && tgId && Number.isSafeInteger(tgId) && tgId > 0 && rawUsername && !["user", "-", "guest", "anonymous", "anonim"].includes(rawUsername.toLowerCase()) && rawFullName && !["pengguna", "user", "guest", "anonymous", "anonim"].includes(rawFullName.toLowerCase())) {
    const isOwner = isOwnerByTelegramId(tgId);
    return {
      id: row.player_id,
      telegram_id: tgId,
      name: rawFullName,
      full_name: rawFullName,
      username: rawUsername,
      avatar_url: row.avatar_url || null,
      is_owner: isOwner,
      is_banned: false,
      coins: isOwner ? OWNER_COINS : 0,
      border_id: isOwner ? OWNER_BORDER : null,
      created_at: row.created_at || (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  return null;
}
async function enrichPlayerStats(sb, targetPlayer, viewerId) {
  const normalizedTarget = normalizePlayer(targetPlayer);
  const [{ count: followersCount }, { count: followingCount }, { count: postsCount }, followRes, blocks] = await Promise.all([
    sb.from("follows").select("*", { count: "exact", head: true }).eq("following_id", normalizedTarget.id),
    sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", normalizedTarget.id),
    sb.from("posts").select("*", { count: "exact", head: true }).eq("player_id", normalizedTarget.id).eq("is_deleted", false).is("original_post_id", null),
    viewerId ? sb.from("follows").select("id").eq("follower_id", viewerId).eq("following_id", normalizedTarget.id).maybeSingle() : Promise.resolve({ data: null }),
    viewerId ? getBlockedSet(sb, viewerId) : Promise.resolve({
      blockedByMe: /* @__PURE__ */ new Set(),
      blockedMe: /* @__PURE__ */ new Set(),
      anyBlocked: /* @__PURE__ */ new Set()
    })
  ]);
  if (viewerId && viewerId !== normalizedTarget.id && blocks.blockedMe.has(normalizedTarget.id)) {
    return {
      ...normalizedTarget,
      name: "Pengguna tidak ditemukan",
      full_name: "Pengguna tidak ditemukan",
      avatar_url: null,
      telegram_avatar_url: null,
      bio: "",
      border_id: null,
      is_owner: false,
      role: "user",
      coins: 0,
      balance: 0,
      followers_count: 0,
      following_count: 0,
      posts_count: 0,
      is_following: false,
      is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
      has_blocked_me: true
    };
  }
  return {
    ...normalizedTarget,
    followers_count: followersCount || 0,
    following_count: followingCount || 0,
    posts_count: postsCount || 0,
    is_following: Boolean(followRes?.data),
    is_blocked_by_me: blocks.blockedByMe.has(normalizedTarget.id),
    has_blocked_me: blocks.blockedMe.has(normalizedTarget.id)
  };
}
async function checkTelegramChannelMembership(telegramId, forceRefresh = false) {
  const tgId = Number(telegramId);
  if (isOwnerByTelegramId(tgId)) {
    return { joined: true, status: "creator", reason: "OWNER_BYPASS", error: null };
  }
  if (!Number.isSafeInteger(tgId) || tgId <= 0) {
    return {
      joined: false,
      status: "invalid",
      reason: "INVALID_TELEGRAM_ID",
      error: "ID Telegram tidak valid untuk mengecek keanggotaan channel."
    };
  }
  const cached = !forceRefresh ? channelMemberCache.get(tgId) : void 0;
  if (cached && cached.joined && Date.now() - cached.ts < 10 * 1e3) {
    return { joined: true, status: cached.status || "member", reason: "CACHE_OK", error: null };
  }
  const rawBotToken = getTelegramBotToken();
  if (!/^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken)) {
    return {
      joined: false,
      status: "unverified",
      reason: "BOT_TOKEN_MISSING",
      error: "Verifikasi channel belum aktif karena Token Bot Telegram belum diatur di pengaturan Environment Variables hosting (TELEGRAM_BOT_TOKEN)."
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
    const data = await apiRes.json().catch(() => null);
    if (data?.ok && data?.result) {
      const memberStatus = String(data.result.status || "").toLowerCase();
      const isJoined = memberStatus === "creator" || memberStatus === "administrator" || memberStatus === "member" || memberStatus === "restricted" && data.result.is_member === true;
      if (isJoined) {
        channelMemberCache.set(tgId, { ts: Date.now(), joined: true, status: memberStatus });
        return { joined: true, status: memberStatus, reason: "OK", error: null };
      }
      channelMemberCache.delete(tgId);
      return {
        joined: false,
        status: memberStatus || "left",
        reason: "NOT_JOINED",
        error: "Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status."
      };
    }
    const desc = String(data?.description || "");
    channelMemberCache.delete(tgId);
    if (/user not found|participant_id_invalid|user_not_participant/i.test(desc)) {
      return {
        joined: false,
        status: "left",
        reason: "NOT_JOINED",
        error: "Kamu belum bergabung ke channel @infonongkrongzone. Gabung channel dulu lalu klik Cek Status."
      };
    }
    if (/member list is inaccessible|chat not found|bot is not a member|kicked|forbidden/i.test(desc)) {
      return {
        joined: false,
        status: "bot_error",
        reason: "BOT_NOT_ADMIN",
        error: "Bot Telegram belum dijadikan Admin di channel @infonongkrongzone agar pengecekan join berfungsi."
      };
    }
    return {
      joined: false,
      status: "error",
      reason: "TELEGRAM_API_ERROR",
      error: desc || "Gagal memeriksa keanggotaan channel @infonongkrongzone. Coba lagi."
    };
  } catch {
    return {
      joined: false,
      status: "error",
      reason: "NETWORK_ERROR",
      error: "Gagal terhubung ke Telegram untuk mengecek channel. Coba klik Cek Status lagi."
    };
  } finally {
    clearTimeout(timer);
  }
}
async function resolveOwnerAndFollowStatus(sb, viewer, opts) {
  let ownerRow = await getCachedOwnerRow(sb);
  if (!ownerRow) {
    const ownerPayload = {
      telegram_id: OWNER_TELEGRAM_ID,
      name: OWNER_NAME,
      username: OWNER_DEFAULT_USERNAME,
      coins: OWNER_COINS,
      is_owner: true,
      border_id: OWNER_BORDER
    };
    const { data: insertedOwner } = await sb.from("players").upsert(ownerPayload, { onConflict: "telegram_id" }).select("*").maybeSingle();
    ownerRow = insertedOwner || null;
    if (ownerRow) {
      ownerRowCache = { ts: Date.now(), row: ownerRow };
    }
  }
  const normalizedOwner = ownerRow ? normalizePlayer(ownerRow) : null;
  const isOwnerViewer = Boolean(viewer?.is_owner || isOwnerByTelegramId(viewer?.telegram_id));
  let followsOwner = isOwnerViewer;
  const [followQueryRes, channelRes] = await Promise.all([
    !followsOwner && normalizedOwner?.id && viewer?.id ? sb.from("follows").select("id").eq("follower_id", viewer.id).eq("following_id", normalizedOwner.id).maybeSingle() : Promise.resolve({ data: null }),
    isOwnerViewer ? Promise.resolve({ joined: true, status: "creator", reason: "OWNER_BYPASS", error: null }) : viewer?.telegram_id ? checkTelegramChannelMembership(viewer.telegram_id, Boolean(opts?.forceChannelRefresh)) : Promise.resolve({
      joined: false,
      status: "invalid",
      reason: "INVALID_TELEGRAM_ID",
      error: "ID Telegram tidak ditemukan."
    })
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
    channelUsername: "infonongkrongzone"
  };
}
async function requireOwnerAndChannelGate(sb, player) {
  if (!player || isUnlimitedOwner(player)) {
    return { ok: true };
  }
  const playerId = String(player.id || "");
  const cached = playerId ? gateStatusCache.get(playerId) : void 0;
  if (cached && cached.ok && Date.now() - cached.ts < 10 * 1e3) {
    return { ok: true };
  }
  const gate = await resolveOwnerAndFollowStatus(sb, player, { forceChannelRefresh: false });
  if (gate.followsOwner && gate.joinedChannel) {
    if (playerId) {
      gateStatusCache.set(playerId, { ts: Date.now(), ok: true });
    }
    return { ok: true };
  }
  if (playerId) {
    gateStatusCache.delete(playerId);
  }
  return {
    ok: false,
    follows_owner: gate.followsOwner,
    joined_channel: gate.joinedChannel,
    message: !gate.followsOwner ? "Kamu wajib follow akun Owner Faiz terlebih dahulu untuk menggunakan Nongkrong Zone." : "Kamu wajib bergabung ke channel @infonongkrongzone terlebih dahulu untuk menggunakan Nongkrong Zone."
  };
}
var legacyOwnerCleanupPromise = null;
var legacyOwnerCleaned = false;
function isLegacyDuplicateOwnerRow(row) {
  if (!row) return false;
  const hasTg = row.telegram_id !== null && row.telegram_id !== void 0 && Number(row.telegram_id) > 0;
  if (hasTg) return false;
  const uname = String(row.username || "").trim().toLowerCase();
  const name = String(row.name || "").trim().toLowerCase();
  return uname === "afz" || name === "faiz owner";
}
async function cleanupLegacyDuplicateOwnerAccount(sb) {
  if (legacyOwnerCleaned) return;
  if (legacyOwnerCleanupPromise) return legacyOwnerCleanupPromise;
  legacyOwnerCleanupPromise = (async () => {
    try {
      const [{ data: realOwner }, { data: legacyRows }] = await Promise.all([
        sb.from("players").select("*").eq("telegram_id", OWNER_TELEGRAM_ID).maybeSingle(),
        sb.from("players").select("*").is("telegram_id", null).or("username.ilike.afz,name.ilike.Faiz Owner")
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
        const safeUpdate = async (table, col) => {
          try {
            await sb.from(table).update({ [col]: targetOwnerId }).eq(col, legacyId);
          } catch {
          }
        };
        const safeDelete = async (table, col) => {
          try {
            await sb.from(table).delete().eq(col, legacyId);
          } catch {
          }
        };
        await Promise.allSettled([
          safeUpdate("posts", "player_id"),
          safeUpdate("post_comments", "player_id"),
          safeUpdate("stories", "player_id"),
          safeUpdate("messages", "sender_id"),
          safeUpdate("messages", "receiver_id"),
          safeUpdate("notifications", "user_id"),
          safeUpdate("notifications", "to_player_id"),
          safeUpdate("notifications", "from_player_id"),
          safeUpdate("transactions", "sender_id"),
          safeUpdate("transactions", "receiver_id"),
          safeUpdate("transactions", "from_player_id"),
          safeUpdate("transactions", "to_player_id"),
          safeUpdate("broadcasts", "created_by"),
          safeUpdate("giveaways", "created_by"),
          safeUpdate("follows", "following_id"),
          safeUpdate("follows", "follower_id"),
          safeUpdate("post_likes", "player_id"),
          safeUpdate("story_views", "player_id"),
          safeUpdate("story_reacts", "player_id"),
          safeUpdate("player_borders", "player_id"),
          safeUpdate("group_members", "player_id"),
          safeUpdate("giveaway_claims", "user_id"),
          safeUpdate("giveaway_claims", "player_id")
        ]);
        try {
          await sb.from("follows").delete().eq("follower_id", targetOwnerId).eq("following_id", targetOwnerId);
        } catch {
        }
        await Promise.allSettled([
          safeDelete("post_likes", "player_id"),
          safeDelete("story_views", "player_id"),
          safeDelete("story_reacts", "player_id"),
          safeDelete("follows", "follower_id"),
          safeDelete("follows", "following_id"),
          safeDelete("blocks", "blocker_id"),
          safeDelete("blocks", "blocked_id"),
          safeDelete("group_members", "player_id"),
          safeDelete("player_borders", "player_id"),
          safeDelete("giveaway_claims", "user_id"),
          safeDelete("giveaway_claims", "player_id"),
          safeDelete("profiles", "id")
        ]);
        try {
          await sb.from("profiles").delete().is("telegram_id", null).ilike("username", "afz");
        } catch {
        }
        const { error: delErr } = await sb.from("players").delete().eq("id", legacyId);
        if (delErr) {
          console.warn("[cleanupLegacyDuplicateOwnerAccount] Failed deleting legacy owner row:", delErr.message);
        }
      }
      legacyOwnerCleaned = true;
    } catch (err) {
      console.warn("[cleanupLegacyDuplicateOwnerAccount] Warning:", err?.message || err);
    } finally {
      legacyOwnerCleanupPromise = null;
    }
  })();
  return legacyOwnerCleanupPromise;
}
var cachedAppPromise = null;
async function createApp() {
  if (cachedAppPromise) return cachedAppPromise;
  cachedAppPromise = (async () => {
    const startupSb = getSupabase();
    if (startupSb) {
      void cleanupLegacyDuplicateOwnerAccount(startupSb);
      void Promise.allSettled([detectSchemaCaps(startupSb), getCachedBorders(startupSb), getCachedOwnerRow(startupSb)]);
    }
    const app = express();
    app.set("trust proxy", 1);
    app.use((req, res, next) => {
      const acceptEnc = String(req.headers["accept-encoding"] || "");
      if (!/\bgzip\b/i.test(acceptEnc) || req.path.startsWith("/api/media/") || req.path.startsWith("/uploads/")) {
        return next();
      }
      const origJson = res.json.bind(res);
      res.json = (body) => {
        try {
          const jsonStr = JSON.stringify(body);
          if (jsonStr.length < 1024 || res.headersSent) {
            return origJson(body);
          }
          const gz = zlib.gzipSync(Buffer.from(jsonStr, "utf8"));
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Content-Encoding", "gzip");
          res.setHeader("Vary", "Accept-Encoding");
          return res.send(gz);
        } catch {
          return origJson(body);
        }
      };
      return next();
    });
    app.use((req, _res, next) => {
      if (req.body !== void 0 && !req._body) {
        req._body = true;
      }
      return next();
    });
    app.use(express.json({ limit: "75mb" }));
    app.use((err, _req, res, next) => {
      if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({ error: "Format JSON tidak valid" });
      }
      return next(err);
    });
    app.use("/api", (req, res, next) => {
      if (req.path.startsWith("/media/")) {
        return next();
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      return next();
    });
    app.get("/api/media/avatar/:playerId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const playerId = String(req.params.playerId || "").trim();
      if (!isUuid(playerId)) return res.status(400).end();
      try {
        const caps = await detectAuthSchemaCaps(sb);
        const selectCols = caps.hasTelegramAvatarCol ? "avatar_url, telegram_avatar_url" : "avatar_url";
        const { data: row } = await sb.from("players").select(selectCols).eq("id", playerId).maybeSingle();
        const raw = row?.avatar_url || row?.telegram_avatar_url || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/api/media/post/:postId/:idx", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const postId = String(req.params.postId || "").trim();
      const idx = Math.max(0, Math.min(20, Number(req.params.idx) || 0));
      if (!isUuid(postId)) return res.status(400).end();
      try {
        const caps = await detectSchemaCaps(sb);
        const selectCols = [caps.postsMediaUrls ? "media_urls" : "", caps.postsMediaUrl ? "media_url" : ""].filter(Boolean).join(", ") || "media_urls";
        const { data: row } = await sb.from("posts").select(selectCols).eq("id", postId).maybeSingle();
        const urls = Array.isArray(row?.media_urls) && row.media_urls.length > 0 ? row.media_urls : row?.media_url ? [row.media_url] : [];
        const raw = urls[idx] || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/api/media/story/:storyId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).end();
      const storyId = String(req.params.storyId || "").trim();
      if (!isUuid(storyId)) return res.status(400).end();
      try {
        const { data: row } = await sb.from("stories").select("media_url").eq("id", storyId).maybeSingle();
        const raw = row?.media_url || null;
        const parsed = parseDataUrlBuffer(raw);
        if (parsed) {
          res.setHeader("Content-Type", parsed.mime);
          res.setHeader("Cache-Control", "public, max-age=86400, immutable");
          return res.send(parsed.buffer);
        }
        if (typeof raw === "string" && /^https?:\/\//i.test(raw)) {
          return res.redirect(302, raw);
        }
        return res.status(404).end();
      } catch {
        return res.status(500).end();
      }
    });
    app.get("/uploads/:filename", (req, res) => {
      const filename = path.basename(req.params.filename);
      const resolved = path.resolve(UPLOADS_DIR, filename);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      if (!fs.existsSync(resolved)) {
        return res.status(404).json({ error: "File not found" });
      }
      return res.sendFile(resolved);
    });
    app.get("/api/health", (_req, res) => {
      const { url, key } = getSupabaseConfig();
      const missing = [];
      if (!url) missing.push("SUPABASE_URL");
      if (!key) missing.push("SUPABASE_ANON_KEY");
      res.json({
        ok: true,
        supabaseConfigured: Boolean(url && key),
        missing
      });
    });
    app.post("/api/upload", async (req, res) => {
      try {
        const { mimeType, dataBase64 } = req.body || {};
        if (typeof mimeType !== "string" || typeof dataBase64 !== "string") {
          return res.status(400).json({ error: "Invalid upload payload" });
        }
        const allowedMimes = {
          "image/jpeg": "jpg",
          "image/jpg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
          "image/heic": "heic",
          "image/heif": "heif",
          "video/mp4": "mp4",
          "video/webm": "webm",
          "video/quicktime": "mov",
          "video/x-m4v": "m4v",
          "video/3gpp": "3gp",
          "audio/mpeg": "mp3",
          "audio/mp3": "mp3",
          "audio/mp4": "m4a",
          "audio/x-m4a": "m4a",
          "audio/aac": "aac",
          "audio/wav": "wav",
          "audio/ogg": "ogg",
          "audio/opus": "ogg",
          "audio/webm": "webm",
          "audio/flac": "flac"
        };
        const baseMime = mimeType.split(";")[0].trim().toLowerCase();
        const ext = allowedMimes[baseMime];
        if (!ext) {
          return res.status(400).json({ error: "Tipe file tidak didukung" });
        }
        const cleaned = dataBase64.replace(/^data:[^;]+(?:;[^;,]+)*;base64,/i, "");
        const buffer = Buffer.from(cleaned, "base64");
        if (buffer.byteLength === 0 || buffer.byteLength > 50 * 1024 * 1024) {
          return res.status(400).json({ error: "Ukuran file maksimal 50MB" });
        }
        const fileName = `${crypto.randomUUID()}.${ext}`;
        const sb = getSupabase();
        let storageErrorMsg = null;
        if (sb) {
          for (const bucket of ["media", "uploads", "public"]) {
            const { error: upErr } = await sb.storage.from(bucket).upload(fileName, buffer, {
              contentType: baseMime,
              upsert: false
            });
            if (!upErr) {
              const { data: pub } = sb.storage.from(bucket).getPublicUrl(fileName);
              if (pub?.publicUrl) {
                return res.json({ url: pub.publicUrl, mediaType: baseMime.split("/")[0], bucket });
              }
            } else if (bucket === "media") {
              storageErrorMsg = upErr.message;
              console.warn("[UPLOAD bucket media]", upErr.message);
            }
          }
        }
        if (IS_SERVERLESS) {
          return res.status(500).json({
            error: storageErrorMsg || "Bucket Supabase Storage (media) belum tersedia untuk upload"
          });
        }
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        const targetPath = path.resolve(UPLOADS_DIR, fileName);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: "Invalid filename" });
        }
        fs.writeFileSync(targetPath, buffer);
        return res.json({
          url: `/uploads/${fileName}`,
          mediaType: baseMime.split("/")[0],
          storageFallback: true,
          ...storageErrorMsg ? { storageHint: storageErrorMsg } : {}
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Upload gagal" });
      }
    });
    app.get("/api/borders", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const [bordersRes, pbRes] = await Promise.all([
          getCachedBorders(sb),
          me?.id ? sb.from("player_borders").select("*, borders(*)").eq("player_id", me.id) : Promise.resolve({ data: [], error: null })
        ]);
        if (bordersRes.error) {
          console.error("[GET /api/borders] borders table query failed:", bordersRes.error);
          return res.status(500).json({
            error: bordersRes.error.message || "Gagal membaca tabel borders",
            details: bordersRes.error
          });
        }
        if (pbRes.error) {
          console.error("[GET /api/borders] player_borders query failed:", pbRes.error);
        }
        const allRawBorders = bordersRes.data || [];
        const bannedNames = /* @__PURE__ */ new Set(["RAJIN CHECK-IN", "MISI SELESAI"]);
        const allBorders = allRawBorders.filter((b) => {
          const upperName = String(b.name || "").trim().toUpperCase();
          const upperId = String(b.id || "").trim().toUpperCase();
          if (bannedNames.has(upperName)) return false;
          if (upperName.includes("NOBAR")) return false;
          const isFaizOwnerCard = upperId === "FAIZ_OWNER" || upperName === "FAIZ GANTENG";
          if (isFaizOwnerCard && !me?.is_owner) return false;
          return true;
        });
        const ownedRows = pbRes.data || [];
        const ownedSet = new Set(ownedRows.map((r) => String(r.border_id)));
        if (me?.is_owner) {
          for (const b of allBorders) {
            ownedSet.add(String(b.id));
          }
        }
        const borders = allBorders.map((b) => {
          const upperName = String(b.name || "").trim().toUpperCase();
          const upperId = String(b.id || "").trim().toUpperCase();
          const isOwnerOnly = Boolean(b.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
          return {
            ...b,
            is_owner_only: isOwnerOnly,
            owned: ownedSet.has(String(b.id))
          };
        });
        const collectionBorders = me?.is_owner ? borders : ownedRows.map((r) => r.borders || allBorders.find((b) => String(b.id) === String(r.border_id))).filter(Boolean).map((b) => ({ ...b, owned: true }));
        return res.json({
          borders,
          collectionBorders,
          ownedIds: Array.from(ownedSet),
          equippedBorderId: me?.border_id || null,
          coins: me?.is_owner ? OWNER_COINS : Number(me?.coins || 0),
          rawCount: allRawBorders.length,
          rlsHint: allRawBorders.length === 0 && !process.env.SUPABASE_SERVICE_ROLE_KEY ? "Tabel borders mengembalikan 0 baris ke anon key. Pastikan RLS tabel borders dimatikan atau buat policy SELECT using (true)." : null
        });
      } catch (err) {
        console.error("[GET /api/borders ERROR]", err);
        return res.status(500).json({ error: err?.message || "Gagal memuat border" });
      }
    });
    app.post("/api/borders/buy", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        if (!borderId) return res.status(400).json({ error: "Border tidak valid" });
        const { data: border, error: bErr } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (bErr) throw bErr;
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly && !me.is_owner) {
          return res.status(403).json({ error: "Khusus Owner" });
        }
        if (upperName === "RAJIN CHECK-IN" || upperName === "MISI SELESAI" || upperName.includes("NOBAR")) {
          return res.status(400).json({ error: "Border tidak tersedia" });
        }
        if (me.is_owner) {
          return res.json({
            ok: true,
            coins: OWNER_COINS,
            border
          });
        }
        const { data: existingOwned } = await sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", border.id).maybeSingle();
        if (existingOwned) {
          return res.status(400).json({ error: "Border sudah dimiliki" });
        }
        const price = Number(border.price_coins || 0);
        const currentCoins = resolveRowBalance(me);
        if (currentCoins < price) {
          return res.status(400).json({ error: "Coin tidak cukup" });
        }
        const newCoins = currentCoins - price;
        const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, newCoins);
        if (!updatedPlayer) {
          return res.status(400).json({ error: "Coin tidak cukup" });
        }
        const { error: insErr } = await sb.from("player_borders").upsert(
          { player_id: me.id, border_id: border.id },
          { onConflict: "player_id,border_id" }
        );
        if (insErr) throw insErr;
        await syncProfilesTable(sb, updatedPlayer);
        return res.json({
          ok: true,
          coins: resolveRowBalance(updatedPlayer),
          border
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membeli border" });
      }
    });
    app.post("/api/borders/equip", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        if (!borderId) return res.status(400).json({ error: "Border tidak valid" });
        const { data: border } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly && !me.is_owner) {
          return res.status(403).json({ error: "Khusus Owner" });
        }
        if (!me.is_owner) {
          const { data: ownedRow } = await sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", borderId).maybeSingle();
          if (!ownedRow) {
            return res.status(403).json({ error: "Kamu belum memiliki border ini" });
          }
        }
        const { data: updated, error: uErr } = await sb.from("players").update({ border_id: border.id }).eq("id", me.id).select("*").single();
        if (uErr) throw uErr;
        const enrichedPlayer = await enrichPlayerStats(sb, updated, me.id);
        broadcastToAll("player:updated", { player: enrichedPlayer });
        return res.json({
          ok: true,
          border_id: updated.border_id,
          player: enrichedPlayer
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memakai border" });
      }
    });
    app.post("/api/coins/transfer", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const rawAmount = Number(req.body?.amount);
        if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount <= 0) {
          return res.status(400).json({ error: "Jumlah coin harus lebih dari 0" });
        }
        if (rawAmount > 1e9) {
          return res.status(400).json({ error: "Jumlah coin melebihi batas maksimal" });
        }
        const amount = Math.trunc(rawAmount);
        const rawToId = typeof req.body?.to_player_id === "string" ? req.body.to_player_id.trim() : "";
        const rawToUsername = typeof req.body?.to_username === "string" ? req.body.to_username.trim().replace(/^@/, "") : "";
        if (!rawToId && !rawToUsername) {
          return res.status(400).json({ error: "Pilih penerima transfer terlebih dahulu" });
        }
        let recipientRow = null;
        if (rawToId) {
          if (!isUuid(rawToId)) {
            return res.status(400).json({ error: "ID penerima tidak valid" });
          }
          const { data } = await sb.from("players").select("*").eq("id", rawToId).eq("is_banned", false).maybeSingle();
          recipientRow = data;
        } else {
          const { data } = await sb.from("players").select("*").ilike("username", rawToUsername).eq("is_banned", false).maybeSingle();
          recipientRow = data;
        }
        if (!recipientRow) {
          return res.status(404).json({ error: "Pengguna tujuan tidak ditemukan" });
        }
        if (recipientRow.id === me.id) {
          return res.status(400).json({ error: "Tidak boleh transfer ke diri sendiri" });
        }
        const { data: freshSender, error: senderFetchErr } = await sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        if (senderFetchErr) throw senderFetchErr;
        if (!freshSender) {
          return res.status(404).json({ error: "Akun pengirim tidak ditemukan" });
        }
        const senderIsOwner = isUnlimitedOwner(freshSender);
        const recipientIsOwner = isUnlimitedOwner(recipientRow);
        let senderCoinsAfter = OWNER_COINS;
        let updatedSenderRow = freshSender;
        if (!senderIsOwner) {
          const currentSenderCoins = resolveRowBalance(freshSender);
          if (currentSenderCoins < amount) {
            return res.status(400).json({ error: "Saldo tidak cukup" });
          }
          const nextSenderCoins = currentSenderCoins - amount;
          const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextSenderCoins);
          if (!deductedSender) {
            return res.status(400).json({ error: "Saldo tidak cukup" });
          }
          updatedSenderRow = deductedSender;
          senderCoinsAfter = resolveRowBalance(deductedSender);
        }
        let recipientCoinsAfter = OWNER_COINS;
        let updatedRecipientRow = recipientRow;
        if (!recipientIsOwner) {
          const currentRecipientCoins = resolveRowBalance(recipientRow);
          const nextRecipientCoins = currentRecipientCoins + amount;
          let creditedRecipient = null;
          try {
            creditedRecipient = await updatePlayerCoinsAndBalance(sb, recipientRow.id, nextRecipientCoins);
          } catch (creditErr) {
            if (!senderIsOwner) {
              await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {
              });
            }
            throw creditErr;
          }
          if (!creditedRecipient) {
            if (!senderIsOwner) {
              await updatePlayerCoinsAndBalance(sb, me.id, resolveRowBalance(freshSender)).catch(() => {
              });
            }
            throw new Error("Gagal menambahkan saldo penerima");
          }
          updatedRecipientRow = creditedRecipient;
          recipientCoinsAfter = resolveRowBalance(creditedRecipient);
        }
        await Promise.all([
          !senderIsOwner ? syncProfilesTable(sb, updatedSenderRow) : Promise.resolve(),
          !recipientIsOwner ? syncProfilesTable(sb, updatedRecipientRow) : Promise.resolve()
        ]);
        const transactionRecorded = await recordTransferTransaction(sb, {
          senderId: me.id,
          recipientId: recipientRow.id,
          amount,
          senderUsername: me.username,
          recipientUsername: recipientRow.username,
          txType: "transfer",
          note: `Transfer ke @${recipientRow.username}`
        });
        const notifMessage = `Kamu menerima ${formatCoinsId(amount)} coin dari @${me.username}`;
        const notif = await insertNotificationSafe(sb, {
          toPlayerId: recipientRow.id,
          fromPlayerId: me.id,
          type: "transfer",
          title: "Terima Coin",
          message: notifMessage
        });
        const normSender = normalizePlayer(updatedSenderRow);
        if (notif) {
          broadcastToPlayer(recipientRow.id, "notification:new", {
            ...notif,
            title: notif.title || "Terima Coin",
            message: notif.message || notifMessage,
            from_player: normSender
          });
        }
        broadcastToPlayer(recipientRow.id, "coin:transfer_received", {
          amount,
          from_player: normSender,
          new_coins: recipientCoinsAfter,
          notification_id: notif?.id || null,
          title: "Terima Coin",
          message: notifMessage
        });
        return res.json({
          ok: true,
          amount,
          senderCoins: senderCoinsAfter,
          recipient: normalizePlayer(updatedRecipientRow),
          transactionRecorded
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim coin" });
      }
    });
    app.get("/api/realtime-config", (_req, res) => {
      const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
      const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
      if (!url || !anonKey) {
        return res.json({ enabled: false, url: null, anonKey: null });
      }
      return res.json({ enabled: true, url, anonKey });
    });
    async function fetchAllBroadcasts(sb) {
      const { data, error } = await sb.from("broadcasts").select("*").order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((b) => ({
          id: b.id,
          title: String(b.title || "Pengumuman Owner"),
          message: String(b.message || ""),
          scheduled_at: b.scheduled_at || b.created_at,
          is_active: Boolean(b.is_active),
          created_by: b.created_by ?? null,
          created_at: b.created_at
        }));
      }
      if (error && !isMissingRelationError(error)) {
        throw error;
      }
      return readOwnerPanelFallback().broadcasts.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    async function fetchAllGiveaways(sb) {
      const [gRes, cRes] = await Promise.all([
        sb.from("giveaways").select("*").order("scheduled_at", { ascending: true }),
        sb.from("giveaway_claims").select("*").order("claimed_at", { ascending: false })
      ]);
      if (!gRes.error && !cRes.error && Array.isArray(gRes.data) && Array.isArray(cRes.data)) {
        return {
          giveaways: gRes.data.map((g) => ({
            id: g.id,
            amount_per_user: Number(g.amount_per_user || 0),
            max_winners: Number(g.max_winners || 0),
            claimed_count: Number(g.claimed_count || 0),
            scheduled_at: g.scheduled_at,
            status: String(g.status || "scheduled"),
            created_by: g.created_by ?? null,
            created_at: g.created_at
          })),
          claims: cRes.data.map((c) => ({
            id: c.id,
            giveaway_id: c.giveaway_id,
            user_id: c.user_id,
            amount: Number(c.amount || 0),
            claimed_at: c.claimed_at || c.created_at
          }))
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
        )
      };
    }
    async function fetchOwnerStats(sb) {
      const todayStartIso = getWibTodayStartIso();
      const [playersRes, txRes] = await Promise.all([
        sb.from("players").select("id, username, role, is_owner, telegram_id, coins, balance, is_banned"),
        sb.from("transactions").select("amount, tx_type, created_at").gte("created_at", todayStartIso)
      ]);
      const playerRows = (playersRes.data || []).filter(
        (p) => !p.is_banned && !isLegacyDuplicateOwnerRow(p)
      );
      const totalUsers = playerRows.length;
      const totalCoinsCirculating = playerRows.reduce((sum, p) => {
        if (isUnlimitedOwner(p)) return sum;
        return sum + resolveRowBalance(p);
      }, 0);
      const txRows = (txRes.data || []).filter(
        (t) => !t.tx_type || String(t.tx_type).toLowerCase() === "transfer"
      );
      const todayTransfersCount = txRows.length;
      const todayTransfersVolume = txRows.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      return {
        totalUsers,
        totalCoinsCirculating,
        todayTransfersCount,
        todayTransfersVolume
      };
    }
    async function fetchBorderDropMetaMap(sb) {
      const map = /* @__PURE__ */ new Map();
      const fb = readOwnerPanelFallback();
      if (fb.borderMeta) {
        for (const [gid, bid] of Object.entries(fb.borderMeta)) {
          if (gid && bid) map.set(gid, String(bid));
        }
      }
      const { data } = await sb.from("notifications").select("title, message").eq("type", "border_drop_meta").limit(500);
      for (const row of data || []) {
        const rawTitle = String(row.title || "").trim();
        const rawMsg = String(row.message || "").trim();
        if (rawTitle.includes("::")) {
          const [gid, bid] = rawTitle.split("::");
          if (gid && (rawMsg || bid)) {
            map.set(gid, rawMsg || bid);
          }
        } else if (rawTitle && rawMsg) {
          map.set(rawTitle, rawMsg);
        }
      }
      return map;
    }
    async function saveBorderDropMeta(sb, ownerPlayerId, giveawayId, borderId) {
      const fb = readOwnerPanelFallback();
      fb.borderMeta = { ...fb.borderMeta || {}, [giveawayId]: borderId };
      writeOwnerPanelFallback(fb);
      const payloads = [
        {
          user_id: ownerPlayerId,
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "border_drop_meta",
          title: `${giveawayId}::${borderId}`,
          message: borderId,
          is_read: true
        },
        {
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "border_drop_meta",
          title: `${giveawayId}::${borderId}`,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { error } = await sb.from("notifications").insert(payload);
        if (!error) return;
        const msg = String(error.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
      }
    }
    async function fetchGiftDropMetaMap(sb) {
      const map = /* @__PURE__ */ new Map();
      const fb = readOwnerPanelFallback();
      if (fb.giftMeta) {
        for (const [gid, giftId] of Object.entries(fb.giftMeta)) {
          if (gid && giftId) map.set(gid, String(giftId));
        }
      }
      const { data } = await sb.from("notifications").select("title, message").eq("type", "gift_drop_meta").limit(500);
      for (const row of data || []) {
        const rawTitle = String(row.title || "").trim();
        const rawMsg = String(row.message || "").trim();
        if (rawTitle.includes("::")) {
          const [gid, giftId] = rawTitle.split("::");
          if (gid && (rawMsg || giftId)) {
            map.set(gid, rawMsg || giftId);
          }
        } else if (rawTitle && rawMsg) {
          map.set(rawTitle, rawMsg);
        }
      }
      return map;
    }
    async function saveGiftDropMeta(sb, ownerPlayerId, giveawayId, giftId) {
      const fb = readOwnerPanelFallback();
      fb.giftMeta = { ...fb.giftMeta || {}, [giveawayId]: giftId };
      writeOwnerPanelFallback(fb);
      const payloads = [
        {
          user_id: ownerPlayerId,
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "gift_drop_meta",
          title: `${giveawayId}::${giftId}`,
          message: giftId,
          is_read: true
        },
        {
          to_player_id: ownerPlayerId,
          from_player_id: ownerPlayerId,
          type: "gift_drop_meta",
          title: `${giveawayId}::${giftId}`,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { error } = await sb.from("notifications").insert(payload);
        if (!error) return;
        const msg = String(error.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) return;
      }
    }
    async function buildHydratedOwnerPanelState(sb, me) {
      const nowMs = Date.now();
      const isOwnerCaller = isUnlimitedOwner(me);
      const [allBroadcasts, { giveaways, claims }, borderMetaMap, giftMetaMap, bordersRes, ownedBordersRes, stats] = await Promise.all([
        fetchAllBroadcasts(sb),
        fetchAllGiveaways(sb),
        fetchBorderDropMetaMap(sb),
        fetchGiftDropMetaMap(sb),
        getCachedBorders(sb),
        me?.id && !isOwnerCaller ? sb.from("player_borders").select("border_id").eq("player_id", me.id) : Promise.resolve({ data: [] }),
        isOwnerCaller ? fetchOwnerStats(sb).catch(() => null) : Promise.resolve(null)
      ]);
      const bordersById = /* @__PURE__ */ new Map();
      for (const b of bordersRes?.data || []) {
        if (b?.id) bordersById.set(String(b.id), b);
      }
      const ownedBorderSet = new Set(
        (ownedBordersRes?.data || []).map((r) => String(r.border_id))
      );
      const activeBroadcasts = allBroadcasts.filter((b) => {
        if (!b.is_active) return false;
        const schedMs = new Date(b.scheduled_at).getTime();
        return Number.isFinite(schedMs) && schedMs <= nowMs;
      });
      const claimsByGiveaway = /* @__PURE__ */ new Map();
      for (const c of claims) {
        const list = claimsByGiveaway.get(c.giveaway_id) || [];
        list.push(c);
        claimsByGiveaway.set(c.giveaway_id, list);
      }
      let claimerMap = /* @__PURE__ */ new Map();
      if (isOwnerCaller && claims.length > 0) {
        const claimerIds = Array.from(new Set(claims.map((c) => c.user_id).filter(Boolean)));
        if (claimerIds.length > 0) {
          const { data: pRows } = await sb.from("players").select("*").in("id", claimerIds);
          for (const p of pRows || []) {
            claimerMap.set(p.id, normalizePlayer(p));
          }
        }
      }
      const hydratedGiveaways = giveaways.filter((g) => {
        if (isOwnerCaller) return true;
        return g.status !== "cancelled";
      }).map((g) => {
        const gClaims = claimsByGiveaway.get(g.id) || [];
        const effectiveClaimed = Math.max(g.claimed_count || 0, gClaims.length);
        let effectiveStatus = g.status;
        const schedMs = new Date(g.scheduled_at).getTime();
        if (effectiveStatus !== "cancelled" && effectiveStatus !== "ended") {
          if (effectiveClaimed >= g.max_winners) {
            effectiveStatus = "ended";
          } else if (Number.isFinite(schedMs) && schedMs <= nowMs) {
            effectiveStatus = "live";
          } else {
            effectiveStatus = "scheduled";
          }
        }
        const borderId = borderMetaMap.get(g.id) || null;
        const borderObj = borderId ? bordersById.get(borderId) || null : null;
        const giftId = !borderId ? giftMetaMap.get(g.id) || null : null;
        const giftObj = giftId ? SERVER_GIFT_BY_ID.get(giftId) || null : null;
        return {
          ...g,
          reward_type: borderId ? "border" : giftId ? "gift" : "coin",
          border_id: borderId,
          border: borderObj,
          gift_id: giftId,
          gift: giftObj,
          already_owned: Boolean(borderId && (isOwnerCaller || ownedBorderSet.has(borderId))),
          claimed_count: effectiveClaimed,
          status: effectiveStatus,
          claimed_by_me: me ? gClaims.some((c) => c.user_id === me.id) : false,
          ...isOwnerCaller ? {
            claims: gClaims.map((c) => ({
              ...c,
              player: claimerMap.get(c.user_id)
            }))
          } : {}
        };
      });
      return {
        activeBroadcasts,
        ...isOwnerCaller ? { allBroadcasts, stats } : {},
        giveaways: hydratedGiveaways,
        serverNow: new Date(nowMs).toISOString()
      };
    }
    app.get("/api/owner/panel-state", async (req, res) => {
      res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.set("Pragma", "no-cache");
      res.set("Expires", "0");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const state = await buildHydratedOwnerPanelState(sb, me);
        return res.json(state);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat data panel owner" });
      }
    });
    app.get("/api/owner/users-coins", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat melihat daftar coin pengguna" });
        }
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        let query = sb.from("players").select("*").order("is_owner", { ascending: false }).order("created_at", { ascending: false }).limit(1e3);
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
          }
        }
        const { data: rows, error } = await query;
        if (error) throw error;
        const users = (rows || []).filter((p) => !isLegacyDuplicateOwnerRow(p)).map((p) => normalizePlayer(p)).sort((a, b) => {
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
          totalCoinsCirculating
        });
      } catch (err) {
        if (err?.status === 401) {
          return res.status(401).json({ error: err.message });
        }
        return res.status(500).json({ error: err?.message || "Gagal memuat daftar coin pengguna" });
      }
    });
    app.post("/api/owner/broadcasts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat broadcast" });
        }
        const title = typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim().slice(0, 80) : "Pengumuman Owner";
        const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
        if (!message || message.length > 240) {
          return res.status(400).json({ error: "Isi pesan broadcast wajib diisi (maks. 240 karakter)" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        const scheduledAtIso = Number.isFinite(rawSched) ? new Date(rawSched).toISOString() : (/* @__PURE__ */ new Date()).toISOString();
        const isActive = req.body?.is_active !== false;
        const newRow = {
          id: crypto.randomUUID(),
          title,
          message,
          scheduled_at: scheduledAtIso,
          is_active: isActive,
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("broadcasts").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_created", id: saved?.id || newRow.id });
        return res.json({ broadcast: saved || newRow });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.patch("/api/owner/broadcasts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat mengedit broadcast" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID broadcast tidak valid" });
        const updates = {};
        if (typeof req.body?.title === "string") {
          updates.title = req.body.title.trim().slice(0, 80) || "Pengumuman Owner";
        }
        if (typeof req.body?.message === "string") {
          const msg = req.body.message.trim();
          if (!msg || msg.length > 240) {
            return res.status(400).json({ error: "Isi pesan broadcast wajib diisi (maks. 240 karakter)" });
          }
          updates.message = msg;
        }
        if (req.body?.scheduled_at) {
          const ms = new Date(String(req.body.scheduled_at)).getTime();
          if (!Number.isFinite(ms)) {
            return res.status(400).json({ error: "Waktu jadwal WIB tidak valid" });
          }
          updates.scheduled_at = new Date(ms).toISOString();
        }
        if (typeof req.body?.is_active === "boolean") {
          updates.is_active = req.body.is_active;
        }
        const { data: updated, error: updErr } = await sb.from("broadcasts").update(updates).eq("id", id).select("*").maybeSingle();
        let saved = updated;
        if (updErr) {
          if (!isMissingRelationError(updErr)) throw updErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts = fb.broadcasts.map((b) => b.id === id ? { ...b, ...updates } : b);
          writeOwnerPanelFallback(fb);
          saved = fb.broadcasts.find((b) => b.id === id) || null;
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_updated", id });
        return res.json({ broadcast: saved });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memperbarui broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/owner/broadcasts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat menghapus broadcast" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID broadcast tidak valid" });
        const { error: delErr } = await sb.from("broadcasts").delete().eq("id", id);
        if (delErr) {
          if (!isMissingRelationError(delErr)) throw delErr;
          const fb = readOwnerPanelFallback();
          fb.broadcasts = fb.broadcasts.filter((b) => b.id !== id);
          writeOwnerPanelFallback(fb);
        }
        broadcastToAll("owner_panel:updated", { reason: "broadcast_deleted", id });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus broadcast", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi coin" });
        }
        const amountPerUser = Number(req.body?.amount_per_user);
        const maxWinners = Number(req.body?.max_winners);
        if (!Number.isInteger(amountPerUser) || amountPerUser <= 0 || amountPerUser > 1e9) {
          return res.status(400).json({ error: "Jumlah coin per orang harus lebih dari 0" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi coin WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto.randomUUID(),
          amount_per_user: Math.trunc(amountPerUser),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        broadcastToAll("owner_panel:updated", {
          reason: "giveaway_created",
          id: saved?.id || newRow.id
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi coin", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/border-giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi border" });
        }
        const borderId = typeof req.body?.border_id === "string" ? req.body.border_id.trim() : "";
        const maxWinners = Number(req.body?.max_winners);
        if (!borderId) {
          return res.status(400).json({ error: "Pilih border terlebih dahulu" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const { data: border, error: bErr } = await sb.from("borders").select("*").eq("id", borderId).maybeSingle();
        if (bErr) throw bErr;
        if (!border) return res.status(404).json({ error: "Border tidak ditemukan" });
        const upperName = String(border.name || "").trim().toUpperCase();
        const upperId = String(border.id || "").trim().toUpperCase();
        const isOwnerOnly = Boolean(border.is_owner_only) || upperId === "FAIZ_OWNER" || upperId === "FAIZ_SPIDERMAN" || upperName === "FAIZ GANTENG" || upperName === "FAIZ SPIDERMAN";
        if (isOwnerOnly || upperName === "RAJIN CHECK-IN" || upperName === "MISI SELESAI" || upperName.includes("NOBAR")) {
          return res.status(400).json({ error: "Border ini tidak bisa dibagikan ke member" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi border WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto.randomUUID(),
          amount_per_user: Math.max(1, Math.trunc(Number(border.price_coins || 1))),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        const giveawayId = saved?.id || newRow.id;
        await saveBorderDropMeta(sb, me.id, giveawayId, border.id);
        broadcastToAll("owner_panel:updated", {
          reason: "border_giveaway_created",
          id: giveawayId
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            reward_type: "border",
            border_id: border.id,
            border,
            already_owned: true,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi border", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/owner/gift-giveaways", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membuat event bagi-bagi gift" });
        }
        const giftId = typeof req.body?.gift_id === "string" ? req.body.gift_id.trim() : "";
        const maxWinners = Number(req.body?.max_winners);
        if (!giftId) {
          return res.status(400).json({ error: "Pilih gift terlebih dahulu" });
        }
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        if (!gift) {
          return res.status(404).json({ error: "Gift tidak ditemukan" });
        }
        if (!Number.isInteger(maxWinners) || maxWinners <= 0 || maxWinners > 1e4) {
          return res.status(400).json({ error: "Jumlah penerima minimal 1 dan maksimal 10.000 orang" });
        }
        const rawSched = req.body?.scheduled_at ? new Date(String(req.body.scheduled_at)).getTime() : Date.now();
        if (!Number.isFinite(rawSched)) {
          return res.status(400).json({ error: "Waktu bagi-bagi gift WIB tidak valid" });
        }
        const isLiveNow = rawSched <= Date.now();
        const newRow = {
          id: crypto.randomUUID(),
          amount_per_user: Math.max(1, Math.trunc(Number(gift.price_coins || 1))),
          max_winners: Math.trunc(maxWinners),
          claimed_count: 0,
          scheduled_at: new Date(rawSched).toISOString(),
          status: isLiveNow ? "live" : "scheduled",
          created_by: me.id,
          created_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        const { data: inserted, error: insErr } = await sb.from("giveaways").insert(newRow).select("*").maybeSingle();
        let saved = inserted;
        if (insErr) {
          if (!isMissingRelationError(insErr)) throw insErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways.unshift(newRow);
          writeOwnerPanelFallback(fb);
          saved = newRow;
        }
        const giveawayId = saved?.id || newRow.id;
        await saveGiftDropMeta(sb, me.id, giveawayId, gift.id);
        broadcastToAll("owner_panel:updated", {
          reason: "gift_giveaway_created",
          id: giveawayId
        });
        return res.json({
          giveaway: {
            ...saved || newRow,
            reward_type: "gift",
            gift_id: gift.id,
            gift,
            claimed_by_me: false,
            claims: []
          }
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membuat event bagi-bagi gift", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.patch("/api/owner/giveaways/:id/cancel", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat membatalkan event" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID event tidak valid" });
        const { data: updated, error: updErr } = await sb.from("giveaways").update({ status: "cancelled" }).eq("id", id).select("*").maybeSingle();
        if (updErr) {
          if (!isMissingRelationError(updErr)) throw updErr;
          const fb = readOwnerPanelFallback();
          fb.giveaways = fb.giveaways.map((g) => g.id === id ? { ...g, status: "cancelled" } : g);
          writeOwnerPanelFallback(fb);
        }
        broadcastToAll("owner_panel:updated", { reason: "giveaway_cancelled", id });
        return res.json({ ok: true, giveaway: updated || null });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal membatalkan event", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/owner/giveaways/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isUnlimitedOwner(me)) {
          return res.status(403).json({ error: "Hanya Owner yang dapat menghapus event" });
        }
        const id = String(req.params.id || "").trim();
        if (!id) return res.status(400).json({ error: "ID event tidak valid" });
        await Promise.allSettled([
          sb.from("notifications").delete().eq("type", "border_drop_meta").like("title", `${id}::%`),
          sb.from("notifications").delete().eq("type", "border_drop_meta").eq("title", id),
          sb.from("notifications").delete().eq("type", "gift_drop_meta").like("title", `${id}::%`),
          sb.from("notifications").delete().eq("type", "gift_drop_meta").eq("title", id)
        ]);
        const { error: delClaimErr } = await sb.from("giveaway_claims").delete().eq("giveaway_id", id);
        const { error: delErr } = await sb.from("giveaways").delete().eq("id", id);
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
        broadcastToAll("owner_panel:updated", { reason: "giveaway_deleted", id });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal menghapus event", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.post("/api/giveaways/:id/claim", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      const giveawayId = String(req.params.id || "").trim();
      if (!giveawayId) return res.status(400).json({ error: "ID event tidak valid" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        if (isUnlimitedOwner(me)) {
          return res.status(400).json({ error: "Akun Owner tidak mengambil kuota member" });
        }
        const result = await withDropLock(giveawayId, async () => {
          const [{ giveaways, claims }, borderMetaMap, giftMetaMap] = await Promise.all([
            fetchAllGiveaways(sb),
            fetchBorderDropMetaMap(sb),
            fetchGiftDropMetaMap(sb)
          ]);
          const giveaway = giveaways.find((g) => g.id === giveawayId);
          if (!giveaway) {
            return { status: 404, body: { error: "Event bagi-bagi tidak ditemukan" } };
          }
          if (giveaway.status === "cancelled") {
            return { status: 400, body: { error: "Event bagi-bagi telah dibatalkan" } };
          }
          const nowMs = Date.now();
          const schedMs = new Date(giveaway.scheduled_at).getTime();
          if (Number.isFinite(schedMs) && nowMs < schedMs) {
            return {
              status: 400,
              body: { error: "Belum waktunya klaim! Tunggu sampai jam WIB yang ditentukan." }
            };
          }
          const targetBorderId = borderMetaMap.get(giveawayId) || null;
          let targetBorder = null;
          if (targetBorderId) {
            const { data: borderRow, error: bErr } = await sb.from("borders").select("*").eq("id", targetBorderId).maybeSingle();
            if (bErr) throw bErr;
            if (!borderRow) {
              return { status: 404, body: { error: "Border untuk event ini tidak ditemukan" } };
            }
            targetBorder = borderRow;
          }
          const targetGiftId = !targetBorderId ? giftMetaMap.get(giveawayId) || null : null;
          const targetGift = targetGiftId ? SERVER_GIFT_BY_ID.get(targetGiftId) || null : null;
          if (targetGiftId && !targetGift) {
            return { status: 404, body: { error: "Gift untuk event ini tidak ditemukan" } };
          }
          const { data: existingDbClaim, error: dupErr } = await sb.from("giveaway_claims").select("id").eq("giveaway_id", giveawayId).eq("user_id", me.id).maybeSingle();
          if (dupErr && !isMissingRelationError(dupErr)) throw dupErr;
          const gClaims = claims.filter((c) => c.giveaway_id === giveawayId);
          if (existingDbClaim || gClaims.some((c) => c.user_id === me.id)) {
            return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
          }
          if (targetBorder) {
            const { data: alreadyOwnedRow } = await sb.from("player_borders").select("border_id").eq("player_id", me.id).eq("border_id", targetBorder.id).maybeSingle();
            if (alreadyOwnedRow) {
              return {
                status: 400,
                body: { error: `Kamu sudah memiliki border "${targetBorder.name}"!` }
              };
            }
          }
          const currentClaimed = Math.max(giveaway.claimed_count || 0, gClaims.length);
          if (giveaway.status === "ended" || currentClaimed >= giveaway.max_winners) {
            return { status: 400, body: { error: "Slot Habis! Kuota bagi-bagi sudah penuh." } };
          }
          const claimAmount = targetBorder || targetGift ? 0 : giveaway.amount_per_user;
          const newClaim = {
            id: crypto.randomUUID(),
            giveaway_id: giveawayId,
            user_id: me.id,
            amount: claimAmount,
            claimed_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          const { error: claimInsErr } = await sb.from("giveaway_claims").insert(newClaim);
          if (claimInsErr) {
            if (isMissingRelationError(claimInsErr)) {
              const fb = readOwnerPanelFallback();
              const fbClaims = fb.claims.filter((c) => c.giveaway_id === giveawayId);
              if (fbClaims.some((c) => c.user_id === me.id)) {
                return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
              }
              if (fbClaims.length >= giveaway.max_winners) {
                return { status: 400, body: { error: "Slot Habis! Kuota bagi-bagi sudah penuh." } };
              }
              fb.claims.unshift(newClaim);
              fb.giveaways = fb.giveaways.map((g) => {
                if (g.id !== giveawayId) return g;
                const nextCount2 = fbClaims.length + 1;
                return {
                  ...g,
                  claimed_count: nextCount2,
                  status: nextCount2 >= g.max_winners ? "ended" : "live"
                };
              });
              writeOwnerPanelFallback(fb);
            } else if (String(claimInsErr.code || "") === "23505") {
              return { status: 400, body: { error: "Sudah Diklaim! Kamu hanya bisa klaim 1 kali per event." } };
            } else {
              throw claimInsErr;
            }
          }
          const nextCount = currentClaimed + 1;
          const updateGiveawayPromise = claimInsErr ? Promise.resolve(null) : sb.from("giveaways").update({
            claimed_count: nextCount,
            status: nextCount >= giveaway.max_winners ? "ended" : "live"
          }).eq("id", giveawayId);
          const [ownerPlayerRow] = await Promise.all([
            getCachedOwnerRow(sb),
            updateGiveawayPromise
          ]);
          if (targetBorder) {
            const { error: pbInsErr } = await sb.from("player_borders").upsert(
              { player_id: me.id, border_id: targetBorder.id },
              { onConflict: "player_id,border_id" }
            );
            if (pbInsErr) throw pbInsErr;
            const notifMessage2 = `Kamu mendapat border "${targetBorder.name}" gratis dari Bagi-Bagi Border Owner!`;
            void insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: ownerPlayerRow?.id || null,
              type: "border_drop",
              title: "Dapat Border Gratis!",
              message: notifMessage2
            }).then((notif2) => {
              if (notif2) {
                broadcastToPlayer(me.id, "notification:new", {
                  ...notif2,
                  title: notif2.title || "Dapat Border Gratis!",
                  message: notif2.message || notifMessage2,
                  from_player: ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null
                });
              }
            });
            broadcastToAll("owner_panel:updated", {
              reason: "border_giveaway_claimed",
              giveawayId
            });
            return {
              status: 200,
              body: {
                ok: true,
                rewardType: "border",
                border: targetBorder,
                amount: 0,
                newCoins: resolveRowBalance(me),
                claimedCount: nextCount
              }
            };
          }
          if (targetGift) {
            const dropNote = "Hadiah Bagi-Bagi Gift dari Owner";
            const baseMsg = `Kamu mendapat gift "${targetGift.name}" gratis dari Bagi-Bagi Gift Owner!`;
            const compactOwner2 = ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null;
            const notif2 = await insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: ownerPlayerRow?.id || null,
              type: "gift_received",
              title: targetGift.id,
              message: encodeGiftNotificationMessage(baseMsg, dropNote)
            });
            await recordTransferTransaction(sb, {
              senderId: ownerPlayerRow?.id || me.id,
              recipientId: me.id,
              amount: 0,
              senderUsername: ownerPlayerRow?.username || OWNER_DEFAULT_USERNAME,
              recipientUsername: me.username,
              txType: "giveaway",
              note: `Bagi-Bagi Gift (${targetGift.name})`
            }).catch(() => null);
            if (notif2) {
              broadcastToPlayer(me.id, "notification:new", {
                ...notif2,
                title: notif2.title || targetGift.id,
                message: `${baseMsg} \u2014 Catatan: "${dropNote}"`,
                from_player: compactOwner2
              });
            }
            broadcastToPlayer(me.id, "gift:received", {
              gift: targetGift,
              from_player: compactOwner2,
              to_player_id: me.id,
              recipient_username: me.username,
              note: dropNote,
              notification_id: notif2?.id || null
            });
            broadcastToAll("owner_panel:updated", {
              reason: "gift_giveaway_claimed",
              giveawayId
            });
            return {
              status: 200,
              body: {
                ok: true,
                rewardType: "gift",
                gift: targetGift,
                amount: 0,
                newCoins: resolveRowBalance(me),
                claimedCount: nextCount
              }
            };
          }
          const { data: freshPlayer, error: pErr } = await sb.from("players").select("*").eq("id", me.id).maybeSingle();
          if (pErr || !freshPlayer) {
            throw pErr || new Error("Akun tidak ditemukan");
          }
          const nextCoins = resolveRowBalance(freshPlayer) + Number(giveaway.amount_per_user);
          const updatedPlayer = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
          if (!updatedPlayer) {
            throw new Error("Gagal menambahkan coin");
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
              txType: "giveaway",
              note: `Bagi-Bagi Coin (+${formatCoinsId(giveaway.amount_per_user)} coin)`
            }).catch(() => null),
            insertNotificationSafe(sb, {
              toPlayerId: me.id,
              fromPlayerId: ownerPlayerRow?.id || null,
              type: "coin_drop",
              title: "Terima Coin",
              message: notifMessage
            }).catch(() => null)
          ]);
          const compactOwner = ownerPlayerRow ? compactPlayerForClient(normalizePlayer(ownerPlayerRow)) : null;
          if (notif) {
            broadcastToPlayer(me.id, "notification:new", {
              ...notif,
              title: notif.title || "Terima Coin",
              message: notif.message || notifMessage,
              from_player: compactOwner
            });
          }
          broadcastToPlayer(me.id, "coin:transfer_received", {
            amount: giveaway.amount_per_user,
            from_player: compactOwner,
            new_coins: nextCoins,
            notification_id: notif?.id || null,
            title: "Terima Coin",
            message: notifMessage
          });
          broadcastToAll("owner_panel:updated", {
            reason: "giveaway_claimed",
            giveawayId
          });
          return {
            status: 200,
            body: {
              ok: true,
              rewardType: "coin",
              amount: giveaway.amount_per_user,
              newCoins: nextCoins,
              claimedCount: nextCount
            }
          };
        });
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal klaim event bagi-bagi", ...err?.code ? { code: err.code } : {} });
      }
    });
    async function handleTelegramLogin(sb, initData, rawUserInput) {
      const rawBotToken = getTelegramBotToken();
      const hasValidBotToken = /^\d+:[A-Za-z0-9_-]{16,}$/.test(rawBotToken);
      let tgUser = rawUserInput || (initData ? parseTelegramUserFromInitData(initData) : void 0);
      if (hasValidBotToken && initData) {
        const verified = verifyTelegramInitData(initData, rawBotToken);
        if (verified.ok) {
          if (verified.user) tgUser = verified.user;
        } else {
          console.warn("[TG AUTH] initData HMAC mismatch \u2014 periksa TELEGRAM_BOT_TOKEN di Secrets");
          if (process.env.TELEGRAM_STRICT_AUTH === "true") {
            return { status: 401, body: { error: "Verifikasi Telegram initData gagal" } };
          }
          if (verified.user) tgUser = verified.user;
        }
      } else if (initData && !tgUser?.id) {
        tgUser = parseTelegramUserFromInitData(initData);
      }
      const tgId = Number(tgUser?.id);
      if (!Number.isSafeInteger(tgId) || tgId <= 0) {
        return { status: 400, body: { error: "Data Telegram user tidak valid" } };
      }
      const isOwner = isOwnerByTelegramId(tgId);
      const rawTgUsername = typeof tgUser?.username === "string" ? tgUser.username.replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 32) : "";
      const resolvedUsername = rawTgUsername || `tg_${tgId}`;
      const firstName = typeof tgUser?.first_name === "string" ? tgUser.first_name.trim() : "";
      const lastName = typeof tgUser?.last_name === "string" ? tgUser.last_name.trim() : "";
      const combinedName = [firstName, lastName].filter(Boolean).join(" ").trim().slice(0, 20);
      if (!combinedName && !rawTgUsername) {
        return { status: 400, body: { error: "Profil Telegram tidak lengkap. Pastikan akun Telegram memiliki nama." } };
      }
      const tgFullName = combinedName || rawTgUsername.slice(0, 20);
      let tgPhotoUrl = sanitizeUrl(tgUser?.photo_url);
      const [caps, existingRes, profileRes] = await Promise.all([
        detectAuthSchemaCaps(sb),
        sb.from("players").select("*").eq("telegram_id", tgId).maybeSingle(),
        schemaCaps.hasProfilesTable || !authCapsChecked ? sb.from("profiles").select("*").eq("telegram_id", tgId).maybeSingle().then((r) => r, () => ({ data: null })) : Promise.resolve({ data: null })
      ]);
      if (existingRes.error) throw existingRes.error;
      const existing = existingRes.data;
      const profileRow = caps.hasProfilesTable ? profileRes?.data || null : null;
      if (!tgPhotoUrl) {
        const profAv = sanitizeUrl(profileRow?.telegram_avatar_url) || sanitizeUrl(profileRow?.avatar_url);
        if (profAv && !isMissingLocalUpload(profAv)) {
          tgPhotoUrl = profAv;
        } else if (!existing?.avatar_url || isMissingLocalUpload(existing.avatar_url)) {
          const bgFetch = fetchTelegramAvatarFromBotApi(sb, tgId).then(async (fetchedUrl) => {
            if (!fetchedUrl) return null;
            const bgUpdate = { avatar_url: fetchedUrl };
            if (caps.hasTelegramAvatarCol) bgUpdate.telegram_avatar_url = fetchedUrl;
            const { data: upd } = await sb.from("players").update(bgUpdate).eq("telegram_id", tgId).select("*").maybeSingle();
            if (upd) {
              broadcastToAll("player:updated", { player: compactPlayerForClient(normalizePlayer(upd)) });
            }
            return fetchedUrl;
          }).catch(() => null);
          if (!existing) {
            tgPhotoUrl = await Promise.race([
              bgFetch,
              new Promise((resolve) => setTimeout(() => resolve(null), 280))
            ]);
          }
        }
      }
      let activeRow = existing;
      if (!existing) {
        let finalUsername = resolvedUsername;
        const { data: collider } = await sb.from("players").select("id, telegram_id, username").eq("username", resolvedUsername).maybeSingle();
        if (collider) {
          if (isOwner) {
            await sb.from("players").update({ username: `${collider.username}_${String(collider.id).slice(0, 4)}` }).eq("id", collider.id);
          } else {
            finalUsername = `${resolvedUsername.slice(0, 24)}_${String(tgId).slice(-4)}`;
          }
        }
        const rawProfAv = sanitizeUrl(profileRow?.avatar_url);
        const initialAvatar = (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null) || tgPhotoUrl;
        const initialName = typeof profileRow?.full_name === "string" && profileRow.full_name.trim() ? profileRow.full_name.trim().slice(0, 20) : tgFullName;
        const initialBio = typeof profileRow?.bio === "string" ? profileRow.bio : "";
        const newPayload = {
          telegram_id: tgId,
          username: finalUsername,
          name: initialName,
          avatar_url: initialAvatar,
          bio: initialBio,
          is_owner: isOwner,
          role: isOwner ? "owner" : "user",
          is_banned: false,
          coins: isOwner ? OWNER_COINS : 500,
          balance: isOwner ? OWNER_COINS : 500,
          border_id: isOwner ? OWNER_BORDER : null
        };
        if (caps.hasTelegramAvatarCol) {
          newPayload.telegram_avatar_url = tgPhotoUrl;
        }
        const { data: inserted, error: insErr } = await sb.from("players").insert(newPayload).select("*").single();
        if (insErr) {
          const { data: raceRow } = await sb.from("players").select("*").eq("telegram_id", tgId).maybeSingle();
          if (raceRow) {
            activeRow = raceRow;
          } else {
            throw insErr;
          }
        } else {
          activeRow = inserted;
        }
      } else {
        const updates = {};
        if (rawTgUsername && rawTgUsername !== existing.username) {
          const { data: collider } = await sb.from("players").select("id, username").eq("username", rawTgUsername).neq("id", existing.id).maybeSingle();
          if (collider) {
            if (isOwner) {
              await sb.from("players").update({ username: `${collider.username}_${String(collider.id).slice(0, 4)}` }).eq("id", collider.id);
              updates.username = rawTgUsername;
            }
          } else {
            updates.username = rawTgUsername;
          }
        }
        const rawProfAv = sanitizeUrl(profileRow?.avatar_url) || sanitizeUrl(profileRow?.telegram_avatar_url);
        const hydratedAvatar = tgPhotoUrl || (rawProfAv && !isMissingLocalUpload(rawProfAv) ? rawProfAv : null);
        if ((!existing.avatar_url || isMissingLocalUpload(existing.avatar_url)) && hydratedAvatar) {
          updates.avatar_url = hydratedAvatar;
        } else if (isMissingLocalUpload(existing.avatar_url) && !hydratedAvatar) {
          updates.avatar_url = null;
        }
        if (!existing.bio && typeof profileRow?.bio === "string" && profileRow.bio.trim()) {
          updates.bio = profileRow.bio;
        }
        const existingNameTrimmed = String(existing.name || "").trim();
        if (!existingNameTrimmed || existingNameTrimmed === "Pengguna" || existingNameTrimmed === "Guest" || existingNameTrimmed === "User" || /^tg_\d+$/.test(existingNameTrimmed)) {
          const fallbackProfName = typeof profileRow?.full_name === "string" && profileRow.full_name.trim() ? profileRow.full_name.trim().slice(0, 20) : "";
          updates.name = fallbackProfName || tgFullName;
        }
        if (tgPhotoUrl && caps.hasTelegramAvatarCol && existing.telegram_avatar_url !== tgPhotoUrl) {
          updates.telegram_avatar_url = tgPhotoUrl;
        }
        if (isOwner && (!existing.is_owner || String(existing.role || "").toLowerCase() !== "owner" || Number(existing.coins) !== OWNER_COINS || Number(existing.balance) !== OWNER_COINS)) {
          updates.is_owner = true;
          updates.role = "owner";
          updates.coins = OWNER_COINS;
          updates.balance = OWNER_COINS;
        } else if (!isOwner && (existing.is_owner || String(existing.role || "").toLowerCase() === "owner")) {
          updates.is_owner = false;
          updates.role = "user";
        }
        if (Object.keys(updates).length > 0) {
          const { data: updated, error: updErr } = await sb.from("players").update(updates).eq("id", existing.id).select("*").single();
          if (updErr) throw updErr;
          activeRow = updated;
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
      const [enriched, ownerState, playersRes] = await Promise.all([
        enrichPlayerStats(sb, normalizedRow, normalizedRow.id),
        resolveOwnerAndFollowStatus(sb, normalizedRow),
        sb.from("players").select("id, telegram_id, name, username, avatar_url, is_owner, role, border_id, coins, balance").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
      ]);
      return {
        status: 200,
        body: {
          player: compactPlayerForClient(
            {
              ...enriched,
              has_telegram_username: hasTgUsername,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError
            },
            { includePrivate: true }
          ),
          sessionToken: signSessionToken(normalizedRow.id, hasTgUsername),
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(normalizePlayer(p))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(ownerState.ownerPlayer) : null
        }
      };
    }
    app.post("/api/auth/telegram", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) {
        return res.status(503).json({
          error: "SUPABASE_NOT_CONFIGURED",
          message: "Tambahkan SUPABASE_URL dan SUPABASE_ANON_KEY di Settings -> Secrets."
        });
      }
      try {
        const initData = typeof req.body?.initData === "string" ? req.body.initData : "";
        const result = await handleTelegramLogin(sb, initData, req.body?.user);
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal login Telegram" });
      }
    });
    app.get("/api/auth/telegram-login", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) {
        return res.status(503).json({
          error: "SUPABASE_NOT_CONFIGURED",
          message: "Tambahkan SUPABASE_URL dan SUPABASE_ANON_KEY di Settings -> Secrets."
        });
      }
      try {
        const initData = typeof req.query.initData === "string" ? req.query.initData : "";
        const rawTgId = Number(req.query.tg_id);
        const queryUser = Number.isSafeInteger(rawTgId) && rawTgId > 0 ? {
          id: rawTgId,
          username: typeof req.query.username === "string" ? req.query.username : void 0,
          first_name: typeof req.query.first_name === "string" ? req.query.first_name : void 0,
          last_name: typeof req.query.last_name === "string" ? req.query.last_name : void 0,
          photo_url: typeof req.query.photo_url === "string" ? req.query.photo_url : void 0
        } : void 0;
        const result = await handleTelegramLogin(sb, initData, queryUser);
        return res.status(result.status).json(result.body);
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal login Telegram" });
      }
    });
    app.get("/api/auth/me", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) {
        return res.status(503).json({
          error: "SUPABASE_NOT_CONFIGURED",
          message: "Tambahkan SUPABASE_URL dan SUPABASE_ANON_KEY di Settings -> Secrets."
        });
      }
      try {
        const player = await ensureOwnerAndResolvePlayer(sb, req);
        const [enriched, ownerState, playersRes] = await Promise.all([
          enrichPlayerStats(sb, player, player.id),
          resolveOwnerAndFollowStatus(sb, player),
          sb.from("players").select("id, telegram_id, name, username, avatar_url, is_owner, role, border_id, coins, balance").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: true }).limit(50)
        ]);
        return res.json({
          player: compactPlayerForClient(
            {
              ...enriched,
              follows_owner: ownerState.followsOwner,
              joined_channel: ownerState.joinedChannel,
              channel_check_reason: ownerState.channelCheckReason,
              channel_check_error: ownerState.channelCheckError
            },
            { includePrivate: true }
          ),
          sessionToken: signSessionToken(player.id, enriched.has_telegram_username),
          players: (playersRes.data || []).filter((p) => isValidRealTelegramPlayerRow(p)).map((p) => compactPlayerForClient(normalizePlayer(p))),
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(ownerState.ownerPlayer) : null
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({
          error: err?.code || err?.message || "Gagal memuat akun",
          message: err?.message || "Gagal memuat akun"
        });
      }
    });
    app.patch("/api/players/me", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const updates = {};
        const rawFullName = typeof req.body?.full_name === "string" ? req.body.full_name : typeof req.body?.name === "string" ? req.body.name : void 0;
        if (rawFullName !== void 0) {
          const trimmedName = rawFullName.trim().slice(0, 20);
          if (!trimmedName) {
            return res.status(400).json({ error: "Nama tidak boleh kosong" });
          }
          updates.name = trimmedName;
        }
        if (typeof req.body?.username === "string") {
          const cachedHasTg = telegramHasUsernameCache.get(String(me.id));
          const hasTgUsername = me.is_owner ? true : cachedHasTg !== void 0 ? cachedHasTg : !/^tg_\d+/.test(String(me.username || ""));
          if (hasTgUsername) {
            return res.status(400).json({
              error: "Username mengikuti akun Telegram kamu dan tidak dapat diubah"
            });
          }
          const cleanedUsername = req.body.username.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().slice(0, 20);
          if (cleanedUsername.length < 3) {
            return res.status(400).json({
              error: "Username minimal 3 karakter (huruf, angka, atau _)"
            });
          }
          if (!me.is_owner && (cleanedUsername === "afz" || cleanedUsername === "istamina")) {
            return res.status(400).json({
              error: "Username tersebut khusus Owner dan tidak dapat digunakan"
            });
          }
          const { data: existingUsername } = await sb.from("players").select("id").ilike("username", cleanedUsername).neq("id", me.id).maybeSingle();
          if (existingUsername) {
            return res.status(400).json({ error: "Username sudah dipakai pengguna lain" });
          }
          updates.username = cleanedUsername;
        }
        if (typeof req.body?.bio === "string") {
          updates.bio = req.body.bio.trim().slice(0, 300);
        }
        if (req.body?.avatar_url !== void 0) {
          if (req.body.avatar_url === "" || req.body.avatar_url === null) {
            updates.avatar_url = null;
          } else if (typeof req.body.avatar_url === "string" && req.body.avatar_url.trim().startsWith("/api/media/avatar/")) {
          } else {
            const cleanAvatar = sanitizeUrl(req.body.avatar_url);
            if (!cleanAvatar) {
              return res.status(400).json({ error: "URL foto profil tidak valid" });
            }
            updates.avatar_url = cleanAvatar;
          }
        }
        if (Object.keys(updates).length === 0) {
          const [enriched2, ownerState2] = await Promise.all([
            enrichPlayerStats(sb, me, me.id),
            resolveOwnerAndFollowStatus(sb, me)
          ]);
          return res.json({
            player: compactPlayerForClient(
              {
                ...enriched2,
                follows_owner: ownerState2.followsOwner,
                joined_channel: ownerState2.joinedChannel,
                channel_check_reason: ownerState2.channelCheckReason,
                channel_check_error: ownerState2.channelCheckError
              },
              { includePrivate: true }
            )
          });
        }
        const { data: updated, error } = await sb.from("players").update(updates).eq("id", me.id).select("*").single();
        if (error) throw error;
        if (isUnlimitedOwner(updated)) {
          ownerRowCache = { ts: Date.now(), row: updated };
        }
        void syncProfilesTable(sb, updated);
        const [enriched, ownerState] = await Promise.all([
          enrichPlayerStats(sb, updated, me.id),
          resolveOwnerAndFollowStatus(sb, updated)
        ]);
        const fullUpdatedPlayer = compactPlayerForClient(
          {
            ...enriched,
            follows_owner: ownerState.followsOwner,
            joined_channel: ownerState.joinedChannel,
            channel_check_reason: ownerState.channelCheckReason,
            channel_check_error: ownerState.channelCheckError
          },
          { includePrivate: true }
        );
        broadcastToAll("player:updated", { player: compactPlayerForClient(fullUpdatedPlayer) });
        return res.json({ player: fullUpdatedPlayer });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal update profil" });
      }
    });
    app.get("/api/players", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        let query = sb.from("players").select("*").eq("is_banned", false).order("is_owner", { ascending: false }).order("created_at", { ascending: false }).limit(50);
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.or(`username.ilike.%${safeQ}%,name.ilike.%${safeQ}%`);
          }
        }
        const [{ data: rows, error }, followsRes, blocks] = await Promise.all([
          query,
          me?.id ? sb.from("follows").select("following_id").eq("follower_id", me.id) : Promise.resolve({ data: [] }),
          me?.id ? getBlockedSet(sb, me.id) : Promise.resolve({
            blockedByMe: /* @__PURE__ */ new Set(),
            blockedMe: /* @__PURE__ */ new Set(),
            anyBlocked: /* @__PURE__ */ new Set()
          })
        ]);
        if (error) throw error;
        const followingSet = new Set((followsRes.data || []).map((f) => f.following_id));
        const players = (rows || []).filter((p) => isValidRealTelegramPlayerRow(p) && !blocks.blockedMe.has(p.id)).map(
          (p) => compactPlayerForClient({
            ...normalizePlayer(p),
            is_following: followingSet.has(p.id),
            is_blocked_by_me: blocks.blockedByMe.has(p.id),
            has_blocked_me: false
          })
        );
        return res.json({ players });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat pengguna" });
      }
    });
    app.get("/api/players/me/blocked", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const { data: blockRows } = await sb.from("blocks").select("blocked_id").eq("blocker_id", me.id);
        const ids = (blockRows || []).map((b) => b.blocked_id);
        if (ids.length === 0) return res.json({ players: [] });
        const { data: players } = await sb.from("players").select("*").in("id", ids);
        return res.json({ players: (players || []).map((p) => normalizePlayer(p)) });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat daftar blokir" });
      }
    });
    app.get("/api/players/:identifier", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await cleanupLegacyDuplicateOwnerAccount(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const identifier = req.params.identifier;
        const query = isUuid(identifier) ? sb.from("players").select("*").eq("id", identifier).maybeSingle() : sb.from("players").select("*").ilike("username", identifier).maybeSingle();
        const { data: target, error } = await query;
        if (error) throw error;
        if (!target || !isValidRealTelegramPlayerRow(target)) {
          return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        }
        const enriched = await enrichPlayerStats(sb, target, me?.id || null);
        return res.json({ player: compactPlayerForClient(enriched) });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat profil" });
      }
    });
    app.get("/api/players/:id/followers", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.id;
        if (!isUuid(targetId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
          return res.json({ players: [] });
        }
        const { data: rows } = await sb.from("follows").select("follower_id").eq("following_id", targetId);
        const ids = (rows || []).map((r) => r.follower_id).filter((id) => !blocks.blockedMe.has(id));
        if (ids.length === 0) return res.json({ players: [] });
        const [{ data: players }, { data: myFollows }] = await Promise.all([
          sb.from("players").select("*").in("id", ids),
          sb.from("follows").select("following_id").eq("follower_id", me.id)
        ]);
        const followSet = new Set((myFollows || []).map((f) => f.following_id));
        return res.json({
          players: (players || []).map((p) => ({ ...normalizePlayer(p), is_following: followSet.has(p.id) }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat pengikut" });
      }
    });
    app.get("/api/players/:id/following", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.id;
        if (!isUuid(targetId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        if (targetId !== me.id && blocks.anyBlocked.has(targetId)) {
          return res.json({ players: [] });
        }
        const { data: rows } = await sb.from("follows").select("following_id").eq("follower_id", targetId);
        const ids = (rows || []).map((r) => r.following_id).filter((id) => !blocks.blockedMe.has(id));
        if (ids.length === 0) return res.json({ players: [] });
        const [{ data: players }, { data: myFollows }] = await Promise.all([
          sb.from("players").select("*").in("id", ids),
          sb.from("follows").select("following_id").eq("follower_id", me.id)
        ]);
        const followSet = new Set((myFollows || []).map((f) => f.following_id));
        return res.json({
          players: (players || []).map((p) => ({ ...normalizePlayer(p), is_following: followSet.has(p.id) }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat mengikuti" });
      }
    });
    app.post("/api/follows", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.body?.target_player_id;
        if (!isUuid(targetId) || targetId === me.id) {
          return res.status(400).json({ error: "Target tidak valid" });
        }
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(targetId)) {
          return res.status(403).json({ error: "Tidak bisa mengikuti pengguna yang diblokir" });
        }
        const { error } = await sb.from("follows").upsert({ follower_id: me.id, following_id: targetId }, { onConflict: "follower_id,following_id" });
        if (error) throw error;
        const { data: notif } = await sb.from("notifications").insert({
          to_player_id: targetId,
          from_player_id: me.id,
          type: "follow",
          title: `@${me.username} mulai mengikuti kamu`,
          is_read: false
        }).select("*").single();
        if (notif) {
          broadcastToPlayer(targetId, "notification:new", { ...notif, from_player: me });
        }
        gateStatusCache.delete(me.id);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(me.id, { ts: Date.now(), ok: true });
        }
        broadcastToAll("player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal follow", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/follows/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.targetId;
        if (!isUuid(targetId)) return res.status(400).json({ error: "Target tidak valid" });
        const { error } = await sb.from("follows").delete().eq("follower_id", me.id).eq("following_id", targetId);
        if (error) throw error;
        gateStatusCache.delete(me.id);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        broadcastToAll("player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal unfollow", ...err?.code ? { code: err.code } : {} });
      }
    });
    const handleVerifyChannelJoin = async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        gateStatusCache.delete(me.id);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me, { forceChannelRefresh: true });
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(me.id, { ts: Date.now(), ok: true });
        }
        return res.json({
          ok: true,
          joined_channel: ownerState.joinedChannel,
          follows_owner: ownerState.followsOwner,
          status: ownerState.channelCheckStatus,
          reason: ownerState.channelCheckReason,
          error: ownerState.channelCheckError,
          channel_url: ownerState.channelUrl,
          channel_username: ownerState.channelUsername
        });
      } catch (err) {
        return res.status(err?.status || 500).json({
          error: err?.message || "Gagal memverifikasi status join channel",
          ...err?.code ? { code: err.code } : {}
        });
      }
    };
    app.post("/api/channel/verify", handleVerifyChannelJoin);
    app.get("/api/channel/verify", handleVerifyChannelJoin);
    app.get("/api/gate/status", async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const fresh = req.query.fresh === "1";
        if (fresh) {
          gateStatusCache.delete(me.id);
        }
        const ownerState = await resolveOwnerAndFollowStatus(sb, me, {
          forceChannelRefresh: fresh
        });
        if (ownerState.followsOwner && ownerState.joinedChannel) {
          gateStatusCache.set(me.id, { ts: Date.now(), ok: true });
        } else {
          gateStatusCache.delete(me.id);
        }
        return res.json({
          ok: Boolean(ownerState.followsOwner && ownerState.joinedChannel),
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel,
          ownerPlayer: ownerState.ownerPlayer ? compactPlayerForClient(ownerState.ownerPlayer) : null,
          channel_check_error: ownerState.channelCheckError,
          channel_check_reason: ownerState.channelCheckReason
        });
      } catch (err) {
        return res.status(err?.status || 500).json({
          error: err?.message || "Gagal mengecek status syarat masuk",
          ...err?.code ? { code: err.code } : {}
        });
      }
    });
    app.post("/api/blocks", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.body?.target_player_id;
        if (!isUuid(targetId) || targetId === me.id) {
          return res.status(400).json({ error: "Target tidak valid" });
        }
        const { error } = await sb.from("blocks").upsert({ blocker_id: me.id, blocked_id: targetId }, { onConflict: "blocker_id,blocked_id" });
        if (error) throw error;
        await Promise.all([
          sb.from("follows").delete().eq("follower_id", me.id).eq("following_id", targetId),
          sb.from("follows").delete().eq("follower_id", targetId).eq("following_id", me.id)
        ]);
        gateStatusCache.delete(me.id);
        gateStatusCache.delete(targetId);
        const ownerState = await resolveOwnerAndFollowStatus(sb, me);
        broadcastToPlayer(targetId, "player:updated", { id: me.id });
        broadcastToPlayer(me.id, "player:updated", { id: targetId });
        return res.json({
          ok: true,
          follows_owner: ownerState.followsOwner,
          joined_channel: ownerState.joinedChannel
        });
      } catch (err) {
        return res.status(err?.status || 500).json({ error: err?.message || "Gagal memblokir", ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/blocks/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetId = req.params.targetId;
        if (!isUuid(targetId)) return res.status(400).json({ error: "Target tidak valid" });
        const { error } = await sb.from("blocks").delete().eq("blocker_id", me.id).eq("blocked_id", targetId);
        if (error) throw error;
        broadcastToPlayer(targetId, "player:updated", { id: me.id });
        broadcastToPlayer(me.id, "player:updated", { id: targetId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membuka blokir" });
      }
    });
    async function getPostViewsMergedByPost(sb, postIds, caps, postCreatedAtMap) {
      const result = /* @__PURE__ */ new Map();
      for (const id of postIds) {
        result.set(id, {});
      }
      if (postIds.length === 0) return result;
      const postViewsTablePromise = caps.hasPostViewsTable ? sb.from("post_views").select("post_id, player_id, created_at").in("post_id", postIds) : Promise.resolve({ data: [] });
      const notifViewsPromise = sb.from("notifications").select("post_id, from_player_id, type, created_at").in("post_id", postIds);
      const likesPromise = caps.likesPlayerId ? sb.from("post_likes").select("post_id, player_id").in("post_id", postIds) : Promise.resolve({ data: [] });
      const commentsPromise = caps.commentsPlayerId ? sb.from("post_comments").select("post_id, player_id, created_at").in("post_id", postIds) : Promise.resolve({ data: [] });
      const repostsPromise = caps.postsOriginalPostId && caps.postsPlayerId ? sb.from("posts").select("original_post_id, player_id, created_at").in("original_post_id", postIds) : Promise.resolve({ data: [] });
      const [postViewsRes, notifRes, likesRes, commentsRes, repostsRes] = await Promise.all([
        postViewsTablePromise,
        notifViewsPromise,
        likesPromise,
        commentsPromise,
        repostsPromise
      ]);
      const addViewer = (postId, playerId, ts) => {
        if (!postId || !playerId) return;
        const m = result.get(postId);
        if (!m) return;
        if (!m[playerId]) {
          m[playerId] = ts || postCreatedAtMap?.get(postId) || (/* @__PURE__ */ new Date()).toISOString();
        }
      };
      for (const r of postViewsRes?.data || []) {
        addViewer(r.post_id, r.player_id, r.created_at);
      }
      for (const r of notifRes?.data || []) {
        if (r.type === "post_pin" || r.type === "chat_pin" || r.type === "border_drop_meta" || r.type === "gift_bag") {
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
      for (const r of likesRes?.data || []) {
        addViewer(r.post_id, r.player_id, r.created_at || postCreatedAtMap?.get(r.post_id) || "2026-11-28T00:00:00.000Z");
      }
      return result;
    }
    async function hydratePosts(sb, rawPosts, viewer, blockedSet) {
      const caps = await detectSchemaCaps(sb);
      const visible = rawPosts.filter((p) => {
        if (p.is_deleted) return false;
        if (p.player_id && blockedSet.has(p.player_id)) return false;
        return true;
      });
      if (visible.length === 0) return [];
      const origIds = Array.from(
        new Set(visible.map((p) => p.original_post_id).filter((id) => Boolean(id)))
      );
      let origMap = /* @__PURE__ */ new Map();
      if (origIds.length > 0 && caps.postsOriginalPostId) {
        const { data: origRows } = await sb.from("posts").select("*").in("id", origIds);
        for (const o of origRows || []) {
          if (!o.is_deleted && (!o.player_id || !blockedSet.has(o.player_id))) {
            origMap.set(o.id, o);
          }
        }
      }
      const playerIds = [];
      const tgIds = [];
      for (const p of visible) {
        if (p.player_id) playerIds.push(p.player_id);
        if (p.telegram_id) tgIds.push(Number(p.telegram_id));
      }
      for (const o of origMap.values()) {
        if (o.player_id) playerIds.push(o.player_id);
        if (o.telegram_id) tgIds.push(Number(o.telegram_id));
      }
      const postIds = visible.map((p) => p.id);
      const postCreatedAtMap = new Map(
        visible.map((p) => [p.id, p.created_at || (/* @__PURE__ */ new Date()).toISOString()])
      );
      const likesPromise = !viewer ? Promise.resolve({ data: [] }) : caps.likesPlayerId ? sb.from("post_likes").select("post_id").eq("player_id", viewer.id).in("post_id", postIds) : caps.likesTelegramId && viewer.telegram_id ? sb.from("post_likes").select("post_id").eq("telegram_id", viewer.telegram_id).in("post_id", postIds) : Promise.resolve({ data: [] });
      const commentsCountPromise = !caps.postsCommentsCount ? sb.from("post_comments").select("post_id").in("post_id", postIds) : Promise.resolve({ data: null });
      const allHydratedPostIds = Array.from(/* @__PURE__ */ new Set([...postIds, ...Array.from(origMap.keys())]));
      const pinsPromise = allHydratedPostIds.length > 0 ? sb.from("notifications").select("post_id, title, created_at").eq("type", "post_pin").in("post_id", allHydratedPostIds) : Promise.resolve({ data: [] });
      const [playersMap, { data: myLikes }, commentsRowsRes, mergedViewsByPost, pinsRes] = await Promise.all([
        getPlayersMap(sb, playerIds, tgIds),
        likesPromise,
        commentsCountPromise,
        getPostViewsMergedByPost(sb, postIds, caps, postCreatedAtMap),
        pinsPromise
      ]);
      const pinMap = /* @__PURE__ */ new Map();
      for (const pr of pinsRes?.data || []) {
        if (!pr.post_id) continue;
        const scope = pr.title === "feed" ? "feed" : "profile";
        const existing = pinMap.get(pr.post_id);
        if (!existing || scope === "feed" && existing.pinned_scope !== "feed") {
          pinMap.set(pr.post_id, {
            pinned_at: pr.created_at || (/* @__PURE__ */ new Date()).toISOString(),
            pinned_scope: scope
          });
        }
      }
      const likedSet = new Set((myLikes || []).map((l) => l.post_id));
      const commentCountsMap = /* @__PURE__ */ new Map();
      if (Array.isArray(commentsRowsRes.data)) {
        for (const cr of commentsRowsRes.data) {
          commentCountsMap.set(cr.post_id, (commentCountsMap.get(cr.post_id) || 0) + 1);
        }
      }
      const normalizePost = (p) => {
        const rawMediaUrls = Array.isArray(p.media_urls) && p.media_urls.length > 0 ? p.media_urls : p.media_url ? [p.media_url] : [];
        const mediaUrls = rawMediaUrls.map((u, idx) => p.id ? toCompactMediaRef(u, `/api/media/post/${p.id}/${idx}`) : u).filter(Boolean);
        const author = resolveAuthorFromRow(p, playersMap);
        const viewMap = mergedViewsByPost.get(p.id);
        const trackedViews = viewMap ? Object.keys(viewMap).length : 0;
        const colViews = Number(p.views_count ?? 0);
        const pinInfo = pinMap.get(p.id) || null;
        const { media_url: _omitMediaUrl, ...restPost } = p;
        return {
          ...restPost,
          player_id: p.player_id || author?.id || "",
          media_urls: mediaUrls,
          tagged_usernames: Array.isArray(p.tagged_usernames) ? p.tagged_usernames : [],
          likes_count: Number(p.likes_count ?? p.likes ?? 0),
          comments_count: Number(p.comments_count ?? commentCountsMap.get(p.id) ?? 0),
          views_count: Math.max(trackedViews, colViews),
          viewed_by_me: Boolean(viewer?.id && viewMap && viewMap[viewer.id]),
          is_pinned: Boolean(pinInfo),
          pinned_at: pinInfo?.pinned_at || null,
          pinned_scope: pinInfo?.pinned_scope || null,
          player: author ? compactPlayerForClient(author) : null
        };
      };
      return visible.map((p) => {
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
          original_post: normalizedOrig
        };
      }).filter((p) => p !== null);
    }
    app.get("/api/posts", async (req, res) => {
      res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.set("Pragma", "no-cache");
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const [caps, me] = await Promise.all([detectSchemaCaps(sb), resolveViewerOrGuest(sb, req)]);
        const blocks = me?.id ? await getBlockedSet(sb, me.id) : {
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        };
        const playerIdFilter = typeof req.query.playerId === "string" ? req.query.playerId.trim() : null;
        const includeReposts = req.query.includeReposts === "1";
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        if (playerIdFilter) {
          if (!isUuid(playerIdFilter) || blocks.anyBlocked.has(playerIdFilter)) {
            return res.json({ posts: [] });
          }
        }
        const feedLimit = playerIdFilter || q ? 60 : 30;
        let query = sb.from("posts").select("*").order("created_at", { ascending: false }).limit(feedLimit);
        if (caps.postsIsDeleted) {
          query = query.eq("is_deleted", false);
        }
        if (!playerIdFilter && !includeReposts && caps.postsOriginalPostId) {
          query = query.is("original_post_id", null);
        }
        if (playerIdFilter) {
          query = query.eq("player_id", playerIdFilter);
        }
        if (q) {
          const safeQ = q.replace(/[%_,()]/g, "");
          if (safeQ) {
            query = query.ilike("caption", `%${safeQ}%`);
          }
        }
        const { data: rawPosts, error } = await query;
        if (error) throw error;
        let posts = await hydratePosts(sb, rawPosts || [], me, blocks.anyBlocked);
        if (playerIdFilter) {
          posts = posts.filter((p) => p.player_id === playerIdFilter);
          posts.sort((a, b) => {
            const ap = a.is_pinned ? 1 : 0;
            const bp = b.is_pinned ? 1 : 0;
            if (ap !== bp) return bp - ap;
            if (ap && bp) {
              return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
            }
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
        } else if (!q) {
          posts.sort((a, b) => {
            const ap = a.is_pinned && a.pinned_scope === "feed" ? 1 : 0;
            const bp = b.is_pinned && b.pinned_scope === "feed" ? 1 : 0;
            if (ap !== bp) return bp - ap;
            if (ap && bp) {
              return new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
            }
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          });
        }
        return res.json({ posts });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat postingan" });
      }
    });
    app.get("/api/posts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = me?.id ? await getBlockedSet(sb, me.id) : {
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        };
        let q = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) q = q.eq("is_deleted", false);
        const { data: raw, error } = await q.maybeSingle();
        if (error) throw error;
        if (!raw || raw.player_id && blocks.anyBlocked.has(raw.player_id)) {
          return res.status(404).json({ error: "Postingan tidak ditemukan" });
        }
        const hydrated = await hydratePosts(sb, [raw], me, blocks.anyBlocked);
        return res.json({ post: hydrated[0] || null });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat postingan" });
      }
    });
    app.post("/api/posts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk memposting."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
        const repostCaption = typeof req.body?.repost_caption === "string" ? req.body.repost_caption.trim() : null;
        const originalPostId = isUuid(req.body?.original_post_id) ? req.body.original_post_id : null;
        const rawUrls = Array.isArray(req.body?.media_urls) ? req.body.media_urls : typeof req.body?.media_url === "string" && req.body.media_url ? [req.body.media_url] : [];
        const mediaUrls = rawUrls.map((u) => sanitizeUrl(u)).filter((u) => Boolean(u));
        let mediaType = typeof req.body?.media_type === "string" ? req.body.media_type : "text";
        if (mediaUrls.length > 1) {
          mediaType = "carousel";
        } else if (mediaUrls.length === 1 && mediaType === "text") {
          const lower = mediaUrls[0].toLowerCase();
          mediaType = /\.(mp4|webm|mov|m4v|3gp)(\?|$)/.test(lower) ? "video" : "image";
        } else if (mediaUrls.length === 0) {
          mediaType = "text";
        }
        if (!caption && mediaUrls.length === 0 && !originalPostId) {
          return res.status(400).json({ error: "Isi caption atau pilih media terlebih dahulu" });
        }
        const mentionsFromText = extractMentions(`${caption} ${repostCaption || ""}`);
        const extraTags = Array.isArray(req.body?.tagged_usernames) ? req.body.tagged_usernames.filter((u) => typeof u === "string").map((u) => u.replace(/^@/, "").trim().toLowerCase()) : [];
        const taggedUsernames = Array.from(/* @__PURE__ */ new Set([...mentionsFromText, ...extraTags])).filter(Boolean);
        const insertPayload = {
          player_id: me.id,
          caption: caption || null,
          media_type: mediaType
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
        const { data: inserted, error } = await sb.from("posts").insert(insertPayload).select("*").single();
        if (error) throw error;
        if (taggedUsernames.length > 0) {
          const blocks2 = await getBlockedSet(sb, me.id);
          const { data: taggedPlayers } = await sb.from("players").select("id, username").in("username", taggedUsernames);
          for (const tp of taggedPlayers || []) {
            if (tp.id !== me.id && !blocks2.anyBlocked.has(tp.id)) {
              const { data: notif } = await sb.from("notifications").insert({
                to_player_id: tp.id,
                from_player_id: me.id,
                type: "tag",
                title: `@${me.username} menandai kamu di postingan`,
                post_id: inserted.id,
                is_read: false
              }).select("*").single();
              if (notif) {
                broadcastToPlayer(tp.id, "notification:new", { ...notif, from_player: me });
              }
            }
          }
        }
        const blocks = await getBlockedSet(sb, me.id);
        const [hydrated] = await hydratePosts(sb, [inserted], me, blocks.anyBlocked);
        broadcastToAll("post:created", hydrated);
        return res.status(201).json({ post: hydrated });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        const msg = String(err?.message || "Gagal membuat postingan");
        if (msg.toLowerCase().includes("row-level security")) {
          return res.status(500).json({
            error: "Supabase RLS memblokir INSERT ke tabel posts. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel posts di Supabase."
          });
        }
        return res.status(status).json({ error: msg, ...err?.code ? { code: err.code } : {} });
      }
    });
    app.delete("/api/posts/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("posts").select("*").eq("id", postId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        const isPostOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isPostOwner && !me.is_owner) {
          return res.status(403).json({ error: "Kamu tidak bisa menghapus postingan orang lain" });
        }
        if (caps.postsIsDeleted) {
          const { error } = await sb.from("posts").update({ is_deleted: true }).eq("id", postId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("posts").delete().eq("id", postId);
          if (error) throw error;
        }
        broadcastToAll("post:deleted", { id: postId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus postingan" });
      }
    });
    app.post("/api/posts/:id/pin", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQ = sb.from("posts").select("id, player_id, is_deleted").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({
            error: "Kamu hanya bisa menyematkan postinganmu sendiri"
          });
        }
        const rawScope = req.body?.scope;
        const requestedScope = rawScope === "feed" || rawScope === "profile" ? rawScope : null;
        const forceUnpin = req.body?.unpin === true;
        const desiredScope = requestedScope === "feed" && isUnlimitedOwner(me) ? "feed" : "profile";
        const { data: existingPins } = await sb.from("notifications").select("id, title, created_at").eq("type", "post_pin").eq("post_id", postId);
        const existing = existingPins && existingPins.length > 0 ? existingPins[0] : null;
        let isPinned = false;
        let pinnedAt = null;
        let pinnedScope = null;
        if (existing) {
          if (!forceUnpin && requestedScope && existing.title !== desiredScope) {
            await sb.from("notifications").update({ title: desiredScope }).eq("id", existing.id);
            isPinned = true;
            pinnedAt = existing.created_at || (/* @__PURE__ */ new Date()).toISOString();
            pinnedScope = desiredScope;
          } else {
            await sb.from("notifications").delete().eq("type", "post_pin").eq("post_id", postId);
            isPinned = false;
            pinnedAt = null;
            pinnedScope = null;
          }
        } else if (!forceUnpin) {
          const { data: insertedPin, error: pinErr } = await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "post_pin",
            title: desiredScope,
            message: "post_pin",
            post_id: postId,
            is_read: true
          }).select("created_at").single();
          if (pinErr) throw pinErr;
          isPinned = true;
          pinnedAt = insertedPin?.created_at || (/* @__PURE__ */ new Date()).toISOString();
          pinnedScope = desiredScope;
        }
        broadcastToAll("post:updated", {
          id: postId,
          is_pinned: isPinned,
          pinned_at: pinnedAt,
          pinned_scope: pinnedScope
        });
        return res.json({
          ok: true,
          is_pinned: isPinned,
          pinned_at: pinnedAt,
          pinned_scope: pinnedScope
        });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menyematkan postingan" });
      }
    });
    app.post("/api/posts/:id/like", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQuery = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) postQuery = postQuery.eq("is_deleted", false);
        const { data: post } = await postQuery.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        let likeCheck = sb.from("post_likes").select("*").eq("post_id", postId);
        if (caps.likesPlayerId) {
          likeCheck = likeCheck.eq("player_id", me.id);
        } else if (caps.likesTelegramId && me.telegram_id) {
          likeCheck = likeCheck.eq("telegram_id", me.telegram_id);
        }
        const { data: existing } = await likeCheck.maybeSingle();
        let liked = false;
        if (existing) {
          if (caps.likesId && existing.id) {
            await sb.from("post_likes").delete().eq("id", existing.id);
          } else {
            let delQ = sb.from("post_likes").delete().eq("post_id", postId);
            if (caps.likesPlayerId) delQ = delQ.eq("player_id", me.id);
            else if (caps.likesTelegramId && me.telegram_id) delQ = delQ.eq("telegram_id", me.telegram_id);
            await delQ;
          }
          liked = false;
        } else {
          const likeInsert = { post_id: postId };
          if (caps.likesPlayerId) likeInsert.player_id = me.id;
          if (caps.likesTelegramId && me.telegram_id) likeInsert.telegram_id = me.telegram_id;
          await sb.from("post_likes").insert(likeInsert);
          liked = true;
          if (post.player_id && post.player_id !== me.id) {
            const { data: notif } = await sb.from("notifications").insert({
              to_player_id: post.player_id,
              from_player_id: me.id,
              type: "like",
              title: `@${me.username} menyukai postinganmu`,
              post_id: postId,
              is_read: false
            }).select("*").single();
            if (notif) {
              broadcastToPlayer(post.player_id, "notification:new", { ...notif, from_player: me });
            }
          }
        }
        const { count } = await sb.from("post_likes").select("*", { count: "exact", head: true }).eq("post_id", postId);
        const baseCount = Number(post.likes_count ?? post.likes ?? 0);
        const likesCount = count ?? Math.max(0, baseCount + (liked ? 1 : -1));
        const postLikeUpdate = {};
        if (caps.postsLikesCount) postLikeUpdate.likes_count = likesCount;
        if (caps.postsLikes) postLikeUpdate.likes = likesCount;
        if (Object.keys(postLikeUpdate).length > 0) {
          await sb.from("posts").update(postLikeUpdate).eq("id", postId);
        }
        broadcastToAll("post:updated", { id: postId, likes_count: likesCount });
        return res.json({ liked, likes_count: likesCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal like postingan" });
      }
    });
    async function recordPostViewsForViewer(sb, rawPostIds, viewerId) {
      const caps = await detectSchemaCaps(sb);
      const validIds = Array.from(new Set(rawPostIds.filter((id) => isUuid(id)))).slice(0, 50);
      if (validIds.length === 0) return {};
      let postQ = sb.from("posts").select("id, player_id, created_at").in("id", validIds);
      if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
      const { data: existingPosts } = await postQ;
      const activePosts = existingPosts || [];
      const activeIds = activePosts.map((p) => p.id);
      if (activeIds.length === 0) return {};
      const postCreatedAtMap = new Map(
        activePosts.map((p) => [p.id, p.created_at || (/* @__PURE__ */ new Date()).toISOString()])
      );
      const resultCounts = {};
      if (caps.hasPostViewsTable) {
        const { data: alreadyRows } = await sb.from("post_views").select("post_id").eq("player_id", viewerId).in("post_id", activeIds);
        const alreadySet = new Set((alreadyRows || []).map((r) => r.post_id));
        const toInsert = activeIds.filter((id) => !alreadySet.has(id)).map((id) => ({ post_id: id, player_id: viewerId }));
        if (toInsert.length > 0) {
          await sb.from("post_views").upsert(toInsert, { onConflict: "post_id,player_id" });
        }
        const merged2 = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
        for (const postId of activeIds) {
          const nextCount = Object.keys(merged2.get(postId) || {}).length;
          resultCounts[postId] = nextCount;
          if (toInsert.some((ins) => ins.post_id === postId)) {
            if (caps.postsViewsCount) {
              await sb.from("posts").update({ views_count: nextCount }).eq("id", postId);
            }
            broadcastToAll("post:updated", { id: postId, views_count: nextCount });
          }
        }
        return resultCounts;
      }
      const { data: existingViewRows } = await sb.from("notifications").select("post_id").eq("type", "post_view").eq("from_player_id", viewerId).in("post_id", activeIds);
      const alreadyViewedSet = new Set((existingViewRows || []).map((r) => r.post_id));
      const missingIds = activeIds.filter((id) => !alreadyViewedSet.has(id));
      if (missingIds.length > 0) {
        const rowsToInsert = missingIds.map((postId) => ({
          user_id: null,
          to_player_id: null,
          from_player_id: viewerId,
          type: "post_view",
          title: "post_view",
          message: "post_view",
          post_id: postId,
          is_read: true
        }));
        const { error: batchErr } = await sb.from("notifications").insert(rowsToInsert);
        if (batchErr) {
          console.warn("[post-views insert]", batchErr.message);
        }
      }
      const merged = await getPostViewsMergedByPost(sb, activeIds, caps, postCreatedAtMap);
      for (const postId of activeIds) {
        const nextCount = Object.keys(merged.get(postId) || {}).length;
        resultCounts[postId] = nextCount;
        if (missingIds.includes(postId)) {
          if (caps.postsViewsCount) {
            await sb.from("posts").update({ views_count: nextCount }).eq("id", postId);
          }
          broadcastToAll("post:updated", { id: postId, views_count: nextCount });
        }
      }
      return resultCounts;
    }
    app.post("/api/posts/views/batch", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const rawIds = Array.isArray(req.body?.post_ids) ? req.body.post_ids.map(String) : [];
        const views = await recordPostViewsForViewer(sb, rawIds, me.id);
        return res.json({ views });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal mencatat view postingan" });
      }
    });
    app.post("/api/posts/:id/view", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const views = await recordPostViewsForViewer(sb, [postId], me.id);
        return res.json({ ok: true, views_count: views[postId] ?? 0 });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal mencatat view postingan" });
      }
    });
    app.get("/api/posts/:id/views", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        let postQ = sb.from("posts").select("id, player_id, created_at, is_deleted").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        if (post.player_id !== me.id && !isUnlimitedOwner(me)) {
          return res.status(403).json({
            error: "Hanya pemilik postingan yang dapat melihat daftar penonton"
          });
        }
        const postCreatedAtMap = /* @__PURE__ */ new Map([
          [postId, post.created_at || (/* @__PURE__ */ new Date()).toISOString()]
        ]);
        const mergedByPost = await getPostViewsMergedByPost(sb, [postId], caps, postCreatedAtMap);
        const mergedMap = mergedByPost.get(postId) || {};
        const rawViewers = Object.entries(mergedMap).map(([playerId, createdAt]) => ({
          id: `${postId}:${playerId}`,
          post_id: postId,
          player_id: playerId,
          created_at: createdAt
        })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const pMap = await getPlayersMap(
          sb,
          rawViewers.map((v) => v.player_id)
        );
        const viewers = rawViewers.map((v) => ({
          ...v,
          player: pMap.get(v.player_id) || null
        })).filter((v) => !isLegacyDuplicateOwnerRow(v.player));
        return res.json({ viewers, views_count: viewers.length });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal memuat penonton postingan" });
      }
    });
    app.get("/api/posts/:id/comments", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const postId = req.params.id;
        if (!isUuid(postId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: rows, error } = await sb.from("post_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true });
        if (error) throw error;
        const commentRows = rows || [];
        const playerIds = commentRows.map((c) => c.player_id).filter(Boolean);
        const tgIds = commentRows.map((c) => Number(c.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);
        const commentIds = commentRows.map((c) => c.id);
        const [playersMap, myLikesRes] = await Promise.all([
          getPlayersMap(sb, playerIds, tgIds),
          me?.id && commentIds.length > 0 && caps.commentsLikesCount ? sb.from("comment_likes").select("comment_id").eq("player_id", me.id).in("comment_id", commentIds).then((r) => r, () => ({ data: [] })) : Promise.resolve({ data: [] })
        ]);
        const likedSet = new Set((myLikesRes.data || []).map((l) => l.comment_id));
        const comments = commentRows.map((c) => {
          const rawText = c.text ?? c.comment ?? "";
          const author = resolveAuthorFromRow(c, playersMap);
          if (!author || !isUuid(author.id)) return null;
          return {
            ...c,
            player_id: c.player_id || author.id,
            text: c.is_deleted ? "Komentar ini dihapus" : rawText,
            likes_count: Number(c.likes_count || 0),
            player: author,
            liked_by_me: likedSet.has(c.id)
          };
        }).filter((c) => c !== null);
        return res.json({ comments });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat komentar" });
      }
    });
    app.post("/api/posts/:id/comments", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk berkomentar."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const postId = req.params.id;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        const parentCommentId = isUuid(req.body?.parent_comment_id) ? req.body.parent_comment_id : null;
        if (!isUuid(postId) || !text) {
          return res.status(400).json({ error: "Komentar tidak boleh kosong" });
        }
        let postQ = sb.from("posts").select("*").eq("id", postId);
        if (caps.postsIsDeleted) postQ = postQ.eq("is_deleted", false);
        const { data: post } = await postQ.maybeSingle();
        if (!post) return res.status(404).json({ error: "Postingan tidak ditemukan" });
        const commentInsert = { post_id: postId, player_id: me.id };
        if (caps.commentsTelegramId && me.telegram_id) commentInsert.telegram_id = me.telegram_id;
        if (caps.commentsUsername) commentInsert.username = me.username;
        if (caps.commentsFullName) commentInsert.full_name = me.full_name || me.name;
        if (caps.commentsAvatarUrl) commentInsert.avatar_url = me.avatar_url || null;
        if (caps.commentsText) commentInsert.text = text;
        if (caps.commentsComment) commentInsert.comment = text;
        if (caps.commentsParentId) commentInsert.parent_comment_id = parentCommentId;
        if (caps.commentsIsDeleted) commentInsert.is_deleted = false;
        if (caps.commentsLikesCount) commentInsert.likes_count = 0;
        const { data: inserted, error } = await sb.from("post_comments").insert(commentInsert).select("*").single();
        if (error) throw error;
        const { count } = await sb.from("post_comments").select("*", { count: "exact", head: true }).eq("post_id", postId);
        const commentsCount = count ?? (post.comments_count || 0) + 1;
        const sideEffects = [];
        if (caps.postsCommentsCount) {
          sideEffects.push(
            Promise.resolve(sb.from("posts").update({ comments_count: commentsCount }).eq("id", postId))
          );
        }
        if (post.player_id && post.player_id !== me.id) {
          sideEffects.push(
            (async () => {
              const { data: notif } = await sb.from("notifications").insert({
                to_player_id: post.player_id,
                from_player_id: me.id,
                type: "comment",
                title: `@${me.username} mengomentari postinganmu`,
                post_id: postId,
                is_read: false
              }).select("*").single();
              if (notif) {
                broadcastToPlayer(post.player_id, "notification:new", { ...notif, from_player: me });
              }
            })()
          );
        }
        if (parentCommentId && caps.commentsParentId) {
          sideEffects.push(
            (async () => {
              const { data: parent } = await sb.from("post_comments").select("player_id").eq("id", parentCommentId).maybeSingle();
              if (parent && parent.player_id && parent.player_id !== me.id && parent.player_id !== post.player_id) {
                const { data: notif } = await sb.from("notifications").insert({
                  to_player_id: parent.player_id,
                  from_player_id: me.id,
                  type: "comment",
                  title: `@${me.username} membalas komentarmu`,
                  post_id: postId,
                  is_read: false
                }).select("*").single();
                if (notif) {
                  broadcastToPlayer(parent.player_id, "notification:new", { ...notif, from_player: me });
                }
              }
            })()
          );
        }
        const mentions = extractMentions(text);
        if (mentions.length > 0) {
          sideEffects.push(
            (async () => {
              const { data: mentioned } = await sb.from("players").select("id, username").in("username", mentions);
              await Promise.allSettled(
                (mentioned || []).filter((mp) => mp.id !== me.id && mp.id !== post.player_id).map(async (mp) => {
                  const { data: notif } = await sb.from("notifications").insert({
                    to_player_id: mp.id,
                    from_player_id: me.id,
                    type: "mention",
                    title: `@${me.username} menyebut kamu di komentar`,
                    post_id: postId,
                    is_read: false
                  }).select("*").single();
                  if (notif) {
                    broadcastToPlayer(mp.id, "notification:new", { ...notif, from_player: me });
                  }
                })
              );
            })()
          );
        }
        if (sideEffects.length > 0) {
          await Promise.allSettled(sideEffects);
        }
        broadcastToAll("post:updated", { id: postId, comments_count: commentsCount });
        return res.status(201).json({
          comment: {
            ...inserted,
            player_id: inserted.player_id || me.id,
            text: inserted.text ?? inserted.comment ?? text,
            likes_count: Number(inserted.likes_count || 0),
            player: me,
            liked_by_me: false
          },
          comments_count: commentsCount
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim komentar" });
      }
    });
    app.post("/api/comments/:id/like", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const commentId = req.params.id;
        if (!isUuid(commentId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: comment } = await sb.from("post_comments").select("id, likes_count").eq("id", commentId).maybeSingle();
        if (!comment) return res.status(404).json({ error: "Komentar tidak ditemukan" });
        const { data: existing } = await sb.from("comment_likes").select("id").eq("comment_id", commentId).eq("player_id", me.id).maybeSingle();
        let liked = false;
        if (existing) {
          await sb.from("comment_likes").delete().eq("id", existing.id);
          liked = false;
        } else {
          await sb.from("comment_likes").upsert({ comment_id: commentId, player_id: me.id }, { onConflict: "comment_id,player_id" });
          liked = true;
        }
        const { count } = await sb.from("comment_likes").select("*", { count: "exact", head: true }).eq("comment_id", commentId);
        const likesCount = count ?? Math.max(0, (comment.likes_count || 0) + (liked ? 1 : -1));
        await sb.from("post_comments").update({ likes_count: likesCount }).eq("id", commentId);
        return res.json({ liked, likes_count: likesCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal like komentar" });
      }
    });
    app.delete("/api/comments/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const commentId = req.params.id;
        if (!isUuid(commentId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("post_comments").select("*").eq("id", commentId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Komentar tidak ditemukan" });
        const isCommentOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isCommentOwner && !me.is_owner) {
          return res.status(403).json({ error: "Tidak bisa menghapus komentar orang lain" });
        }
        if (caps.commentsIsDeleted) {
          const { error } = await sb.from("post_comments").update({ is_deleted: true }).eq("id", commentId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("post_comments").delete().eq("id", commentId);
          if (error) throw error;
        }
        if (existing.post_id) {
          broadcastToAll("post:updated", { id: existing.post_id });
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus komentar" });
      }
    });
    app.get("/api/stories", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await resolveViewerOrGuest(sb, req);
        const blocks = me?.id ? await getBlockedSet(sb, me.id) : {
          blockedByMe: /* @__PURE__ */ new Set(),
          blockedMe: /* @__PURE__ */ new Set(),
          anyBlocked: /* @__PURE__ */ new Set()
        };
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        let query = sb.from("stories").select("*").gt("expires_at", nowIso).order("created_at", { ascending: true });
        if (caps.storiesIsDeleted) {
          query = query.eq("is_deleted", false);
        }
        const { data: rawStories, error } = await query;
        if (error) throw error;
        const visibleStories = (rawStories || []).filter((s) => {
          if (s.is_deleted) return false;
          if (s.expires_at && new Date(s.expires_at).getTime() <= Date.now()) return false;
          if (s.player_id && blocks.anyBlocked.has(s.player_id)) return false;
          return true;
        });
        if (visibleStories.length === 0) return res.json({ storyGroups: [] });
        const storyIds = visibleStories.map((s) => s.id);
        const playerIds = visibleStories.map((s) => s.player_id).filter(Boolean);
        const tgIds = visibleStories.map((s) => Number(s.telegram_id)).filter((n) => Number.isFinite(n) && n > 0);
        const [playersMap, viewsRes, reactsRes] = await Promise.all([
          getPlayersMap(sb, playerIds, tgIds),
          sb.from("story_views").select("story_id, player_id").in("story_id", storyIds).then((r) => r, () => ({ data: [] })),
          sb.from("story_reacts").select("*").in("story_id", storyIds).order("created_at", { ascending: true }).then((r) => r, () => ({ data: [] }))
        ]);
        const reactPlayerIds = (reactsRes.data || []).map((r) => r.player_id).filter(Boolean);
        const reactPlayersMap = await getPlayersMap(sb, reactPlayerIds);
        const viewsByStory = /* @__PURE__ */ new Map();
        for (const v of viewsRes.data || []) {
          if (!viewsByStory.has(v.story_id)) viewsByStory.set(v.story_id, /* @__PURE__ */ new Set());
          viewsByStory.get(v.story_id).add(v.player_id);
        }
        const reactsByStory = /* @__PURE__ */ new Map();
        for (const r of reactsRes.data || []) {
          if (!reactsByStory.has(r.story_id)) reactsByStory.set(r.story_id, []);
          reactsByStory.get(r.story_id).push({
            ...r,
            player: reactPlayersMap.get(r.player_id) || null
          });
        }
        const groupsMap = /* @__PURE__ */ new Map();
        for (const s of visibleStories) {
          const rawPlayer = resolveAuthorFromRow(s, playersMap);
          if (!rawPlayer) continue;
          const player = compactPlayerForClient(rawPlayer);
          const groupKey = player.id;
          const viewersSet = viewsByStory.get(s.id) || /* @__PURE__ */ new Set();
          const viewedByMe = Boolean(me?.id && viewersSet.has(me.id));
          const storyText = s.text ?? s.caption ?? null;
          const compactMediaUrl = s.id ? toCompactMediaRef(s.media_url, `/api/media/story/${s.id}`) : s.media_url;
          const enrichedStory = {
            ...s,
            media_url: compactMediaUrl,
            player_id: s.player_id || player.id,
            text: storyText,
            caption: storyText,
            bg_color: s.bg_color || null,
            duration_hours: s.duration_hours || null,
            player,
            viewed_by_me: viewedByMe,
            views_count: viewersSet.size,
            reacts: (reactsByStory.get(s.id) || []).map((r) => ({
              ...r,
              player: r.player ? compactPlayerForClient(r.player) : null
            }))
          };
          if (!groupsMap.has(groupKey)) {
            groupsMap.set(groupKey, { player, stories: [], has_unseen: false });
          }
          const g = groupsMap.get(groupKey);
          g.stories.push(enrichedStory);
          if (!viewedByMe) g.has_unseen = true;
        }
        const storyGroups = Array.from(groupsMap.values()).sort((a, b) => {
          if (me?.id && a.player.id === me.id) return -1;
          if (me?.id && b.player.id === me.id) return 1;
          if (a.has_unseen !== b.has_unseen) return a.has_unseen ? -1 : 1;
          return 0;
        });
        return res.json({ storyGroups });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat story" });
      }
    });
    app.post("/api/stories", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        if (!isValidRealTelegramPlayerRow(me)) {
          return res.status(401).json({
            code: "TELEGRAM_AUTH_REQUIRED",
            error: "Buka aplikasi langsung lewat Bot Telegram untuk membuat story."
          });
        }
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const mediaType = req.body?.media_type === "video" ? "video" : req.body?.media_type === "text" ? "text" : "image";
        const mediaUrl = mediaType === "text" ? null : sanitizeUrl(req.body?.media_url);
        const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
        if (mediaType === "text" && !rawText) {
          return res.status(400).json({ error: "Teks story wajib diisi" });
        }
        if (mediaType !== "text" && !mediaUrl) {
          return res.status(400).json({ error: "Media story wajib dipilih" });
        }
        const allowedDurations = /* @__PURE__ */ new Set([1, 6, 12, 24]);
        const requestedDuration = Number(req.body?.duration_hours);
        const durationHours = allowedDurations.has(requestedDuration) ? requestedDuration : 24;
        const bgColor = typeof req.body?.bg_color === "string" && req.body.bg_color.trim() ? req.body.bg_color.trim().slice(0, 120) : null;
        const songTitle = typeof req.body?.song_title === "string" ? req.body.song_title.trim() || null : null;
        const songArtist = typeof req.body?.song_artist === "string" ? req.body.song_artist.trim() || null : null;
        const songUrl = sanitizeUrl(req.body?.song_url);
        const createdAt = /* @__PURE__ */ new Date();
        const expiresAt = new Date(createdAt.getTime() + durationHours * 60 * 60 * 1e3).toISOString();
        const storyInsert = {
          player_id: me.id,
          media_url: mediaUrl,
          media_type: mediaType,
          created_at: createdAt.toISOString(),
          expires_at: expiresAt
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
        const { data: story, error } = await sb.from("stories").insert(storyInsert).select("*").single();
        if (error) throw error;
        broadcastToAll("story:updated", { reason: "created", player_id: me.id });
        return res.status(201).json({
          story: {
            ...story,
            text: story.text ?? story.caption ?? (rawText || null),
            caption: story.caption ?? story.text ?? (rawText || null),
            bg_color: story.bg_color ?? bgColor,
            duration_hours: story.duration_hours ?? durationHours,
            player: me
          }
        });
      } catch (err) {
        const msg = String(err?.message || "Gagal membuat story");
        if (msg.toLowerCase().includes("row-level security")) {
          return res.status(500).json({
            error: "Supabase RLS memblokir INSERT ke tabel stories. Tambahkan SUPABASE_SERVICE_ROLE_KEY di Secrets atau izinkan policy INSERT tabel stories di Supabase."
          });
        }
        return res.status(500).json({ error: msg });
      }
    });
    app.delete("/api/stories/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const caps = await detectSchemaCaps(sb);
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("stories").select("*").eq("id", storyId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Story tidak ditemukan" });
        const isStoryOwner = existing.player_id && existing.player_id === me.id || existing.telegram_id && me.telegram_id && Number(existing.telegram_id) === Number(me.telegram_id);
        if (!isStoryOwner && !me.is_owner) {
          return res.status(403).json({ error: "Akses ditolak" });
        }
        if (caps.storiesIsDeleted) {
          const { error } = await sb.from("stories").update({ is_deleted: true }).eq("id", storyId);
          if (error) throw error;
        } else {
          const { error } = await sb.from("stories").delete().eq("id", storyId);
          if (error) throw error;
        }
        broadcastToAll("story:updated", { reason: "deleted", id: storyId });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus story" });
      }
    });
    app.post("/api/stories/:id/view", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existingView } = await sb.from("story_views").select("id").eq("story_id", storyId).eq("player_id", me.id).maybeSingle();
        if (!existingView) {
          const { error: insErr } = await sb.from("story_views").insert({ story_id: storyId, player_id: me.id });
          if (insErr && !String(insErr.code || "")?.includes("23505")) {
            console.warn("[story_views insert]", insErr.message);
          }
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mencatat view story" });
      }
    });
    app.get("/api/stories/:id/views", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        if (!isUuid(storyId)) return res.status(400).json({ error: "ID tidak valid" });
        const [{ data: viewRows }, { data: reactRows }] = await Promise.all([
          sb.from("story_views").select("*").eq("story_id", storyId),
          sb.from("story_reacts").select("*").eq("story_id", storyId).order("created_at", { ascending: false })
        ]);
        const allIds = [
          ...(viewRows || []).map((v) => v.player_id),
          ...(reactRows || []).map((r) => r.player_id)
        ];
        const pMap = await getPlayersMap(sb, allIds);
        return res.json({
          viewers: (viewRows || []).map((v) => ({ ...v, player: pMap.get(v.player_id) || null })),
          reacts: (reactRows || []).map((r) => ({ ...r, player: pMap.get(r.player_id) || null }))
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat penonton story" });
      }
    });
    app.post("/api/stories/:id/react", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        const emoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim().slice(0, 12) : "";
        if (!isUuid(storyId) || !emoji) return res.status(400).json({ error: "Emoji tidak valid" });
        const { data: story } = await sb.from("stories").select("id, player_id").eq("id", storyId).eq("is_deleted", false).maybeSingle();
        if (!story) return res.status(404).json({ error: "Story tidak ditemukan" });
        const { data: react, error } = await sb.from("story_reacts").insert({ story_id: storyId, player_id: me.id, emoji }).select("*").single();
        if (error) throw error;
        if (story.player_id !== me.id) {
          const { data: notif } = await sb.from("notifications").insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: "story_react",
            title: `@${me.username} bereaksi ${emoji} ke story kamu`,
            is_read: false
          }).select("*").single();
          if (notif) {
            broadcastToPlayer(story.player_id, "notification:new", { ...notif, from_player: me });
          }
        }
        return res.status(201).json({ react: { ...react, player: me } });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal react story" });
      }
    });
    app.post("/api/stories/:id/reply", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const storyId = req.params.id;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        if (!isUuid(storyId) || !text) return res.status(400).json({ error: "Balasan tidak boleh kosong" });
        const { data: story } = await sb.from("stories").select("*").eq("id", storyId).eq("is_deleted", false).maybeSingle();
        if (!story) return res.status(404).json({ error: "Story tidak ditemukan" });
        const blocks = await getBlockedSet(sb, me.id);
        if (blocks.anyBlocked.has(story.player_id)) {
          return res.status(403).json({ error: "Pengguna diblokir" });
        }
        const { data: message, error } = await sb.from("messages").insert({
          sender_id: me.id,
          receiver_id: story.player_id,
          group_id: null,
          text: `[Balas Story] ${text}`,
          media_url: story.media_url,
          media_type: story.media_type,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false
        }).select("*").single();
        if (error) throw error;
        const hydratedMsg = { ...message, sender: me, delivered: isPlayerOnline(story.player_id) };
        broadcastToPlayer(story.player_id, "message:new", hydratedMsg);
        broadcastToPlayer(me.id, "message:new", hydratedMsg);
        if (story.player_id !== me.id) {
          const { data: notif } = await sb.from("notifications").insert({
            to_player_id: story.player_id,
            from_player_id: me.id,
            type: "story_reply",
            title: `@${me.username} membalas story kamu: "${text.slice(0, 40)}"`,
            is_read: false
          }).select("*").single();
          if (notif) {
            broadcastToPlayer(story.player_id, "notification:new", { ...notif, from_player: me });
          }
        }
        return res.status(201).json({ message: hydratedMsg, peer_id: story.player_id });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membalas story" });
      }
    });
    app.get("/api/chat/conversations", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const blocks = await getBlockedSet(sb, me.id);
        const [{ data: dmRows }, { data: myGroupRows }, { data: pinAndHiddenRows }] = await Promise.all([
          sb.from("messages").select("*").is("group_id", null).or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`).order("created_at", { ascending: false }).limit(300),
          sb.from("group_members").select("group_id").eq("player_id", me.id),
          sb.from("notifications").select("type, message, created_at").in("type", ["chat_pin", "chat_hidden"]).eq("from_player_id", me.id)
        ]);
        const chatPinMap = /* @__PURE__ */ new Map();
        const chatHiddenMap = /* @__PURE__ */ new Map();
        for (const pr of pinAndHiddenRows || []) {
          if (typeof pr.message === "string" && pr.message) {
            if (pr.type === "chat_pin") {
              chatPinMap.set(pr.message, pr.created_at || (/* @__PURE__ */ new Date()).toISOString());
            } else if (pr.type === "chat_hidden") {
              chatHiddenMap.set(pr.message, pr.created_at || (/* @__PURE__ */ new Date()).toISOString());
            }
          }
        }
        const dmByPeer = /* @__PURE__ */ new Map();
        for (const m of dmRows || []) {
          const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
          if (deletedFor.includes(me.id)) continue;
          const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
          if (!peerId) continue;
          if (!dmByPeer.has(peerId)) {
            dmByPeer.set(peerId, { lastMessage: m, unreadCount: 0 });
          }
          if (m.receiver_id === me.id && !m.is_read && !blocks.anyBlocked.has(peerId)) {
            dmByPeer.get(peerId).unreadCount += 1;
          }
        }
        const groupIds = Array.from(new Set((myGroupRows || []).map((g) => g.group_id)));
        let groupsData = [];
        let allMembersRows = [];
        let groupMsgs = [];
        if (groupIds.length > 0) {
          const [gRes, gmRes, msgRes] = await Promise.all([
            sb.from("chat_groups").select("*").in("id", groupIds),
            sb.from("group_members").select("*").in("group_id", groupIds),
            sb.from("messages").select("*").in("group_id", groupIds).order("created_at", { ascending: false }).limit(300)
          ]);
          groupsData = gRes.data || [];
          allMembersRows = gmRes.data || [];
          groupMsgs = msgRes.data || [];
        }
        const peerIds = Array.from(dmByPeer.keys());
        const memberPlayerIds = allMembersRows.map((m) => m.player_id);
        const playersMap = await getPlayersMap(sb, [...peerIds, ...memberPlayerIds]);
        const conversations = [];
        for (const [peerId, info] of dmByPeer.entries()) {
          const peer = playersMap.get(peerId);
          if (!peer) continue;
          const hasBlockedMe = blocks.blockedMe.has(peerId);
          const isBlockedByMe = blocks.blockedByMe.has(peerId);
          const displayPeer = hasBlockedMe ? {
            ...peer,
            name: "Pengguna tidak ditemukan",
            full_name: "Pengguna tidak ditemukan",
            avatar_url: null,
            telegram_avatar_url: null,
            bio: "",
            border_id: null,
            is_owner: false,
            role: "user",
            has_blocked_me: true,
            is_blocked_by_me: isBlockedByMe
          } : {
            ...peer,
            has_blocked_me: false,
            is_blocked_by_me: isBlockedByMe
          };
          const pinnedAt = chatPinMap.get(`dm:${peerId}`) || null;
          conversations.push({
            type: "dm",
            id: peerId,
            peer: displayPeer,
            last_message: {
              ...info.lastMessage,
              text: info.lastMessage.is_deleted_for_all ? "Pesan ini dihapus" : info.lastMessage.text,
              delivered: isPlayerOnline(peerId) || info.lastMessage.is_read
            },
            unread_count: info.unreadCount,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt
          });
        }
        for (const g of groupsData) {
          const members = allMembersRows.filter((m) => m.group_id === g.id).map((m) => playersMap.get(m.player_id)).filter(Boolean);
          const lastRaw = groupMsgs.find((m) => {
            if (m.group_id !== g.id) return false;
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
          conversations.push({
            type: "group",
            id: g.id,
            group: { ...g, members },
            last_message: lastRaw ? {
              ...lastRaw,
              text: lastRaw.is_deleted_for_all ? "Pesan ini dihapus" : lastRaw.text
            } : null,
            unread_count: 0,
            is_pinned: Boolean(pinnedAt),
            pinned_at: pinnedAt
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
          const ta = a.last_message?.created_at || a.group?.created_at || "";
          const tb = b.last_message?.created_at || b.group?.created_at || "";
          return tb.localeCompare(ta);
        });
        return res.json({ conversations });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat obrolan" });
      }
    });
    app.post("/api/chat/pin", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.body?.target_type === "group" ? "group" : req.body?.target_type === "dm" ? "dm" : null;
        const targetId = typeof req.body?.target_id === "string" ? req.body.target_id.trim() : "";
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        const key = `${targetType}:${targetId}`;
        const { data: existingPins } = await sb.from("notifications").select("id").eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
        if (existingPins && existingPins.length > 0) {
          await sb.from("notifications").delete().eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
          return res.json({ ok: true, is_pinned: false, pinned_at: null });
        }
        const { data: inserted, error: insErr } = await sb.from("notifications").insert({
          user_id: null,
          to_player_id: null,
          from_player_id: me.id,
          type: "chat_pin",
          title: targetType,
          message: key,
          post_id: null,
          is_read: true
        }).select("created_at").single();
        if (insErr) throw insErr;
        return res.json({
          ok: true,
          is_pinned: true,
          pinned_at: inserted?.created_at || (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menyematkan obrolan" });
      }
    });
    app.delete("/api/chat/conversations/:targetType/:targetId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const targetType = req.params.targetType === "dm" ? "dm" : req.params.targetType === "group" ? "group" : null;
        const targetId = typeof req.params.targetId === "string" ? req.params.targetId.trim() : "";
        if (!targetType || !isUuid(targetId)) {
          return res.status(400).json({ error: "Target obrolan tidak valid" });
        }
        const key = `${targetType}:${targetId}`;
        await sb.from("notifications").delete().eq("type", "chat_pin").eq("from_player_id", me.id).eq("message", key);
        if (targetType === "dm") {
          const { data: msgRows } = await sb.from("messages").select("id, deleted_for_user_ids").is("group_id", null).or(
            `and(sender_id.eq.${me.id},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${me.id})`
          );
          const toUpdate = (msgRows || []).filter((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return !arr.includes(me.id);
          });
          await Promise.all(
            toUpdate.map((m) => {
              const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
              return sb.from("messages").update({ deleted_for_user_ids: [...arr, me.id] }).eq("id", m.id);
            })
          );
        } else {
          const { data: msgRows } = await sb.from("messages").select("id, deleted_for_user_ids").eq("group_id", targetId);
          const toUpdate = (msgRows || []).filter((m) => {
            const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
            return !arr.includes(me.id);
          });
          await Promise.all(
            toUpdate.map((m) => {
              const arr = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
              return sb.from("messages").update({ deleted_for_user_ids: [...arr, me.id] }).eq("id", m.id);
            })
          );
          await sb.from("notifications").delete().eq("type", "chat_hidden").eq("from_player_id", me.id).eq("message", key);
          await sb.from("notifications").insert({
            user_id: null,
            to_player_id: null,
            from_player_id: me.id,
            type: "chat_hidden",
            title: "group",
            message: key,
            post_id: null,
            is_read: true
          });
        }
        return res.json({ ok: true });
      } catch (err) {
        if (err?.status === 401) return res.status(401).json({ error: err.message });
        return res.status(500).json({ error: err?.message || "Gagal menghapus obrolan" });
      }
    });
    async function hydrateMessages(sb, rows, myId) {
      const visible = rows.filter((m) => {
        const deletedFor = Array.isArray(m.deleted_for_user_ids) ? m.deleted_for_user_ids : [];
        return !deletedFor.includes(myId);
      });
      const msgMap = /* @__PURE__ */ new Map();
      for (const m of visible) msgMap.set(m.id, m);
      const replyIds = visible.map((m) => m.reply_to_id).filter((id) => Boolean(id) && !msgMap.has(id));
      if (replyIds.length > 0) {
        const { data: extraReplies } = await sb.from("messages").select("*").in("id", replyIds);
        for (const r of extraReplies || []) msgMap.set(r.id, r);
      }
      const senderIds = Array.from(msgMap.values()).map((m) => m.sender_id);
      const playersMap = await getPlayersMap(sb, senderIds);
      const formatMsg = (m) => {
        const isDelAll = Boolean(m.is_deleted_for_all);
        return {
          ...m,
          text: isDelAll ? "Pesan ini dihapus" : m.text,
          media_url: isDelAll ? null : m.media_url,
          media_type: isDelAll ? null : m.media_type,
          sender: playersMap.get(m.sender_id) || null,
          delivered: m.is_read || (m.receiver_id ? isPlayerOnline(m.receiver_id) : true)
        };
      };
      return visible.map((m) => {
        const formatted = formatMsg(m);
        const replyRaw = m.reply_to_id ? msgMap.get(m.reply_to_id) : null;
        return {
          ...formatted,
          reply_to: replyRaw ? formatMsg(replyRaw) : null
        };
      });
    }
    app.get("/api/chat/dm/:peerId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const peerId = req.params.peerId;
        if (!isUuid(peerId)) return res.status(400).json({ error: "ID tidak valid" });
        const blocks = await getBlockedSet(sb, me.id);
        const { data: peer } = await sb.from("players").select("*").eq("id", peerId).maybeSingle();
        if (!peer) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
        const normalizedPeer = normalizePlayer(peer);
        if (blocks.anyBlocked.has(peerId)) {
          const hasBlockedMe = blocks.blockedMe.has(peerId);
          return res.json({
            peer: hasBlockedMe ? {
              ...normalizedPeer,
              name: "Pengguna tidak ditemukan",
              full_name: "Pengguna tidak ditemukan",
              avatar_url: null,
              telegram_avatar_url: null,
              bio: "",
              border_id: null,
              is_owner: false,
              role: "user",
              is_blocked_by_me: blocks.blockedByMe.has(peerId),
              has_blocked_me: true
            } : {
              ...normalizedPeer,
              is_blocked_by_me: blocks.blockedByMe.has(peerId),
              has_blocked_me: false
            },
            messages: [],
            blocked: true
          });
        }
        const readAt = (/* @__PURE__ */ new Date()).toISOString();
        const { data: updatedRead } = await sb.from("messages").update({ is_read: true, read_at: readAt }).eq("sender_id", peerId).eq("receiver_id", me.id).is("group_id", null).eq("is_read", false).select("id");
        if (updatedRead && updatedRead.length > 0) {
          broadcastToPlayer(peerId, "chat:read", {
            reader_id: me.id,
            peer_id: me.id,
            read_at: readAt,
            message_ids: updatedRead.map((u) => u.id)
          });
        }
        const { data: rawMsgs, error } = await sb.from("messages").select("*").is("group_id", null).or(`and(sender_id.eq.${me.id},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${me.id})`).order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        const messages = await hydrateMessages(sb, rawMsgs || [], me.id);
        return res.json({ peer: normalizedPeer, messages, blocked: false });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat chat" });
      }
    });
    app.get("/api/chat/groups/:groupId", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const groupId = req.params.groupId;
        if (!isUuid(groupId)) return res.status(400).json({ error: "ID grup tidak valid" });
        const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
        if (!membership) return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
        const [{ data: group }, { data: memberRows }, { data: rawMsgs }] = await Promise.all([
          sb.from("chat_groups").select("*").eq("id", groupId).maybeSingle(),
          sb.from("group_members").select("player_id").eq("group_id", groupId),
          sb.from("messages").select("*").eq("group_id", groupId).order("created_at", { ascending: true }).limit(200)
        ]);
        if (!group) return res.status(404).json({ error: "Grup tidak ditemukan" });
        const playersMap = await getPlayersMap(
          sb,
          (memberRows || []).map((m) => m.player_id)
        );
        const members = Array.from(playersMap.values());
        const messages = await hydrateMessages(sb, rawMsgs || [], me.id);
        return res.json({ group: { ...group, members }, messages });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat grup" });
      }
    });
    app.post("/api/chat/groups", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
        const avatarUrl = sanitizeUrl(req.body?.avatar_url);
        const memberIds = Array.isArray(req.body?.member_ids) ? req.body.member_ids.filter((id) => isUuid(id)) : [];
        if (!name) return res.status(400).json({ error: "Nama grup wajib diisi" });
        const { data: group, error } = await sb.from("chat_groups").insert({
          name: name.slice(0, 60),
          avatar_url: avatarUrl,
          created_by: me.id
        }).select("*").single();
        if (error) throw error;
        const uniqueMembers = Array.from(/* @__PURE__ */ new Set([me.id, ...memberIds]));
        await sb.from("group_members").upsert(
          uniqueMembers.map((pid) => ({ group_id: group.id, player_id: pid })),
          { onConflict: "group_id,player_id" }
        );
        const playersMap = await getPlayersMap(sb, uniqueMembers);
        return res.status(201).json({ group: { ...group, members: Array.from(playersMap.values()) } });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal membuat grup" });
      }
    });
    app.post("/api/chat/groups/:groupId/members", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const groupId = req.params.groupId;
        const targetPlayerId = req.body?.player_id;
        if (!isUuid(groupId) || !isUuid(targetPlayerId)) {
          return res.status(400).json({ error: "Parameter tidak valid" });
        }
        const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
        if (!membership) return res.status(403).json({ error: "Akses ditolak" });
        const { error } = await sb.from("group_members").upsert({ group_id: groupId, player_id: targetPlayerId }, { onConflict: "group_id,player_id" });
        if (error) throw error;
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menambah anggota" });
      }
    });
    app.delete("/api/chat/groups/:groupId/leave", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const groupId = req.params.groupId;
        if (!isUuid(groupId)) return res.status(400).json({ error: "ID grup tidak valid" });
        await sb.from("group_members").delete().eq("group_id", groupId).eq("player_id", me.id);
        const { data: remaining } = await sb.from("group_members").select("id").eq("group_id", groupId).limit(1);
        if (!remaining || remaining.length === 0) {
          await sb.from("messages").delete().eq("group_id", groupId);
          await sb.from("chat_groups").delete().eq("id", groupId);
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal keluar grup" });
      }
    });
    app.post("/api/chat/messages", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const receiverId = isUuid(req.body?.receiver_id) ? req.body.receiver_id : null;
        const groupId = isUuid(req.body?.group_id) ? req.body.group_id : null;
        const replyToId = isUuid(req.body?.reply_to_id) ? req.body.reply_to_id : null;
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : null;
        const mediaUrl = sanitizeUrl(req.body?.media_url);
        const mediaType = typeof req.body?.media_type === "string" ? req.body.media_type : mediaUrl ? /^data:audio\/|\.(mp3|m4a|wav|ogg|webm|aac|flac)(\?|$)/i.test(mediaUrl) ? "audio" : /\.(mp4|mov|m4v)(\?|$)/i.test(mediaUrl) ? "video" : "image" : "text";
        if (!receiverId && !groupId) {
          return res.status(400).json({ error: "Tujuan pesan wajib diisi" });
        }
        if (!text && !mediaUrl) {
          return res.status(400).json({ error: "Pesan tidak boleh kosong" });
        }
        if (receiverId) {
          const blocks = await getBlockedSet(sb, me.id);
          if (blocks.anyBlocked.has(receiverId)) {
            return res.status(403).json({ error: "Tidak dapat mengirim pesan ke pengguna yang diblokir" });
          }
        } else if (groupId) {
          const { data: membership } = await sb.from("group_members").select("id").eq("group_id", groupId).eq("player_id", me.id).maybeSingle();
          if (!membership) {
            return res.status(403).json({ error: "Kamu bukan anggota grup ini" });
          }
        }
        const { data: inserted, error } = await sb.from("messages").insert({
          sender_id: me.id,
          receiver_id: groupId ? null : receiverId,
          group_id: groupId,
          reply_to_id: replyToId,
          text: text || null,
          media_url: mediaUrl,
          media_type: mediaType,
          is_deleted_for_all: false,
          deleted_for_user_ids: [],
          is_read: false
        }).select("*").single();
        if (error) throw error;
        const [hydrated] = await hydrateMessages(sb, [inserted], me.id);
        if (receiverId) {
          broadcastToPlayer(receiverId, "message:new", hydrated);
          broadcastToPlayer(me.id, "message:new", hydrated);
        } else if (groupId) {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", groupId);
          for (const m of memberRows || []) {
            broadcastToPlayer(m.player_id, "message:new", hydrated);
          }
        }
        return res.status(201).json({ message: hydrated });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal mengirim pesan" });
      }
    });
    app.post("/api/chat/messages/:id/react", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const msgId = req.params.id;
        const emoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim().slice(0, 12) : null;
        if (!isUuid(msgId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: updated, error } = await sb.from("messages").update({ react_emoji: emoji, react_by: emoji ? me.id : null }).eq("id", msgId).select("*").single();
        if (error) throw error;
        const [hydrated] = await hydrateMessages(sb, [updated], me.id);
        if (updated.receiver_id) {
          broadcastToPlayer(updated.receiver_id, "message:updated", hydrated);
          broadcastToPlayer(updated.sender_id, "message:updated", hydrated);
        } else if (updated.group_id) {
          const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", updated.group_id);
          for (const m of memberRows || []) {
            broadcastToPlayer(m.player_id, "message:updated", hydrated);
          }
        }
        return res.json({ message: hydrated });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal react pesan" });
      }
    });
    app.post("/api/chat/dm/:peerId/read", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const peerId = req.params.peerId;
        if (!isUuid(peerId)) return res.status(400).json({ error: "ID tidak valid" });
        const readAt = (/* @__PURE__ */ new Date()).toISOString();
        const { data: updated } = await sb.from("messages").update({ is_read: true, read_at: readAt }).eq("sender_id", peerId).eq("receiver_id", me.id).is("group_id", null).eq("is_read", false).select("id");
        if (updated && updated.length > 0) {
          broadcastToPlayer(peerId, "chat:read", {
            reader_id: me.id,
            peer_id: me.id,
            read_at: readAt,
            message_ids: updated.map((u) => u.id)
          });
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal update status baca" });
      }
    });
    app.delete("/api/chat/messages/:id", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const msgId = req.params.id;
        const scope = req.query.scope === "all" ? "all" : "me";
        if (!isUuid(msgId)) return res.status(400).json({ error: "ID tidak valid" });
        const { data: existing } = await sb.from("messages").select("*").eq("id", msgId).maybeSingle();
        if (!existing) return res.status(404).json({ error: "Pesan tidak ditemukan" });
        if (scope === "all") {
          if (existing.sender_id !== me.id) {
            return res.status(403).json({ error: "Hanya pengirim yang bisa menghapus untuk semua" });
          }
          const { data: updated, error } = await sb.from("messages").update({ is_deleted_for_all: true }).eq("id", msgId).select("*").single();
          if (error) throw error;
          const [hydrated] = await hydrateMessages(sb, [updated], me.id);
          if (updated.receiver_id) {
            broadcastToPlayer(updated.receiver_id, "message:updated", hydrated);
            broadcastToPlayer(updated.sender_id, "message:updated", hydrated);
          } else if (updated.group_id) {
            const { data: memberRows } = await sb.from("group_members").select("player_id").eq("group_id", updated.group_id);
            for (const m of memberRows || []) {
              broadcastToPlayer(m.player_id, "message:updated", hydrated);
            }
          }
          return res.json({ ok: true, message: hydrated });
        } else {
          const currentDeleted = Array.isArray(existing.deleted_for_user_ids) ? existing.deleted_for_user_ids : [];
          if (!currentDeleted.includes(me.id)) {
            currentDeleted.push(me.id);
          }
          const { error } = await sb.from("messages").update({ deleted_for_user_ids: currentDeleted }).eq("id", msgId);
          if (error) throw error;
          return res.json({ ok: true, deletedForMeId: msgId });
        }
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menghapus pesan" });
      }
    });
    const INTERNAL_NOTIF_TYPES = /* @__PURE__ */ new Set([
      "post_view",
      "post_pin",
      "chat_pin",
      "border_drop_meta",
      "gift_drop_meta",
      "gift_bag"
    ]);
    app.get("/api/notifications", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        let { data: rows, error } = await sb.from("notifications").select("*").or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`).or("type.is.null,type.not.in.(post_view,post_pin,chat_pin,border_drop_meta,gift_drop_meta,gift_bag)").order("created_at", { ascending: false }).limit(40);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          const retry = await sb.from("notifications").select("*").eq("to_player_id", me.id).or("type.is.null,type.not.in.(post_view,post_pin,chat_pin,border_drop_meta,gift_drop_meta,gift_bag)").order("created_at", { ascending: false }).limit(40);
          rows = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        const visibleRows = (rows || []).filter((n) => !INTERNAL_NOTIF_TYPES.has(String(n.type || "")));
        const fromIds = visibleRows.map((n) => n.from_player_id).filter(Boolean);
        const pMap = await getPlayersMap(sb, fromIds);
        const notifications = visibleRows.map((n) => {
          const fromP = n.from_player_id ? pMap.get(n.from_player_id) || null : null;
          const { cleanMessage, note } = parseGiftNotificationMessage(n.message);
          const formattedMessage = note ? `${cleanMessage} \u2014 Catatan: "${note}"` : cleanMessage || n.message;
          return {
            ...n,
            message: formattedMessage,
            from_player: fromP ? compactPlayerForClient(fromP) : null
          };
        });
        const unreadCount = notifications.filter((n) => !n.is_read).length;
        return res.json({ notifications, unreadCount });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat notifikasi" });
      }
    });
    app.post("/api/notifications/read-all", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const { error } = await sb.from("notifications").update({ is_read: true }).or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`).or("type.is.null,type.not.in.(post_view,post_pin,chat_pin,border_drop_meta,gift_drop_meta,gift_bag)").eq("is_read", false);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          await sb.from("notifications").update({ is_read: true }).eq("to_player_id", me.id).or("type.is.null,type.not.in.(post_view,post_pin,chat_pin,border_drop_meta,gift_drop_meta,gift_bag)").eq("is_read", false);
        }
        return res.json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menandai notifikasi" });
      }
    });
    app.post("/api/notifications/:id/read", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const notifId = req.params.id;
        if (!isUuid(notifId)) return res.status(400).json({ error: "ID tidak valid" });
        const { error } = await sb.from("notifications").update({ is_read: true }).eq("id", notifId).or(`user_id.eq.${me.id},to_player_id.eq.${me.id}`);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          await sb.from("notifications").update({ is_read: true }).eq("id", notifId).eq("to_player_id", me.id);
        }
        return res.json({ ok: true, id: notifId, is_read: true });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal menandai notifikasi" });
      }
    });
    const SERVER_GIFT_CATALOG = [
      {
        id: "love",
        name: "Love",
        price_coins: 200,
        category: "Romantis",
        accent_color: "#FF2D55",
        secondary_color: "#FF7EB6",
        glow_color: "rgba(255, 45, 85, 0.42)",
        description: "Hati cinta berdetak dengan kilau romantis"
      },
      {
        id: "bunga",
        name: "Buket Tulip Pink",
        price_coins: 250,
        category: "Romantis",
        accent_color: "#F472B6",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(244, 114, 182, 0.44)",
        description: "Buket bunga tulip pink lucu dengan pita pastel"
      },
      {
        id: "pita_pink",
        name: "Pita Pink",
        price_coins: 250,
        category: "Lucu",
        accent_color: "#EC4899",
        secondary_color: "#F9A8D4",
        glow_color: "rgba(236, 72, 153, 0.4)",
        description: "Pita satin pink manis berkilau mutiara"
      },
      {
        id: "lolipop",
        name: "Lolipop",
        price_coins: 300,
        category: "Lucu",
        accent_color: "#F472B6",
        secondary_color: "#38BDF8",
        glow_color: "rgba(244, 114, 182, 0.4)",
        description: "Permen lolipop pelangi berputar manis"
      },
      {
        id: "coklat",
        name: "Coklat",
        price_coins: 350,
        category: "Manis",
        accent_color: "#D97706",
        secondary_color: "#92400E",
        glow_color: "rgba(217, 119, 6, 0.42)",
        description: "Box coklat kotak kecil spesial penuh cinta"
      },
      {
        id: "bola",
        name: "Bola",
        price_coins: 400,
        category: "Sport",
        accent_color: "#22C55E",
        secondary_color: "#E2E8F0",
        glow_color: "rgba(34, 197, 94, 0.38)",
        description: "Bola bintang berputar energik"
      },
      {
        id: "tongkat_sihir",
        name: "Tongkat Sihir",
        price_coins: 450,
        category: "Lucu",
        accent_color: "#A855F7",
        secondary_color: "#FDE047",
        glow_color: "rgba(168, 85, 247, 0.46)",
        description: "Tongkat sihir ajaib berkilau bintang gemas"
      },
      {
        id: "beruang_coklat",
        name: "Beruang Coklat",
        price_coins: 500,
        category: "Lucu",
        accent_color: "#C27838",
        secondary_color: "#FDE68A",
        glow_color: "rgba(194, 120, 56, 0.42)",
        description: "Boneka beruang coklat lucu melambaikan hati"
      },
      {
        id: "beruang_pink",
        name: "Beruang Pink",
        price_coins: 550,
        category: "Lucu",
        accent_color: "#FB7185",
        secondary_color: "#FBCFE8",
        glow_color: "rgba(251, 113, 133, 0.44)",
        description: "Boneka beruang pink gemas penuh cinta"
      },
      {
        id: "kue_ultah",
        name: "Kue Ulang Tahun",
        price_coins: 650,
        category: "Spesial",
        accent_color: "#F59E0B",
        secondary_color: "#F472B6",
        glow_color: "rgba(245, 158, 11, 0.44)",
        description: "Kue ulang tahun bertingkat dengan lilin menyala"
      },
      {
        id: "gelang_cewe",
        name: "Gelang Couple Cewe",
        price_coins: 700,
        category: "Couple",
        accent_color: "#F472B6",
        secondary_color: "#FDE68A",
        glow_color: "rgba(244, 114, 182, 0.44)",
        description: "Gelang mutiara rose-gold dengan liontin hati"
      },
      {
        id: "gelang_cowo",
        name: "Gelang Couple Cowo",
        price_coins: 700,
        category: "Couple",
        accent_color: "#38BDF8",
        secondary_color: "#6366F1",
        glow_color: "rgba(56, 189, 248, 0.44)",
        description: "Gelang rantai obsidian-biru dengan liontin mahkota"
      },
      {
        id: "medali",
        name: "Medali",
        price_coins: 800,
        category: "Sultan",
        accent_color: "#FACC15",
        secondary_color: "#EF4444",
        glow_color: "rgba(250, 204, 21, 0.45)",
        description: "Medali juara emas 3D berkilau kehormatan"
      },
      {
        id: "cincin",
        name: "Cincin",
        price_coins: 900,
        category: "Sultan",
        accent_color: "#67E8F9",
        secondary_color: "#A78BFA",
        glow_color: "rgba(103, 232, 249, 0.46)",
        description: "Cincin berlian mewah memancarkan cahaya"
      },
      {
        id: "kotak_cincin",
        name: "Kotak Cincin",
        price_coins: 950,
        category: "Sultan",
        tag: "Luxury",
        accent_color: "#F43F5E",
        secondary_color: "#67E8F9",
        glow_color: "rgba(244, 63, 94, 0.48)",
        description: "Kotak beludru terbuka berisi cincin berlian berkilau"
      },
      {
        id: "mahkota",
        name: "Mahkota",
        price_coins: 950,
        category: "Sultan",
        accent_color: "#FFD60A",
        secondary_color: "#F97316",
        glow_color: "rgba(255, 214, 10, 0.48)",
        description: "Mahkota emas kerajaan bertatahkan permata"
      },
      {
        id: "rocket",
        name: "Rocket",
        price_coins: 1e3,
        category: "Sultan",
        accent_color: "#EF4444",
        secondary_color: "#38BDF8",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Roket luar angkasa meluncur dengan api menyala"
      },
      {
        id: "kemerdekaan",
        name: "Semarak Merdeka",
        price_coins: 450,
        category: "Perayaan",
        tag: "17 Agustus",
        accent_color: "#EF4444",
        secondary_color: "#F8FAFC",
        glow_color: "rgba(239, 68, 68, 0.44)",
        description: "Bendera Merah Putih & keseruan lomba 17an meriah"
      },
      {
        id: "lebaran",
        name: "Ketupat Lebaran",
        price_coins: 500,
        category: "Perayaan",
        tag: "Idul Fitri",
        accent_color: "#22C55E",
        secondary_color: "#FACC15",
        glow_color: "rgba(34, 197, 94, 0.42)",
        description: "Ketupat janur hijau dan bulan sabit spesial Lebaran"
      },
      {
        id: "natal",
        name: "Pohon Natal",
        price_coins: 550,
        category: "Perayaan",
        tag: "Hari Natal",
        accent_color: "#16A34A",
        secondary_color: "#EF4444",
        glow_color: "rgba(22, 163, 74, 0.44)",
        description: "Pohon Natal bercahaya bintang dan kado meriah"
      },
      {
        id: "valentine",
        name: "Kado Valentine",
        price_coins: 600,
        category: "Perayaan",
        tag: "Kasih Sayang",
        accent_color: "#FB7185",
        secondary_color: "#F43F5E",
        glow_color: "rgba(251, 113, 133, 0.46)",
        description: "Buket bunga cantik & box coklat manis spesial Valentine"
      },
      {
        id: "tahun_baru",
        name: "Tahun Baru",
        price_coins: 750,
        category: "Perayaan",
        tag: "New Year",
        accent_color: "#F59E0B",
        secondary_color: "#38BDF8",
        glow_color: "rgba(245, 158, 11, 0.46)",
        description: "Ledakan kembang api emas & bintang meriah Tahun Baru"
      },
      {
        id: "girlfriend_day",
        name: "Girlfriend Day",
        price_coins: 850,
        category: "Perayaan",
        tag: "Girlfriend",
        accent_color: "#F472B6",
        secondary_color: "#FDA4AF",
        glow_color: "rgba(244, 114, 182, 0.46)",
        description: "Hadiah tiara cinta & pita pink manis Girlfriend Day"
      },
      {
        id: "boyfriend_day",
        name: "Boyfriend Day",
        price_coins: 850,
        category: "Perayaan",
        tag: "Boyfriend",
        accent_color: "#38BDF8",
        secondary_color: "#818CF8",
        glow_color: "rgba(56, 189, 248, 0.46)",
        description: "Kado jam elegan & mahkota biru spesial Boyfriend Day"
      },
      {
        id: "spiderman",
        name: "Spider-Man",
        price_coins: 800,
        category: "Superhero",
        tag: "Spider-Verse",
        accent_color: "#EF4444",
        secondary_color: "#3B82F6",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Topeng Spider-Man keren dengan jaring laba-laba bercahaya"
      },
      {
        id: "ironman",
        name: "Iron Man",
        price_coins: 900,
        category: "Superhero",
        tag: "Armor Tech",
        accent_color: "#FACC15",
        secondary_color: "#DC2626",
        glow_color: "rgba(239, 68, 68, 0.48)",
        description: "Helm Iron Man & reaktor energi biru menyala keren"
      },
      {
        id: "batman",
        name: "Batman",
        price_coins: 900,
        category: "Superhero",
        tag: "Dark Knight",
        accent_color: "#FACC15",
        secondary_color: "#94A3B8",
        glow_color: "rgba(250, 204, 21, 0.44)",
        description: "Lambang kelelawar Batman bersinar di langit malam"
      }
    ];
    const SERVER_GIFT_BY_ID = new Map(
      SERVER_GIFT_CATALOG.map((g) => [g.id, g])
    );
    const GIFT_NOTE_MARKER = "\n[NOTE]:";
    function encodeGiftNotificationMessage(baseMessage, rawNote) {
      const cleanNote = String(rawNote || "").replace(/[\r\n]+/g, " ").trim().slice(0, 120);
      if (!cleanNote) return baseMessage;
      return `${baseMessage}${GIFT_NOTE_MARKER}${cleanNote}`;
    }
    function parseGiftNotificationMessage(rawMessage) {
      const str = String(rawMessage || "");
      const idx = str.indexOf(GIFT_NOTE_MARKER);
      if (idx === -1) {
        return { cleanMessage: str, note: null };
      }
      const cleanMessage = str.slice(0, idx).trim();
      const note = str.slice(idx + GIFT_NOTE_MARKER.length).trim() || null;
      return { cleanMessage, note };
    }
    function resolveGiftIdFromRow(row) {
      const rawTitle = String(row?.title || "").trim();
      if (SERVER_GIFT_BY_ID.has(rawTitle)) return rawTitle;
      const rawMsg = String(row?.message || "").trim().toLowerCase();
      if (rawTitle.toLowerCase() === "bunga mawar" || rawMsg.includes("gift bunga mawar")) {
        return "bunga";
      }
      for (const g of SERVER_GIFT_CATALOG) {
        if (rawTitle.toLowerCase() === g.name.toLowerCase()) return g.id;
        if (rawMsg.includes(`gift ${g.name.toLowerCase()}`)) return g.id;
      }
      return null;
    }
    async function fetchPlayerGiftBagRows(sb, playerId) {
      let { data: rows, error } = await sb.from("notifications").select("id, title, message, created_at").eq("type", "gift_bag").or(`user_id.eq.${playerId},to_player_id.eq.${playerId}`).order("created_at", { ascending: true }).limit(500);
      if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
        const retry = await sb.from("notifications").select("id, title, message, created_at").eq("type", "gift_bag").eq("to_player_id", playerId).order("created_at", { ascending: true }).limit(500);
        rows = retry.data;
      }
      return rows || [];
    }
    async function fetchPlayerGiftBagCounts(sb, playerId) {
      const rows = await fetchPlayerGiftBagRows(sb, playerId);
      const counts = {};
      for (const r of rows) {
        const gid = resolveGiftIdFromRow(r);
        if (gid) {
          counts[gid] = (counts[gid] || 0) + 1;
        }
      }
      return counts;
    }
    async function insertGiftBagRow(sb, playerId, gift) {
      const payloads = [
        {
          user_id: playerId,
          to_player_id: playerId,
          from_player_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        },
        {
          to_player_id: playerId,
          from_player_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        },
        {
          user_id: playerId,
          type: "gift_bag",
          title: gift.id,
          message: gift.name,
          is_read: true
        }
      ];
      for (const payload of payloads) {
        const { data, error } = await sb.from("notifications").insert(payload).select("id").maybeSingle();
        if (!error && data) return data;
        const msg = String(error?.message || "");
        if (!/column|schema cache|PGRST204|null value/i.test(msg)) {
          throw error;
        }
      }
      throw new Error("Gagal menyimpan gift ke Tas Gift");
    }
    app.get("/api/gifts/catalog", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        if (!me) {
          return res.json({ bagCounts: {}, coins: 0 });
        }
        const bagCounts = await fetchPlayerGiftBagCounts(sb, me.id);
        return res.json({
          bagCounts,
          coins: resolveRowBalance(me)
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat katalog gift" });
      }
    });
    app.get("/api/players/:id/gifts", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await resolveViewerOrGuest(sb, req);
        const rawParam = String(req.params.id || "").trim();
        if (!rawParam) return res.status(400).json({ error: "ID atau username diperlukan" });
        const cleanParam = rawParam.replace(/^@/, "");
        let targetPlayer = null;
        if (isUuid(rawParam)) {
          const { data } = await sb.from("players").select("*").eq("id", rawParam).maybeSingle();
          targetPlayer = data;
        } else {
          const { data } = await sb.from("players").select("*").ilike("username", cleanParam).maybeSingle();
          targetPlayer = data;
        }
        if (!targetPlayer) {
          return res.json({ receivedCount: 0, summaryByGift: {}, recentGifts: [] });
        }
        let { data: rows, error } = await sb.from("notifications").select("*").eq("type", "gift_received").or(`user_id.eq.${targetPlayer.id},to_player_id.eq.${targetPlayer.id}`).order("created_at", { ascending: false }).limit(200);
        if (error && /column|schema cache|PGRST204/i.test(String(error.message || ""))) {
          const retry = await sb.from("notifications").select("*").eq("type", "gift_received").eq("to_player_id", targetPlayer.id).order("created_at", { ascending: false }).limit(200);
          rows = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        const list = rows || [];
        const fromIds = list.map((r) => r.from_player_id).filter(Boolean);
        const pMap = await getPlayersMap(sb, fromIds);
        const summaryByGift = {};
        const recentGifts = [];
        let receivedCount = 0;
        for (const r of list) {
          const gid = resolveGiftIdFromRow(r);
          if (!gid) continue;
          receivedCount += 1;
          summaryByGift[gid] = (summaryByGift[gid] || 0) + 1;
          if (recentGifts.length < 40) {
            const fromP = r.from_player_id ? pMap.get(r.from_player_id) || null : null;
            const { cleanMessage, note } = parseGiftNotificationMessage(r.message);
            recentGifts.push({
              id: r.id,
              gift_id: gid,
              from_player_id: r.from_player_id || "",
              to_player_id: targetPlayer.id,
              from_player: fromP ? compactPlayerForClient(fromP) : null,
              note,
              message: cleanMessage,
              created_at: r.created_at
            });
          }
        }
        const bagCounts = me && me.id === targetPlayer.id ? await fetchPlayerGiftBagCounts(sb, targetPlayer.id) : void 0;
        return res.json({
          receivedCount,
          summaryByGift,
          recentGifts,
          ...bagCounts !== void 0 ? { bagCounts } : {}
        });
      } catch (err) {
        return res.status(500).json({ error: err?.message || "Gagal memuat riwayat gift" });
      }
    });
    app.post("/api/gifts/buy", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const gate = await requireOwnerAndChannelGate(sb, me);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const giftId = String(req.body?.gift_id || "").trim();
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        if (!gift) {
          return res.status(400).json({ error: "Gift tidak ditemukan" });
        }
        const rawQty = Number(req.body?.quantity ?? 1);
        const quantity = Number.isFinite(rawQty) ? Math.max(1, Math.min(20, Math.trunc(rawQty))) : 1;
        const totalCost = gift.price_coins * quantity;
        const { data: freshPlayer, error: fetchErr } = await sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        if (fetchErr) throw fetchErr;
        if (!freshPlayer) return res.status(404).json({ error: "Akun tidak ditemukan" });
        const callerIsOwner = isUnlimitedOwner(freshPlayer);
        let nextCoins = OWNER_COINS;
        if (!callerIsOwner) {
          const currentCoins = resolveRowBalance(freshPlayer);
          if (currentCoins < totalCost) {
            return res.status(400).json({ error: "Coin kamu tidak cukup untuk membeli gift ini" });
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
          bagCounts
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal membeli gift", code: err?.code });
      }
    });
    app.post("/api/gifts/send", async (req, res) => {
      const sb = getSupabase();
      if (!sb) return res.status(503).json({ error: "SUPABASE_NOT_CONFIGURED" });
      try {
        const me = await ensureOwnerAndResolvePlayer(sb, req);
        const giftId = String(req.body?.gift_id || "").trim();
        const gift = SERVER_GIFT_BY_ID.get(giftId);
        if (!gift) {
          return res.status(400).json({ error: "Gift tidak ditemukan" });
        }
        const rawToId = typeof req.body?.to_player_id === "string" ? req.body.to_player_id.trim() : "";
        const rawToUsername = typeof req.body?.to_username === "string" ? req.body.to_username.trim().replace(/^@/, "") : "";
        if (!rawToId && !rawToUsername) {
          return res.status(400).json({ error: "Pilih penerima gift terlebih dahulu" });
        }
        const recipientQuery = rawToId && isUuid(rawToId) ? sb.from("players").select("*").eq("id", rawToId).eq("is_banned", false).maybeSingle() : sb.from("players").select("*").ilike("username", rawToUsername).eq("is_banned", false).maybeSingle();
        const senderQuery = sb.from("players").select("*").eq("id", me.id).eq("is_banned", false).maybeSingle();
        const [gate, recipientRes, senderRes] = await Promise.all([
          requireOwnerAndChannelGate(sb, me),
          recipientQuery,
          senderQuery
        ]);
        if (!gate.ok) {
          return res.status(403).json({
            error: "OWNER_GATE_REQUIRED",
            message: gate.message,
            follows_owner: gate.follows_owner,
            joined_channel: gate.joined_channel
          });
        }
        const recipientRow = recipientRes.data;
        if (!recipientRow) {
          return res.status(404).json({ error: "Pengguna tujuan tidak ditemukan" });
        }
        if (recipientRow.id === me.id) {
          return res.status(400).json({ error: "Tidak bisa mengirim gift ke diri sendiri" });
        }
        if (senderRes.error) throw senderRes.error;
        const freshSender = senderRes.data;
        if (!freshSender) return res.status(404).json({ error: "Akun pengirim tidak ditemukan" });
        let senderCoinsAfter = isUnlimitedOwner(freshSender) ? OWNER_COINS : resolveRowBalance(freshSender);
        let updatedSenderRow = freshSender;
        if (!isUnlimitedOwner(freshSender)) {
          const currentBalance = resolveRowBalance(freshSender);
          if (currentBalance < gift.price_coins) {
            return res.status(400).json({ error: "Coin kamu tidak cukup untuk mengirim gift ini" });
          }
          const nextCoins = currentBalance - gift.price_coins;
          const deductedSender = await updatePlayerCoinsAndBalance(sb, me.id, nextCoins);
          if (!deductedSender) {
            return res.status(400).json({ error: "Coin tidak cukup" });
          }
          updatedSenderRow = deductedSender;
          senderCoinsAfter = resolveRowBalance(deductedSender);
          void syncProfilesTable(sb, deductedSender).catch(() => null);
        }
        const normSender = normalizePlayer(updatedSenderRow);
        const compactSender = compactPlayerForClient(normSender);
        const normRecipient = normalizePlayer(recipientRow);
        const compactRecipient = compactPlayerForClient(normRecipient);
        const cleanNote = typeof req.body?.note === "string" ? req.body.note.replace(/[\r\n]+/g, " ").trim().slice(0, 120) : "";
        const baseNotifMsg = `${normSender.name || normSender.username} mengirim gift ${gift.name}`;
        const encodedNotifMsg = encodeGiftNotificationMessage(baseNotifMsg, cleanNote);
        const humanNotifMsg = cleanNote ? `${baseNotifMsg} \u2014 Catatan: "${cleanNote}"` : baseNotifMsg;
        const notif = await insertNotificationSafe(sb, {
          toPlayerId: recipientRow.id,
          fromPlayerId: me.id,
          type: "gift_received",
          title: gift.id,
          message: encodedNotifMsg
        });
        void recordTransferTransaction(sb, {
          senderId: me.id,
          recipientId: recipientRow.id,
          amount: gift.price_coins,
          senderUsername: normSender.username,
          recipientUsername: normRecipient.username,
          txType: "gift",
          note: cleanNote ? `Gift ${gift.name} ke @${normRecipient.username}: ${cleanNote}` : `Gift ${gift.name} ke @${normRecipient.username}`
        }).catch(() => false);
        if (notif) {
          broadcastToPlayer(recipientRow.id, "notification:new", {
            ...notif,
            title: notif.title || gift.id,
            message: humanNotifMsg,
            from_player: compactSender
          });
        }
        broadcastToPlayer(recipientRow.id, "gift:received", {
          gift,
          from_player: compactSender,
          to_player_id: recipientRow.id,
          recipient_username: normRecipient.username,
          note: cleanNote || null,
          notification_id: notif?.id || null
        });
        const record = {
          id: notif?.id || `gift-${Date.now()}`,
          gift_id: gift.id,
          from_player_id: me.id,
          to_player_id: recipientRow.id,
          from_player: compactSender,
          note: cleanNote || null,
          message: baseNotifMsg,
          created_at: notif?.created_at || (/* @__PURE__ */ new Date()).toISOString()
        };
        return res.json({
          ok: true,
          gift,
          usedFromBag: false,
          senderCoins: senderCoinsAfter,
          bagCounts: {},
          recipient: compactRecipient,
          record
        });
      } catch (err) {
        const status = typeof err?.status === "number" ? err.status : 500;
        return res.status(status).json({ error: err?.message || "Gagal mengirim gift", code: err?.code });
      }
    });
    app.use((err, _req, res, _next) => {
      console.error("[express error]", err);
      if (res.headersSent) return;
      const status = typeof err?.status === "number" ? err.status : 500;
      return res.status(status).json({ error: err?.message || "Internal server error" });
    });
    return app;
  })();
  return cachedAppPromise;
}
async function startServer() {
  const app = await createApp();
  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
        return next();
      }
      return res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws, req) => {
    const url = new URL(req.url || "/ws", `http://${req.headers.host || "localhost"}`);
    const playerId = url.searchParams.get("playerId");
    if (playerId && isUuid(playerId)) {
      if (!wsClients.has(playerId)) wsClients.set(playerId, /* @__PURE__ */ new Set());
      wsClients.get(playerId).add(ws);
      ws.on("close", () => {
        wsClients.get(playerId)?.delete(ws);
        if (wsClients.get(playerId)?.size === 0) {
          wsClients.delete(playerId);
        }
      });
    }
  });
  const sbRealtime = getSupabase();
  if (sbRealtime) {
    try {
      sbRealtime.channel("nz-server-db-realtime").on("postgres_changes", { event: "*", schema: "public", table: "broadcasts" }, () => {
        broadcastToAll("owner_panel:updated", { reason: "supabase_realtime_broadcast" });
      }).on("postgres_changes", { event: "*", schema: "public", table: "giveaways" }, () => {
        broadcastToAll("owner_panel:updated", { reason: "supabase_realtime_giveaway" });
      }).on("postgres_changes", { event: "*", schema: "public", table: "giveaway_claims" }, () => {
        broadcastToAll("owner_panel:updated", { reason: "supabase_realtime_claim" });
      }).subscribe();
    } catch {
    }
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Nongkrong Zone server listening on http://0.0.0.0:${PORT}`);
  });
}
if (!IS_SERVERLESS) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
export {
  createApp
};

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { DatabaseSync } from 'node:sqlite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_BORDERS_CATALOG } from './bordersSeed.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.VERCEL_URL ||
    process.env.NOW_REGION ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.IS_SERVERLESS === 'true'
);

const DB_DIR = IS_SERVERLESS ? path.resolve('/tmp', 'nz-data') : path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DB_DIR, 'nongkrong.db');

const UPLOADS_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'nz-uploads')
  : path.resolve(process.cwd(), 'uploads');

const OWNER_TELEGRAM_ID = 6189849073;
const OWNER_CANONICAL_ID = '7c9a08e0-e0b1-42d1-ab74-cd87a431107b';
const OWNER_DEFAULT_USERNAME = 'istamina';
const OWNER_NAME = 'Faiz Ganteng';
const OWNER_COINS = 999999999;
const OWNER_BORDER = 'FAIZ_OWNER';

const TABLE_COLUMNS: Record<string, Set<string>> = {
  players: new Set([
    'id',
    'telegram_id',
    'name',
    'full_name',
    'username',
    'avatar_url',
    'telegram_avatar_url',
    'bio',
    'coins',
    'balance',
    'role',
    'is_owner',
    'is_banned',
    'border_id',
    'has_followed_owner',
    'auth_source',
    'created_at',
    'updated_at',
  ]),
  profiles: new Set([
    'id',
    'telegram_id',
    'username',
    'full_name',
    'bio',
    'avatar_url',
    'telegram_avatar_url',
    'is_owner',
    'coins',
    'created_at',
    'updated_at',
  ]),
  borders: new Set([
    'id',
    'name',
    'category',
    'price_coins',
    'is_owner_only',
    'css_ring',
    'icon_emoji',
    'created_at',
  ]),
  player_borders: new Set(['id', 'player_id', 'border_id', 'created_at']),
  posts: new Set([
    'id',
    'player_id',
    'telegram_id',
    'username',
    'full_name',
    'avatar_url',
    'caption',
    'media_url',
    'media_urls',
    'media_type',
    'tagged_usernames',
    'original_post_id',
    'repost_caption',
    'likes',
    'likes_count',
    'comments_count',
    'views_count',
    'is_deleted',
    'created_at',
  ]),
  post_likes: new Set(['id', 'post_id', 'player_id', 'telegram_id', 'created_at']),
  post_views: new Set(['id', 'post_id', 'player_id', 'telegram_id', 'created_at']),
  post_comments: new Set([
    'id',
    'post_id',
    'player_id',
    'telegram_id',
    'username',
    'full_name',
    'avatar_url',
    'parent_comment_id',
    'text',
    'comment',
    'likes_count',
    'is_deleted',
    'created_at',
  ]),
  comment_likes: new Set(['id', 'comment_id', 'player_id', 'created_at']),
  stories: new Set([
    'id',
    'player_id',
    'telegram_id',
    'username',
    'full_name',
    'avatar_url',
    'media_url',
    'media_type',
    'text',
    'caption',
    'bg_color',
    'duration_hours',
    'song_title',
    'song_artist',
    'song_url',
    'is_deleted',
    'expires_at',
    'created_at',
  ]),
  story_views: new Set(['id', 'story_id', 'player_id', 'created_at']),
  story_reacts: new Set(['id', 'story_id', 'player_id', 'emoji', 'created_at']),
  chat_groups: new Set(['id', 'name', 'avatar_url', 'created_by', 'created_at']),
  group_members: new Set(['id', 'group_id', 'player_id', 'created_at']),
  messages: new Set([
    'id',
    'sender_id',
    'receiver_id',
    'group_id',
    'reply_to_id',
    'text',
    'media_url',
    'media_type',
    'react_emoji',
    'react_by',
    'is_deleted_for_all',
    'deleted_for_user_ids',
    'is_read',
    'read_at',
    'created_at',
  ]),
  notifications: new Set([
    'id',
    'user_id',
    'to_player_id',
    'from_player_id',
    'type',
    'title',
    'message',
    'post_id',
    'is_read',
    'created_at',
  ]),
  follows: new Set(['id', 'follower_id', 'following_id', 'created_at']),
  blocks: new Set(['id', 'blocker_id', 'blocked_id', 'created_at']),
  broadcasts: new Set(['id', 'title', 'message', 'scheduled_at', 'is_active', 'created_by', 'created_at']),
  giveaways: new Set([
    'id',
    'amount_per_user',
    'max_winners',
    'claimed_count',
    'scheduled_at',
    'status',
    'created_by',
    'created_at',
  ]),
  giveaway_claims: new Set(['id', 'giveaway_id', 'user_id', 'player_id', 'amount', 'claimed_at', 'created_at']),
  transactions: new Set([
    'id',
    'sender_id',
    'receiver_id',
    'from_player_id',
    'to_player_id',
    'amount',
    'tx_type',
    'type',
    'note',
    'created_at',
  ]),
  media: new Set(['id', 'filename', 'mime_type', 'data_base64', 'url', 'created_at']),
  username_assets: new Set([
    'id',
    'username',
    'owner_id',
    'is_listed',
    'price_coins',
    'price_idr',
    'is_primary_active',
    'original_creator_id',
    'listed_at',
    'last_sold_at',
    'last_sold_price',
    'created_at',
  ]),
  app_meta: new Set(['key', 'value', 'updated_at']),
};

const BOOL_COLUMNS = new Set([
  'is_owner',
  'is_banned',
  'is_deleted',
  'is_read',
  'is_deleted_for_all',
  'is_owner_only',
  'is_active',
  'has_followed_owner',
  'is_listed',
  'is_primary_active',
]);

const JSON_ARRAY_COLUMNS = new Set(['media_urls', 'tagged_usernames', 'deleted_for_user_ids']);

let singletonDb: DatabaseSync | null = null;
let initialized = false;
let walCheckpointHooksRegistered = false;

function getSeedSourceInfo(): { type: 'raw' | 'gz'; path: string } | null {
  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    if (IS_SERVERLESS) {
      const workspaceDb = path.resolve(process.cwd(), 'data', 'nongkrong.db');
      if (fs.existsSync(workspaceDb) && fs.statSync(workspaceDb).size > 100_000) {
        return { type: 'raw', path: workspaceDb };
      }
    }
    const gzCandidates = [
      path.resolve(moduleDir, 'seed-nongkrong.db.gz'),
      path.resolve(process.cwd(), 'src', 'db', 'seed-nongkrong.db.gz'),
      path.resolve(process.cwd(), 'api', 'seed-nongkrong.db.gz'),
      path.resolve(process.cwd(), 'dist', 'seed-nongkrong.db.gz'),
    ];
    for (const candidate of gzCandidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 10_000) {
        return { type: 'gz', path: candidate };
      }
    }
  } catch {
    // ignore seed lookup errors
  }
  return null;
}

function writeSeedSnapshotToDbPath(seed: { type: 'raw' | 'gz'; path: string }): boolean {
  const tmpPath = `${DB_PATH}.seed.tmp`;
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        if (fs.existsSync(`${DB_PATH}${suffix}`)) fs.unlinkSync(`${DB_PATH}${suffix}`);
      } catch {
        // ignore cleanup
      }
    }
    if (seed.type === 'raw') {
      fs.copyFileSync(seed.path, tmpPath);
    } else {
      const compressed = fs.readFileSync(seed.path);
      const plain = zlib.gunzipSync(compressed);
      fs.writeFileSync(tmpPath, plain);
    }
    fs.renameSync(tmpPath, DB_PATH);
    return true;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore
    }
    console.warn('[db] Seed snapshot copy failed:', (err as any)?.message || err);
    return false;
  }
}

function isEmptyShellDatabase(db: DatabaseSync): boolean {
  try {
    const tables = new Set(
      (
        db
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name)
    );
    if (!tables.has('players') || !tables.has('posts')) return true;
    if (tables.has('app_meta')) {
      const marker = db
        .prepare('SELECT value FROM app_meta WHERE key = ? LIMIT 1')
        .get('bundled_seed_v1') as { value?: string } | undefined;
      if (marker?.value === 'complete') return false;
    }
    const playersCnt = Number((db.prepare('SELECT COUNT(*) AS c FROM players').get() as any)?.c || 0);
    const postsCnt = Number((db.prepare('SELECT COUNT(*) AS c FROM posts').get() as any)?.c || 0);
    const followsCnt = tables.has('follows')
      ? Number((db.prepare('SELECT COUNT(*) AS c FROM follows').get() as any)?.c || 0)
      : 0;
    const msgsCnt = tables.has('messages')
      ? Number((db.prepare('SELECT COUNT(*) AS c FROM messages').get() as any)?.c || 0)
      : 0;
    return playersCnt <= 1 && postsCnt === 0 && followsCnt === 0 && msgsCnt === 0;
  } catch {
    return false;
  }
}

export function checkpointSqliteDb(mode: 'PASSIVE' | 'TRUNCATE' = 'TRUNCATE'): void {
  if (!singletonDb) return;
  try {
    singletonDb.exec(`PRAGMA wal_checkpoint(${mode});`);
  } catch {
    // ignore busy/readonly checkpoint warnings
  }
}

export function getSqliteDb(): DatabaseSync {
  if (!singletonDb) {
    fs.mkdirSync(DB_DIR, { recursive: true });
    const seed = getSeedSourceInfo();
    const needsInitialSeed =
      seed !== null && (!fs.existsSync(DB_PATH) || fs.statSync(DB_PATH).size < 65536);
    if (needsInitialSeed && seed) {
      writeSeedSnapshotToDbPath(seed);
    }

    singletonDb = new DatabaseSync(DB_PATH);
    if (!needsInitialSeed && seed && isEmptyShellDatabase(singletonDb)) {
      try {
        singletonDb.close();
      } catch {
        // ignore close warning
      }
      if (writeSeedSnapshotToDbPath(seed)) {
        singletonDb = new DatabaseSync(DB_PATH);
      } else {
        singletonDb = new DatabaseSync(DB_PATH);
      }
    }

    try {
      singletonDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // ignore if not currently in WAL mode
    }
    singletonDb.exec(`
      PRAGMA journal_mode = DELETE;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = OFF;
      PRAGMA busy_timeout = 5000;
    `);
  }
  if (!initialized) {
    initialized = true;
    bootstrapSchema(singletonDb);
    try {
      const pCnt = Number((singletonDb.prepare('SELECT COUNT(*) AS c FROM players').get() as any)?.c || 0);
      const postCnt = Number((singletonDb.prepare('SELECT COUNT(*) AS c FROM posts').get() as any)?.c || 0);
      if (pCnt > 1 || postCnt > 0) {
        singletonDb
          .prepare('INSERT OR IGNORE INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)')
          .run('bundled_seed_v1', 'complete', new Date().toISOString());
      }
    } catch {
      // non-fatal
    }
    checkpointSqliteDb('TRUNCATE');
  }
  if (!walCheckpointHooksRegistered) {
    walCheckpointHooksRegistered = true;
    const timer = setInterval(() => checkpointSqliteDb('PASSIVE'), 60_000);
    if (typeof timer.unref === 'function') timer.unref();
    process.once('SIGTERM', () => checkpointSqliteDb('TRUNCATE'));
    process.once('SIGINT', () => checkpointSqliteDb('TRUNCATE'));
  }
  return singletonDb;
}

export function syncUploadsAndMediaTable(uploadsDir: string): void {
  try {
    const db = getSqliteDb();
    fs.mkdirSync(uploadsDir, { recursive: true });

    const mimeByExt: Record<string, string> = {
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
      mp3: 'audio/mpeg',
      m4a: 'audio/mp4',
      aac: 'audio/aac',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
    };

    // 1. Mirror local disk files in uploadsDir (<= 15MB) into SQLite `media` table
    const existingFiles = fs.readdirSync(uploadsDir);
    const hasMediaStmt = db.prepare('SELECT id FROM media WHERE filename = ? OR id = ? LIMIT 1');
    const insertMediaStmt = db.prepare(
      'INSERT OR REPLACE INTO media (id, filename, mime_type, data_base64, url, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const file of existingFiles) {
      const fullPath = path.resolve(uploadsDir, file);
      if (!fullPath.startsWith(uploadsDir + path.sep)) continue;
      let stat: fs.Stats;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }
      if (!stat.isFile() || stat.size === 0 || stat.size > 15 * 1024 * 1024) continue;
      const already = hasMediaStmt.get(file, file) as { id?: string } | undefined;
      if (already?.id) continue;
      const ext = path.extname(file).replace(/^\./, '').toLowerCase();
      const mime = mimeByExt[ext] || 'application/octet-stream';
      const buf = fs.readFileSync(fullPath);
      insertMediaStmt.run(
        file,
        file,
        mime,
        `data:${mime};base64,${buf.toString('base64')}`,
        `/uploads/${file}`,
        new Date(stat.mtimeMs || Date.now()).toISOString()
      );
    }

    // 2. Hydrate missing files on disk from SQLite `media` table
    const mediaRows = db
      .prepare('SELECT filename, data_base64 FROM media WHERE filename IS NOT NULL AND data_base64 IS NOT NULL')
      .all() as Array<{ filename: string; data_base64: string }>;
    for (const row of mediaRows) {
      const safeName = path.basename(String(row.filename || ''));
      if (!safeName) continue;
      const dest = path.resolve(uploadsDir, safeName);
      if (!dest.startsWith(uploadsDir + path.sep) || fs.existsSync(dest)) continue;
      const match = String(row.data_base64 || '').match(/^data:[^;]+(?:;[^;,]+)*;base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) continue;
      try {
        fs.writeFileSync(dest, Buffer.from(match[1].replace(/\s+/g, ''), 'base64'));
      } catch {
        // ignore non-writable fs
      }
    }
  } catch {
    // non-fatal
  }
}

function bootstrapSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      telegram_id INTEGER UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      full_name TEXT,
      username TEXT COLLATE NOCASE,
      avatar_url TEXT,
      telegram_avatar_url TEXT,
      bio TEXT DEFAULT '',
      coins INTEGER NOT NULL DEFAULT 500,
      balance INTEGER NOT NULL DEFAULT 500,
      role TEXT NOT NULL DEFAULT 'user',
      is_owner INTEGER NOT NULL DEFAULT 0,
      is_banned INTEGER NOT NULL DEFAULT 0,
      border_id TEXT,
      has_followed_owner INTEGER NOT NULL DEFAULT 0,
      auth_source TEXT NOT NULL DEFAULT 'telegram',
      created_at TEXT NOT NULL,
      updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_players_username ON players(LOWER(username));
    CREATE INDEX IF NOT EXISTS idx_players_tg_id ON players(telegram_id);

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      telegram_id INTEGER UNIQUE,
      username TEXT COLLATE NOCASE,
      full_name TEXT,
      bio TEXT DEFAULT '',
      avatar_url TEXT,
      telegram_avatar_url TEXT,
      is_owner INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS borders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Umum',
      price_coins INTEGER NOT NULL DEFAULT 0,
      is_owner_only INTEGER NOT NULL DEFAULT 0,
      css_ring TEXT,
      icon_emoji TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_borders (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      border_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(player_id, border_id)
    );
    CREATE INDEX IF NOT EXISTS idx_player_borders_pid ON player_borders(player_id);

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      caption TEXT,
      media_url TEXT,
      media_urls TEXT,
      media_type TEXT NOT NULL DEFAULT 'text',
      tagged_usernames TEXT,
      original_post_id TEXT,
      repost_caption TEXT,
      likes INTEGER NOT NULL DEFAULT 0,
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_posts_pid ON posts(player_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);

    CREATE TABLE IF NOT EXISTS post_likes (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_post_likes_post ON post_likes(post_id);

    CREATE TABLE IF NOT EXISTS post_views (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(post_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_post_views_post ON post_views(post_id);

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      parent_comment_id TEXT,
      text TEXT,
      comment TEXT,
      likes_count INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_post_comments_post ON post_comments(post_id, created_at);

    CREATE TABLE IF NOT EXISTS comment_likes (
      id TEXT PRIMARY KEY,
      comment_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(comment_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS stories (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      telegram_id INTEGER,
      username TEXT,
      full_name TEXT,
      avatar_url TEXT,
      media_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'image',
      text TEXT,
      caption TEXT,
      bg_color TEXT,
      duration_hours INTEGER NOT NULL DEFAULT 24,
      song_title TEXT,
      song_artist TEXT,
      song_url TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_stories_exp ON stories(expires_at);

    CREATE TABLE IF NOT EXISTS story_views (
      id TEXT PRIMARY KEY,
      story_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(story_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS story_reacts (
      id TEXT PRIMARY KEY,
      story_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(story_id, player_id)
    );

    CREATE TABLE IF NOT EXISTS chat_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_url TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(group_id, player_id)
    );
    CREATE INDEX IF NOT EXISTS idx_group_members_pid ON group_members(player_id);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      receiver_id TEXT,
      group_id TEXT,
      reply_to_id TEXT,
      text TEXT,
      media_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'text',
      react_emoji TEXT,
      react_by TEXT,
      is_deleted_for_all INTEGER NOT NULL DEFAULT 0,
      deleted_for_user_ids TEXT NOT NULL DEFAULT '[]',
      is_read INTEGER NOT NULL DEFAULT 0,
      read_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_dm ON messages(sender_id, receiver_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_messages_grp ON messages(group_id, created_at);

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      to_player_id TEXT,
      from_player_id TEXT,
      type TEXT,
      title TEXT,
      message TEXT,
      post_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notif_type ON notifications(type, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_to ON notifications(to_player_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notif_from ON notifications(from_player_id, type);

    CREATE TABLE IF NOT EXISTS follows (
      id TEXT PRIMARY KEY,
      follower_id TEXT NOT NULL,
      following_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(follower_id, following_id)
    );
    CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
    CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);

    CREATE TABLE IF NOT EXISTS blocks (
      id TEXT PRIMARY KEY,
      blocker_id TEXT NOT NULL,
      blocked_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS broadcasts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      scheduled_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS giveaways (
      id TEXT PRIMARY KEY,
      amount_per_user INTEGER NOT NULL,
      max_winners INTEGER NOT NULL,
      claimed_count INTEGER NOT NULL DEFAULT 0,
      scheduled_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'live',
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS giveaway_claims (
      id TEXT PRIMARY KEY,
      giveaway_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      player_id TEXT,
      amount INTEGER NOT NULL DEFAULT 0,
      claimed_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(giveaway_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      sender_id TEXT,
      receiver_id TEXT,
      from_player_id TEXT,
      to_player_id TEXT,
      amount INTEGER NOT NULL,
      tx_type TEXT,
      type TEXT,
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      filename TEXT,
      mime_type TEXT,
      data_base64 TEXT,
      url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS username_assets (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL COLLATE NOCASE,
      owner_id TEXT NOT NULL,
      is_listed INTEGER NOT NULL DEFAULT 0,
      price_coins INTEGER NOT NULL DEFAULT 0,
      price_idr INTEGER NOT NULL DEFAULT 0,
      is_primary_active INTEGER NOT NULL DEFAULT 0,
      original_creator_id TEXT,
      listed_at TEXT,
      last_sold_at TEXT,
      last_sold_price INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(username, owner_id)
    );
    CREATE INDEX IF NOT EXISTS idx_ua_owner ON username_assets(owner_id);
    CREATE INDEX IF NOT EXISTS idx_ua_username ON username_assets(LOWER(username));
    CREATE INDEX IF NOT EXISTS idx_ua_listed ON username_assets(is_listed, price_idr);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe additive column check for existing DB upgrades
  const playerCols = new Set(
    (db.prepare('PRAGMA table_info(players)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!playerCols.has('auth_source')) {
    db.exec(`ALTER TABLE players ADD COLUMN auth_source TEXT NOT NULL DEFAULT 'telegram';`);
  }

  const uaSchemaRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='username_assets'")
    .get() as { sql?: string } | undefined;
  const uaCols = new Set(
    (db.prepare('PRAGMA table_info(username_assets)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!uaCols.has('price_idr') || (uaSchemaRow?.sql && /username TEXT NOT NULL UNIQUE/i.test(uaSchemaRow.sql))) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS username_assets_v2 (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL COLLATE NOCASE,
        owner_id TEXT NOT NULL,
        is_listed INTEGER NOT NULL DEFAULT 0,
        price_coins INTEGER NOT NULL DEFAULT 0,
        price_idr INTEGER NOT NULL DEFAULT 0,
        is_primary_active INTEGER NOT NULL DEFAULT 0,
        original_creator_id TEXT,
        listed_at TEXT,
        last_sold_at TEXT,
        last_sold_price INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE(username, owner_id)
      );
      INSERT OR IGNORE INTO username_assets_v2 (id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, listed_at, last_sold_at, last_sold_price, sort_order, created_at)
      SELECT id, LOWER(TRIM(username)), owner_id, is_listed, price_coins,
             ${uaCols.has('price_idr') ? 'price_idr' : 'CASE WHEN is_listed = 1 AND price_coins > 0 THEN price_coins * 100 ELSE 0 END'},
             is_primary_active, original_creator_id, listed_at, last_sold_at, last_sold_price,
             ${uaCols.has('sort_order') ? 'COALESCE(sort_order, 0)' : '0'},
             created_at
      FROM username_assets;
      DROP TABLE username_assets;
      ALTER TABLE username_assets_v2 RENAME TO username_assets;
      CREATE INDEX IF NOT EXISTS idx_ua_owner ON username_assets(owner_id);
      CREATE INDEX IF NOT EXISTS idx_ua_username ON username_assets(LOWER(username));
      CREATE INDEX IF NOT EXISTS idx_ua_listed ON username_assets(is_listed, price_idr);
    `);
  } else if (!uaCols.has('sort_order')) {
    db.exec(`ALTER TABLE username_assets ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;`);
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_ua_owner_order ON username_assets(owner_id, sort_order, created_at);`);

  // Backfill deterministic sort_order per owner for any rows still at 0
  try {
    const ownersNeedingSort = db
      .prepare('SELECT DISTINCT owner_id FROM username_assets WHERE COALESCE(sort_order, 0) <= 0')
      .all() as Array<{ owner_id: string }>;
    if (ownersNeedingSort.length > 0) {
      const selOwnerRows = db.prepare(
        `SELECT id, sort_order FROM username_assets
         WHERE owner_id = ?
         ORDER BY CASE WHEN COALESCE(sort_order, 0) > 0 THEN 0 ELSE 1 END ASC,
                  sort_order ASC,
                  created_at ASC,
                  rowid ASC`
      );
      const updOrder = db.prepare('UPDATE username_assets SET sort_order = ? WHERE id = ?');
      for (const { owner_id } of ownersNeedingSort) {
        const rows = selOwnerRows.all(owner_id) as Array<{ id: string; sort_order: number }>;
        let maxExisting = 0;
        for (const r of rows) {
          if (Number(r.sort_order || 0) > maxExisting) maxExisting = Number(r.sort_order || 0);
        }
        let nextOrder = maxExisting + 1;
        // If all rows had 0, number 1..N strictly by created_at ASC, rowid ASC
        if (maxExisting === 0) {
          rows.forEach((r, idx) => updOrder.run(idx + 1, r.id));
        } else {
          for (const r of rows) {
            if (Number(r.sort_order || 0) <= 0) {
              updOrder.run(nextOrder++, r.id);
            }
          }
        }
      }
    }
  } catch {
    // non-fatal backfill
  }

  // Seed default borders (insert missing ones, never overwrite owner custom edits)
  const insertBorder = db.prepare(`
    INSERT OR IGNORE INTO borders (id, name, category, price_coins, is_owner_only, css_ring, icon_emoji, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const nowIso = new Date().toISOString();
  for (const b of DEFAULT_BORDERS_CATALOG) {
    insertBorder.run(
      b.id,
      b.name,
      b.category,
      b.price_coins,
      b.is_owner_only ? 1 : 0,
      b.css_ring,
      b.icon_emoji,
      nowIso
    );
  }

  // Ensure Owner Faiz row exists with canonical UUID
  const existingOwner = db
    .prepare('SELECT id FROM players WHERE telegram_id = ? LIMIT 1')
    .get(OWNER_TELEGRAM_ID) as { id: string } | undefined;
  if (!existingOwner) {
    db.prepare(
      `INSERT INTO players (
        id, telegram_id, name, full_name, username, coins, balance, role,
        is_owner, is_banned, border_id, has_followed_owner, auth_source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'owner', 1, 0, ?, 1, 'telegram', ?)`
    ).run(
      OWNER_CANONICAL_ID,
      OWNER_TELEGRAM_ID,
      OWNER_NAME,
      OWNER_NAME,
      OWNER_DEFAULT_USERNAME,
      OWNER_COINS,
      OWNER_COINS,
      OWNER_BORDER,
      nowIso
    );
  }

  // Ensure every active player's username is tracked in username_assets
  syncActivePlayerUsernamesToAssets(db);
}

export function getNextUsernameSortOrder(db: DatabaseSync, ownerId: string): number {
  const row = db
    .prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM username_assets WHERE owner_id = ?')
    .get(ownerId) as { max_order?: number } | undefined;
  return Number(row?.max_order || 0) + 1;
}

export function syncSinglePlayerUsernameToAssets(
  db: DatabaseSync,
  player: { id?: string | null; username?: string | null; created_at?: string | null } | null | undefined
): void {
  if (!player?.id) return;
  const clean = String(player.username || '').trim().toLowerCase();
  if (!clean || clean === '-' || clean === 'user' || clean === 'guest' || /^tg_\d+$/.test(clean)) {
    return;
  }
  const existing = db
    .prepare('SELECT id FROM username_assets WHERE owner_id = ? AND LOWER(username) = LOWER(?) LIMIT 1')
    .get(player.id, clean) as { id?: string } | undefined;
  if (!existing?.id) {
    const nextOrder = getNextUsernameSortOrder(db, player.id);
    db.prepare(
      `INSERT OR IGNORE INTO username_assets (
        id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at
      ) VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      clean,
      player.id,
      player.id,
      nextOrder,
      player.created_at || new Date().toISOString()
    );
  }
  const hasPrimary = db
    .prepare('SELECT id FROM username_assets WHERE owner_id = ? AND is_primary_active = 1 LIMIT 1')
    .get(player.id) as { id?: string } | undefined;
  if (!hasPrimary?.id) {
    db.prepare('UPDATE username_assets SET is_primary_active = 1 WHERE owner_id = ? AND LOWER(username) = LOWER(?)').run(
      player.id,
      clean
    );
  }
}

export function syncActivePlayerUsernamesToAssets(db: DatabaseSync) {
  const players = db
    .prepare('SELECT id, username, is_banned, created_at FROM players WHERE username IS NOT NULL AND TRIM(username) != \'\'')
    .all() as Array<{ id: string; username: string; is_banned: number; created_at: string }>;
  const hasOwnStmt = db.prepare(
    'SELECT id FROM username_assets WHERE owner_id = ? AND LOWER(username) = LOWER(?) LIMIT 1'
  );
  const insertAsset = db.prepare(`
    INSERT OR IGNORE INTO username_assets (
      id, username, owner_id, is_listed, price_coins, price_idr, is_primary_active, original_creator_id, sort_order, created_at
    ) VALUES (?, ?, ?, 0, 0, 0, 1, ?, ?, ?)
  `);
  const hasPrimaryStmt = db.prepare(
    'SELECT id FROM username_assets WHERE owner_id = ? AND is_primary_active = 1 LIMIT 1'
  );
  const markPrimaryStmt = db.prepare(
    'UPDATE username_assets SET is_primary_active = 1 WHERE owner_id = ? AND LOWER(username) = LOWER(?)'
  );
  for (const p of players) {
    const clean = String(p.username || '').trim().toLowerCase();
    if (!clean || clean === '-' || clean === 'user' || clean === 'guest' || /^tg_\d+$/.test(clean)) {
      continue;
    }
    const own = hasOwnStmt.get(p.id, clean) as { id?: string } | undefined;
    if (!own?.id) {
      const nextOrder = getNextUsernameSortOrder(db, p.id);
      insertAsset.run(
        crypto.randomUUID(),
        clean,
        p.id,
        p.id,
        nextOrder,
        p.created_at || new Date().toISOString()
      );
    }
    const existingPrimary = hasPrimaryStmt.get(p.id) as { id?: string } | undefined;
    if (!existingPrimary?.id) {
      markPrimaryStmt.run(p.id, clean);
    }
  }
}

function coerceWriteValue(col: string, val: unknown): string | number | null {
  if (val === undefined || val === null) return null;
  if (JSON_ARRAY_COLUMNS.has(col)) {
    return Array.isArray(val) ? JSON.stringify(val) : typeof val === 'string' ? val : '[]';
  }
  if (BOOL_COLUMNS.has(col)) {
    return val === true || val === 1 || val === '1' || val === 'true' ? 1 : 0;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function coerceFilterScalar(col: string, val: unknown): string | number | null {
  if (val === undefined || val === null) return null;
  if (BOOL_COLUMNS.has(col)) {
    return val === true || val === 1 || val === '1' || val === 'true' ? 1 : 0;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number') return val;
  return String(val);
}

function normalizeRowFromDb(table: string, row: Record<string, any> | undefined | null): any {
  if (!row) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    if (BOOL_COLUMNS.has(k)) {
      out[k] = Boolean(v);
    } else if (JSON_ARRAY_COLUMNS.has(k)) {
      if (Array.isArray(v)) {
        out[k] = v;
      } else if (typeof v === 'string' && v.trim()) {
        try {
          const parsed = JSON.parse(v);
          out[k] = Array.isArray(parsed) ? parsed : [];
        } catch {
          out[k] = [];
        }
      } else {
        out[k] = [];
      }
    } else {
      out[k] = v;
    }
  }
  if (table === 'players' && out.full_name === undefined) {
    out.full_name = out.name || '';
  }
  return out;
}

function assertValidCol(table: string, col: string): string {
  const allowed = TABLE_COLUMNS[table];
  if (!allowed || !allowed.has(col)) {
    throw new Error(`Invalid column "${col}" for table "${table}"`);
  }
  return col;
}

function splitTopLevelCommas(expr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseOrClause(
  table: string,
  clause: string,
  params: Array<string | number | null>
): string {
  const trimmed = clause.trim();
  if (trimmed.startsWith('and(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(4, -1);
    const subParts = splitTopLevelCommas(inner).map((sub) => parseOrClause(table, sub, params));
    return `(${subParts.join(' AND ')})`;
  }
  if (trimmed.startsWith('or(') && trimmed.endsWith(')')) {
    const inner = trimmed.slice(3, -1);
    const subParts = splitTopLevelCommas(inner).map((sub) => parseOrClause(table, sub, params));
    return `(${subParts.join(' OR ')})`;
  }

  // Match col.not.in.(a,b,c)
  const notInMatch = trimmed.match(/^([a-zA-Z0-9_]+)\.not\.in\.\((.*)\)$/);
  if (notInMatch) {
    const col = assertValidCol(table, notInMatch[1]);
    const rawItems = splitTopLevelCommas(notInMatch[2]).map((s) =>
      s.replace(/^["']|["']$/g, '').trim()
    );
    if (rawItems.length === 0) return '1=1';
    const placeholders = rawItems.map(() => '?').join(', ');
    for (const item of rawItems) params.push(coerceFilterScalar(col, item));
    return `("${col}" IS NOT NULL AND "${col}" NOT IN (${placeholders}))`;
  }

  // Match col.in.(a,b,c)
  const inMatch = trimmed.match(/^([a-zA-Z0-9_]+)\.in\.\((.*)\)$/);
  if (inMatch) {
    const col = assertValidCol(table, inMatch[1]);
    const rawItems = splitTopLevelCommas(inMatch[2]).map((s) =>
      s.replace(/^["']|["']$/g, '').trim()
    );
    if (rawItems.length === 0) return '1=0';
    const placeholders = rawItems.map(() => '?').join(', ');
    for (const item of rawItems) params.push(coerceFilterScalar(col, item));
    return `"${col}" IN (${placeholders})`;
  }

  const firstDot = trimmed.indexOf('.');
  if (firstDot <= 0) return '1=1';
  const col = assertValidCol(table, trimmed.slice(0, firstDot));
  const rest = trimmed.slice(firstDot + 1);
  const secondDot = rest.indexOf('.');
  if (secondDot <= 0) return '1=1';
  const op = rest.slice(0, secondDot);
  const val = rest.slice(secondDot + 1);

  if (op === 'is') {
    if (val === 'null') return `"${col}" IS NULL`;
    if (val === 'true') return `"${col}" = 1`;
    if (val === 'false') return `"${col}" = 0`;
  }
  if (op === 'eq') {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" = ?`;
  }
  if (op === 'neq') {
    params.push(coerceFilterScalar(col, val));
    return `("${col}" IS NULL OR "${col}" != ?)`;
  }
  if (op === 'ilike' || op === 'like') {
    if (!val.includes('%')) {
      params.push(val);
      return `LOWER(CAST("${col}" AS TEXT)) = LOWER(?)`;
    }
    params.push(val);
    return `LOWER(CAST("${col}" AS TEXT)) LIKE LOWER(?)`;
  }
  if (op === 'gt') {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" > ?`;
  }
  if (op === 'gte') {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" >= ?`;
  }
  if (op === 'lt') {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" < ?`;
  }
  if (op === 'lte') {
    params.push(coerceFilterScalar(col, val));
    return `"${col}" <= ?`;
  }
  return '1=1';
}

type FilterNode = { sql: string; params: Array<string | number | null> };

interface QueryResult<T = any> {
  data: T;
  error: { message: string; code?: string } | null;
  count?: number;
}

class SqliteQueryBuilder implements PromiseLike<QueryResult> {
  private op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
  private selectCols = '*';
  private selectCountExact = false;
  private selectHeadOnly = false;
  private returnAfterWrite = false;
  private writePayload: Record<string, any> | Array<Record<string, any>> | null = null;
  private upsertOnConflict = 'id';
  private filters: FilterNode[] = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private limitVal: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';
  private joinsBorders = false;
  private db: DatabaseSync;
  private table: string;

  constructor(db: DatabaseSync, table: string) {
    if (!TABLE_COLUMNS[table]) {
      throw new Error(`Unknown table "${table}"`);
    }
    this.db = db;
    this.table = table;
  }

  select(cols = '*', opts?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }): this {
    if (this.op !== 'select') {
      this.returnAfterWrite = true;
    }
    this.selectCols = cols;
    if (cols.includes('borders(*)')) {
      this.joinsBorders = true;
    }
    if (opts?.count === 'exact') this.selectCountExact = true;
    if (opts?.head) this.selectHeadOnly = true;
    return this;
  }

  insert(payload: Record<string, any> | Array<Record<string, any>>): this {
    this.op = 'insert';
    this.writePayload = payload;
    return this;
  }

  upsert(
    payload: Record<string, any> | Array<Record<string, any>>,
    opts?: { onConflict?: string }
  ): this {
    this.op = 'upsert';
    this.writePayload = payload;
    this.upsertOnConflict = opts?.onConflict || 'id';
    return this;
  }

  update(payload: Record<string, any>): this {
    this.op = 'update';
    this.writePayload = payload;
    return this;
  }

  delete(): this {
    this.op = 'delete';
    return this;
  }

  eq(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    if (val === null || val === undefined) {
      this.filters.push({ sql: `"${col}" IS NULL`, params: [] });
    } else {
      this.filters.push({ sql: `"${col}" = ?`, params: [coerceFilterScalar(col, val)] });
    }
    return this;
  }

  neq(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    if (val === null || val === undefined) {
      this.filters.push({ sql: `"${col}" IS NOT NULL`, params: [] });
    } else {
      this.filters.push({
        sql: `("${col}" IS NULL OR "${col}" != ?)`,
        params: [coerceFilterScalar(col, val)],
      });
    }
    return this;
  }

  gt(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" > ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }

  gte(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" >= ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }

  lt(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" < ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }

  lte(col: string, val: unknown): this {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `"${col}" <= ?`, params: [coerceFilterScalar(col, val)] });
    return this;
  }

  ilike(col: string, pattern: string): this {
    assertValidCol(this.table, col);
    const str = String(pattern || '');
    if (!str.includes('%')) {
      this.filters.push({ sql: `LOWER(CAST("${col}" AS TEXT)) = LOWER(?)`, params: [str] });
    } else {
      this.filters.push({ sql: `LOWER(CAST("${col}" AS TEXT)) LIKE LOWER(?)`, params: [str] });
    }
    return this;
  }

  like(col: string, pattern: string): this {
    assertValidCol(this.table, col);
    this.filters.push({ sql: `CAST("${col}" AS TEXT) LIKE ?`, params: [String(pattern || '')] });
    return this;
  }

  in(col: string, values: unknown[]): this {
    assertValidCol(this.table, col);
    if (!Array.isArray(values) || values.length === 0) {
      this.filters.push({ sql: '1=0', params: [] });
      return this;
    }
    const placeholders = values.map(() => '?').join(', ');
    this.filters.push({
      sql: `"${col}" IN (${placeholders})`,
      params: values.map((v) => coerceFilterScalar(col, v)),
    });
    return this;
  }

  is(col: string, val: null | boolean): this {
    assertValidCol(this.table, col);
    if (val === null) {
      this.filters.push({ sql: `"${col}" IS NULL`, params: [] });
    } else if (val === true) {
      this.filters.push({ sql: `"${col}" = 1`, params: [] });
    } else {
      this.filters.push({ sql: `"${col}" = 0`, params: [] });
    }
    return this;
  }

  or(expr: string): this {
    const clauses = splitTopLevelCommas(expr);
    if (clauses.length === 0) return this;
    const params: Array<string | number | null> = [];
    const sqlParts = clauses.map((c) => parseOrClause(this.table, c, params));
    this.filters.push({ sql: `(${sqlParts.join(' OR ')})`, params });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }): this {
    assertValidCol(this.table, col);
    this.orders.push({ col, ascending: opts?.ascending !== false });
    return this;
  }

  limit(n: number): this {
    if (Number.isFinite(n) && n >= 0) {
      this.limitVal = Math.trunc(n);
    }
    return this;
  }

  single(): this {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private buildWhere(): { whereSql: string; params: Array<string | number | null> } {
    if (this.filters.length === 0) return { whereSql: '', params: [] };
    const params: Array<string | number | null> = [];
    const parts = this.filters.map((f) => {
      params.push(...f.params);
      return f.sql;
    });
    return { whereSql: ` WHERE ${parts.join(' AND ')}`, params };
  }

  private buildSelectList(): string {
    const raw = this.selectCols.trim();
    if (!raw || raw === '*') return '*';
    const cleaned = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s !== 'borders(*)' && !s.includes('('));
    if (cleaned.length === 0 || cleaned.includes('*')) return '*';
    return cleaned.map((c) => `"${assertValidCol(this.table, c)}"`).join(', ');
  }

  private attachJoins(rows: any[]): any[] {
    if (!this.joinsBorders || this.table !== 'player_borders' || rows.length === 0) return rows;
    const borderIds = Array.from(new Set(rows.map((r) => r.border_id).filter(Boolean)));
    if (borderIds.length === 0) return rows;
    const placeholders = borderIds.map(() => '?').join(', ');
    const borderRows = this.db
      .prepare(`SELECT * FROM borders WHERE id IN (${placeholders})`)
      .all(...borderIds) as any[];
    const borderMap = new Map(borderRows.map((b) => [b.id, normalizeRowFromDb('borders', b)]));
    return rows.map((r) => ({ ...r, borders: borderMap.get(r.border_id) || null }));
  }

  private finalizeRows(rows: any[]): QueryResult {
    const normalized = this.attachJoins(rows.map((r) => normalizeRowFromDb(this.table, r)));
    if (this.singleMode === 'single') {
      if (normalized.length === 0) {
        return { data: null, error: { message: 'Row not found', code: 'PGRST116' } };
      }
      return { data: normalized[0], error: null };
    }
    if (this.singleMode === 'maybeSingle') {
      return { data: normalized[0] ?? null, error: null };
    }
    return { data: normalized, error: null };
  }

  private prepareRowForWrite(input: Record<string, any>, isInsert: boolean): Record<string, any> {
    const allowed = TABLE_COLUMNS[this.table];
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(input || {})) {
      if (v === undefined || !allowed.has(k)) continue;
      clean[k] = coerceWriteValue(k, v);
    }
    if (isInsert) {
      const nowIso = new Date().toISOString();
      if (allowed.has('id') && !clean.id) {
        clean.id = crypto.randomUUID();
      }
      if (allowed.has('created_at') && !clean.created_at) {
        clean.created_at = nowIso;
      }
      if (this.table === 'giveaway_claims' && allowed.has('claimed_at') && !clean.claimed_at) {
        clean.claimed_at = nowIso;
      }
      if (this.table === 'players') {
        if (!clean.full_name && clean.name) clean.full_name = clean.name;
        if (!clean.name && clean.full_name) clean.name = clean.full_name;
      }
    } else if (this.table === 'players') {
      if (clean.name !== undefined && clean.full_name === undefined) {
        clean.full_name = clean.name;
      }
      if (allowed.has('updated_at')) {
        clean.updated_at = new Date().toISOString();
      }
    }
    return clean;
  }

  execute(): QueryResult {
    try {
      if (this.op === 'select') {
        const { whereSql, params } = this.buildWhere();
        if (this.selectHeadOnly && this.selectCountExact) {
          const cntRow = this.db
            .prepare(`SELECT COUNT(*) as cnt FROM "${this.table}"${whereSql}`)
            .get(...params) as { cnt: number };
          return { data: null, count: Number(cntRow?.cnt || 0), error: null };
        }
        const selectList = this.buildSelectList();
        let sql = `SELECT ${selectList} FROM "${this.table}"${whereSql}`;
        if (this.orders.length > 0) {
          sql +=
            ' ORDER BY ' +
            this.orders.map((o) => `"${o.col}" ${o.ascending ? 'ASC' : 'DESC'}`).join(', ');
        }
        if (this.limitVal !== null) {
          sql += ` LIMIT ${this.limitVal}`;
        }
        const rows = this.db.prepare(sql).all(...params) as any[];
        const result = this.finalizeRows(rows);
        if (this.selectCountExact) {
          result.count = rows.length;
        }
        return result;
      }

      if (this.op === 'insert') {
        const list = Array.isArray(this.writePayload)
          ? this.writePayload
          : this.writePayload
            ? [this.writePayload]
            : [];
        if (list.length === 0) {
          return this.singleMode === 'none' ? { data: [], error: null } : { data: null, error: null };
        }
        const insertedRows: any[] = [];
        for (const item of list) {
          const clean = this.prepareRowForWrite(item, true);
          const cols = Object.keys(clean);
          const placeholders = cols.map(() => '?').join(', ');
          const sql = `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders}) RETURNING *`;
          const row = this.db.prepare(sql).get(...cols.map((c) => clean[c])) as any;
          if (row) insertedRows.push(row);
        }
        if (this.table === 'players') syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(insertedRows);
      }

      if (this.op === 'upsert') {
        const list = Array.isArray(this.writePayload)
          ? this.writePayload
          : this.writePayload
            ? [this.writePayload]
            : [];
        if (list.length === 0) {
          return this.singleMode === 'none' ? { data: [], error: null } : { data: null, error: null };
        }
        const conflictCols = this.upsertOnConflict
          .split(',')
          .map((s) => assertValidCol(this.table, s.trim()))
          .filter(Boolean);
        const upsertedRows: any[] = [];
        for (const item of list) {
          const hadExplicitId = item && item.id !== undefined && item.id !== null;
          const clean = this.prepareRowForWrite(item, true);
          const cols = Object.keys(clean);
          const placeholders = cols.map(() => '?').join(', ');
          const updateCols = cols.filter(
            (c) =>
              !conflictCols.includes(c) &&
              c !== 'created_at' &&
              (c !== 'id' || hadExplicitId)
          );
          const conflictTarget = conflictCols.map((c) => `"${c}"`).join(', ');
          const updateClause =
            updateCols.length > 0
              ? updateCols.map((c) => `"${c}" = excluded."${c}"`).join(', ')
              : `"${conflictCols[0]}" = excluded."${conflictCols[0]}"`;
          const sql = `INSERT INTO "${this.table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${placeholders}) ON CONFLICT(${conflictTarget}) DO UPDATE SET ${updateClause} RETURNING *`;
          const row = this.db.prepare(sql).get(...cols.map((c) => clean[c])) as any;
          if (row) upsertedRows.push(row);
        }
        if (this.table === 'players') syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(upsertedRows);
      }

      if (this.op === 'update') {
        const clean = this.prepareRowForWrite((this.writePayload as Record<string, any>) || {}, false);
        const cols = Object.keys(clean);
        if (cols.length === 0) {
          return this.finalizeRows([]);
        }
        const { whereSql, params } = this.buildWhere();
        const setSql = cols.map((c) => `"${c}" = ?`).join(', ');
        const sql = `UPDATE "${this.table}" SET ${setSql}${whereSql} RETURNING *`;
        const rows = this.db
          .prepare(sql)
          .all(...cols.map((c) => clean[c]), ...params) as any[];
        if (this.table === 'players') syncActivePlayerUsernamesToAssets(this.db);
        return this.finalizeRows(rows);
      }

      if (this.op === 'delete') {
        const { whereSql, params } = this.buildWhere();
        const sql = `DELETE FROM "${this.table}"${whereSql} RETURNING *`;
        const rows = this.db.prepare(sql).all(...params) as any[];
        return this.finalizeRows(rows);
      }

      return { data: [], error: null };
    } catch (err: any) {
      return {
        data: null,
        error: {
          message: err?.message || 'SQLite query failed',
          code: err?.code || 'SQLITE_ERROR',
        },
      };
    }
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => this.execute())
      .then(onfulfilled as any, onrejected as any);
  }
}

export function createSqliteCompatClient(): SupabaseClient {
  const db = getSqliteDb();

  const compat: any = {
    from(table: string) {
      return new SqliteQueryBuilder(db, table);
    },
    storage: {
      from(_bucket: string) {
        return {
          async upload(filePath: string, buffer: Buffer, opts?: { contentType?: string }) {
            try {
              const safeName = path.basename(filePath);
              fs.mkdirSync(UPLOADS_DIR, { recursive: true });
              const target = path.resolve(UPLOADS_DIR, safeName);
              if (!target.startsWith(UPLOADS_DIR + path.sep)) {
                return { data: null, error: { message: 'Invalid path' } };
              }
              fs.writeFileSync(target, buffer);
              if (IS_SERVERLESS) {
                const b64 = `data:${opts?.contentType || 'application/octet-stream'};base64,${buffer.toString('base64')}`;
                db.prepare(
                  'INSERT OR REPLACE INTO media (id, filename, mime_type, data_base64, url, created_at) VALUES (?, ?, ?, ?, ?, ?)'
                ).run(
                  safeName,
                  safeName,
                  opts?.contentType || 'application/octet-stream',
                  b64,
                  `/uploads/${safeName}`,
                  new Date().toISOString()
                );
              }
              return { data: { path: safeName }, error: null };
            } catch (err: any) {
              return { data: null, error: { message: err?.message || 'Storage write failed' } };
            }
          },
          getPublicUrl(filePath: string) {
            const safeName = path.basename(filePath);
            return { data: { publicUrl: `/uploads/${safeName}` } };
          },
        };
      },
    },
    channel(_name: string) {
      const ch: any = {
        on() {
          return ch;
        },
        subscribe() {
          return ch;
        },
      };
      return ch;
    },
    removeChannel() {
      return Promise.resolve('ok');
    },
  };

  return compat as SupabaseClient;
}

const MIGRATION_TABLES_ORDER = [
  'borders',
  'players',
  'profiles',
  'player_borders',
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
];

const HEAVY_MEDIA_TABLES = new Set(['posts', 'stories', 'players', 'profiles', 'messages', 'media']);

export type SupabaseSyncResult = {
  ran: boolean;
  configured: boolean;
  complete: boolean;
  totalImported: number;
  tables: Record<string, number>;
  errors: string[];
};

let migrationInFlight: Promise<SupabaseSyncResult> | null = null;

export async function migrateFromSupabaseIfConfigured(force = false): Promise<SupabaseSyncResult> {
  if (migrationInFlight) return migrationInFlight;

  migrationInFlight = (async (): Promise<SupabaseSyncResult> => {
    const db = getSqliteDb();
    const syncStatus = db
      .prepare('SELECT value FROM app_meta WHERE key = ?')
      .get('supabase_full_sync_v2') as { value: string } | undefined;

    if (!force && syncStatus?.value === 'complete') {
      return { ran: false, configured: true, complete: true, totalImported: 0, tables: {}, errors: [] };
    }

    const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const key = (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
    ).trim();

    if (!url || !key) {
      return { ran: false, configured: false, complete: false, totalImported: 0, tables: {}, errors: [] };
    }

    const legacySb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const compat = createSqliteCompatClient();
    let totalImported = 0;
    const tables: Record<string, number> = {};
    const errors: string[] = [];

    try {
      for (const table of MIGRATION_TABLES_ORDER) {
        const pageSize = HEAVY_MEDIA_TABLES.has(table) ? 35 : 250;
        const conflictCol =
          table === 'player_borders'
            ? 'player_id,border_id'
            : table === 'follows'
              ? 'follower_id,following_id'
              : table === 'blocks'
                ? 'blocker_id,blocked_id'
                : table === 'post_likes' || table === 'post_views'
                  ? 'post_id,player_id'
                  : table === 'comment_likes'
                    ? 'comment_id,player_id'
                    : table === 'group_members'
                      ? 'group_id,player_id'
                      : table === 'story_views' || table === 'story_reacts'
                        ? 'story_id,player_id'
                        : table === 'giveaway_claims'
                          ? 'giveaway_id,user_id'
                          : 'id';

        let offset = 0;
        let tableCount = 0;
        let tableFailed = false;

        while (offset < 25_000) {
          let pageData: any[] | null = null;
          let lastErrMsg = '';

          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await Promise.race([
                legacySb
                  .from(table)
                  .select('*')
                  .order('created_at', { ascending: true })
                  .range(offset, offset + pageSize - 1),
                new Promise<{ data: null; error: { message: string } }>((resolve) =>
                  setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 25_000)
                ),
              ]);
              if (res.error) {
                lastErrMsg = res.error.message || 'query error';
                // Retry without order if created_at column missing
                if (/created_at/i.test(lastErrMsg)) {
                  const fallbackRes = await Promise.race([
                    legacySb.from(table).select('*').range(offset, offset + pageSize - 1),
                    new Promise<{ data: null; error: { message: string } }>((resolve) =>
                      setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 25_000)
                    ),
                  ]);
                  if (!fallbackRes.error && Array.isArray(fallbackRes.data)) {
                    pageData = fallbackRes.data;
                    break;
                  }
                  lastErrMsg = fallbackRes.error?.message || lastErrMsg;
                }
              } else if (Array.isArray(res.data)) {
                pageData = res.data;
                break;
              }
            } catch (e: any) {
              lastErrMsg = e?.message || String(e);
            }
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          }

          if (!pageData) {
            // Skip optional tables that simply don't exist in legacy schema
            if (/does not exist|relation .* not found|Could not find the table/i.test(lastErrMsg)) {
              break;
            }
            tableFailed = true;
            errors.push(`${table}@${offset}: ${lastErrMsg || 'unknown error'}`);
            break;
          }

          if (pageData.length === 0) break;

          await compat.from(table).upsert(pageData, { onConflict: conflictCol });
          tableCount += pageData.length;
          totalImported += pageData.length;

          if (pageData.length < pageSize) break;
          offset += pageSize;
        }

        if (tableCount > 0 || !tableFailed) {
          tables[table] = tableCount;
        }
      }

      syncActivePlayerUsernamesToAssets(db);
      checkpointSqliteDb('TRUNCATE');
      const complete = errors.length === 0;
      db.prepare(
        'INSERT OR REPLACE INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)'
      ).run(
        'supabase_full_sync_v2',
        complete ? 'complete' : `partial:${errors.length}`,
        new Date().toISOString()
      );
      db.prepare(
        'INSERT OR REPLACE INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)'
      ).run('supabase_migrated_v1', String(totalImported), new Date().toISOString());

      if (totalImported > 0) {
        console.log(`[db] Synced ${totalImported} records from Supabase into SQLite (complete=${complete}).`);
      }
      return { ran: true, configured: true, complete, totalImported, tables, errors };
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.warn('[db] Supabase legacy import warning:', msg);
      return { ran: true, configured: true, complete: false, totalImported, tables, errors: [...errors, msg] };
    }
  })();

  try {
    return await migrationInFlight;
  } finally {
    migrationInFlight = null;
  }
}

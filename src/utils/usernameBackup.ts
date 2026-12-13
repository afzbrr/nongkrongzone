import type { Player, UsernameAssetListing } from '../types';
import { api } from '../services/api';

export interface BackupUsernameEntry {
  username: string;
  is_listed: boolean;
  price_idr: number;
  is_primary_active: boolean;
  sort_order?: number;
}

export interface AccountBackupSnapshot {
  id: string;
  auth_mode: 'web' | 'telegram';
  telegram_id?: number | null;
  name: string;
  username: string;
  bio: string;
  avatar_url: string | null;
  follows_owner: boolean;
  collectible_usernames: string[];
  updated_at: string;
}

export interface BackupScopeOptions {
  isOwner?: boolean;
  telegramId?: number | null;
  fallbackHandles?: string[] | null;
}

const OWNER_CANONICAL_ID = '7c9a08e0-e0b1-42d1-ab74-cd87a431107b';
const OWNER_TELEGRAM_ID = 6189849073;
const STORAGE_PREFIX = 'nz_my_usernames_v1_';
const DELETED_PREFIX = 'nz_deleted_usernames_v1_';
const ACCOUNT_BACKUP_PREFIX = 'nz_account_backup_v1_';
const ACTIVE_WEB_ACCOUNT_KEY = 'nz_active_web_account_v1';
const IDB_NAME = 'nongkrong_zone_backup_v1';
const IDB_STORE = 'kv';

const inFlightRecoveries = new Map<string, Promise<UsernameAssetListing[]>>();

function normalizeHandle(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .toLowerCase()
    .slice(0, 30);
  if (!cleaned || cleaned === '-' || cleaned === 'guest' || /^tg_\d+$/.test(cleaned)) {
    return '';
  }
  return cleaned.length >= 3 ? cleaned : '';
}

function getCandidateIds(playerId: string, options?: BackupScopeOptions): string[] {
  const ids = new Set<string>([playerId]);
  const isOwnerScope = Boolean(
    options?.isOwner ||
      Number(options?.telegramId || 0) === OWNER_TELEGRAM_ID ||
      playerId === OWNER_CANONICAL_ID ||
      playerId === 'owner-tg-6189849073' ||
      playerId === `tg_${OWNER_TELEGRAM_ID}`
  );
  if (isOwnerScope) {
    ids.add(OWNER_CANONICAL_ID);
    ids.add('owner-tg-6189849073');
    ids.add(`tg_${OWNER_TELEGRAM_ID}`);
  } else if (options?.telegramId && Number(options.telegramId) > 0) {
    ids.add(`tg_${Number(options.telegramId)}`);
  }
  return Array.from(ids);
}

function getBackupKey(playerId: string): string {
  return `${STORAGE_PREFIX}${playerId}`;
}

function getDeletedKey(playerId: string): string {
  return `${DELETED_PREFIX}${playerId}`;
}

function parseEntryArray(rawVal: unknown): BackupUsernameEntry[] {
  const arr = Array.isArray(rawVal) ? rawVal : [];
  const byHandle = new Map<string, BackupUsernameEntry>();
  for (const item of arr) {
    const clean = normalizeHandle(typeof item === 'string' ? item : item?.username);
    if (!clean) continue;
    const prev = byHandle.get(clean);
    const isListed = typeof item === 'object' && item !== null ? Boolean(item.is_listed) : false;
    const priceIdr =
      typeof item === 'object' && item !== null ? Math.max(0, Math.floor(Number(item.price_idr || 0))) : 0;
    const isPrimary =
      typeof item === 'object' && item !== null ? Boolean(item.is_primary_active) : false;
    const sortOrderRaw =
      typeof item === 'object' && item !== null && Number.isFinite(Number(item.sort_order))
        ? Math.max(0, Math.floor(Number(item.sort_order)))
        : 0;
    byHandle.set(clean, {
      username: clean,
      is_listed: isListed || Boolean(prev?.is_listed),
      price_idr: Math.max(priceIdr, prev?.price_idr || 0),
      is_primary_active: isPrimary || Boolean(prev?.is_primary_active),
      ...(sortOrderRaw > 0
        ? { sort_order: sortOrderRaw }
        : prev?.sort_order
          ? { sort_order: prev.sort_order }
          : {}),
    });
  }
  return Array.from(byHandle.values());
}

function openBackupIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const done = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(db);
    };
    const timer = window.setTimeout(() => done(null), 900);
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => done(req.result);
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
    } catch {
      done(null);
    }
  });
}

async function idbGet<T = unknown>(key: string): Promise<T | null> {
  const db = await openBackupIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    let settled = false;
    const done = (val: T | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(val);
    };
    const timer = window.setTimeout(() => done(null), 900);
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => done((req.result as T) ?? null);
      req.onerror = () => done(null);
      tx.onabort = () => done(null);
      tx.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openBackupIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve();
    };
    const timer = window.setTimeout(done, 900);
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = done;
      tx.onerror = done;
      tx.onabort = done;
    } catch {
      done();
    }
  });
}

function readDeletedTombstones(playerId: string, options?: BackupScopeOptions): Set<string> {
  const deleted = new Set<string>();
  if (typeof localStorage === 'undefined') return deleted;
  for (const cid of getCandidateIds(playerId, options)) {
    try {
      const raw = localStorage.getItem(getDeletedKey(cid));
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const h of parsed) {
          const clean = normalizeHandle(h);
          if (clean) deleted.add(clean);
        }
      }
    } catch {
      // ignore
    }
  }
  return deleted;
}

function writeDeletedTombstones(playerId: string, set: Set<string>, options?: BackupScopeOptions): void {
  if (typeof localStorage === 'undefined') return;
  const arr = Array.from(set);
  for (const cid of getCandidateIds(playerId, options)) {
    try {
      localStorage.setItem(getDeletedKey(cid), JSON.stringify(arr));
    } catch {
      // ignore quota errors
    }
    void idbSet(getDeletedKey(cid), arr);
  }
}

export function readBackupUsernames(
  playerId?: string | null,
  options?: BackupScopeOptions
): BackupUsernameEntry[] {
  if (!playerId || typeof localStorage === 'undefined') return [];
  const merged = new Map<string, BackupUsernameEntry>();
  const deleted = readDeletedTombstones(playerId, options);

  for (const cid of getCandidateIds(playerId, options)) {
    try {
      const raw = localStorage.getItem(getBackupKey(cid));
      if (raw) {
        for (const entry of parseEntryArray(JSON.parse(raw))) {
          if (deleted.has(entry.username)) continue;
          const prev = merged.get(entry.username);
          merged.set(entry.username, {
            username: entry.username,
            is_listed: entry.is_listed || Boolean(prev?.is_listed),
            price_idr: Math.max(entry.price_idr, prev?.price_idr || 0),
            is_primary_active: entry.is_primary_active || Boolean(prev?.is_primary_active),
          });
        }
      }
    } catch {
      // ignore parse errors
    }

    const snap = readAccountBackupSnapshot(cid);
    if (snap && Array.isArray(snap.collectible_usernames)) {
      for (const rawH of [snap.username, ...snap.collectible_usernames]) {
        const clean = normalizeHandle(rawH);
        if (!clean || deleted.has(clean)) continue;
        if (!merged.has(clean)) {
          merged.set(clean, {
            username: clean,
            is_listed: false,
            price_idr: 0,
            is_primary_active: clean === normalizeHandle(snap.username),
          });
        }
      }
    }
  }

  for (const rawH of options?.fallbackHandles || []) {
    const clean = normalizeHandle(rawH);
    if (!clean || deleted.has(clean)) continue;
    if (!merged.has(clean)) {
      merged.set(clean, {
        username: clean,
        is_listed: false,
        price_idr: 0,
        is_primary_active: false,
      });
    }
  }

  return Array.from(merged.values());
}

async function readIdbBackupUsernames(
  playerId: string,
  options?: BackupScopeOptions
): Promise<BackupUsernameEntry[]> {
  const merged = new Map<string, BackupUsernameEntry>();
  const deleted = readDeletedTombstones(playerId, options);
  for (const cid of getCandidateIds(playerId, options)) {
    const raw = await idbGet<unknown>(getBackupKey(cid));
    if (raw) {
      for (const entry of parseEntryArray(raw)) {
        if (deleted.has(entry.username)) continue;
        const prev = merged.get(entry.username);
        merged.set(entry.username, {
          username: entry.username,
          is_listed: entry.is_listed || Boolean(prev?.is_listed),
          price_idr: Math.max(entry.price_idr, prev?.price_idr || 0),
          is_primary_active: entry.is_primary_active || Boolean(prev?.is_primary_active),
        });
      }
    }
    const idbDeleted = await idbGet<unknown>(getDeletedKey(cid));
    if (Array.isArray(idbDeleted)) {
      for (const h of idbDeleted) {
        const clean = normalizeHandle(h);
        if (clean) merged.delete(clean);
      }
    }
  }
  return Array.from(merged.values());
}

export function saveBackupUsernames(
  playerId: string | undefined | null,
  list: Array<UsernameAssetListing | BackupUsernameEntry>,
  options?: BackupScopeOptions & { replaceExplicitly?: boolean }
): void {
  if (!playerId || typeof localStorage === 'undefined') return;
  try {
    const incoming = parseEntryArray(list);
    const deleted = readDeletedTombstones(playerId, options);
    // Any handle explicitly returned by server/added now is active, not deleted
    let deletedChanged = false;
    for (const item of incoming) {
      if (deleted.delete(item.username)) {
        deletedChanged = true;
      }
    }
    if (deletedChanged || incoming.length > 0) {
      writeDeletedTombstones(playerId, deleted, options);
    }

    let finalEntries: BackupUsernameEntry[];
    if (options?.replaceExplicitly) {
      finalEntries = incoming;
    } else {
      // Preserve incoming authoritative order first, then append any non-deleted local-only handles
      const existing = readBackupUsernames(playerId, options);
      const existingMap = new Map<string, BackupUsernameEntry>();
      for (const e of existing) {
        if (!deleted.has(e.username)) existingMap.set(e.username, e);
      }
      const hasPrimaryIncoming = incoming.some((i) => i.is_primary_active);
      const orderedMap = new Map<string, BackupUsernameEntry>();
      for (const item of incoming) {
        const prev = existingMap.get(item.username);
        orderedMap.set(item.username, {
          username: item.username,
          is_listed: item.is_listed,
          price_idr: item.price_idr,
          is_primary_active: hasPrimaryIncoming ? item.is_primary_active : Boolean(prev?.is_primary_active),
          ...(item.sort_order ? { sort_order: item.sort_order } : prev?.sort_order ? { sort_order: prev.sort_order } : {}),
        });
      }
      for (const [k, v] of existingMap.entries()) {
        if (!orderedMap.has(k) && !deleted.has(k)) {
          orderedMap.set(k, {
            ...v,
            is_primary_active: hasPrimaryIncoming ? false : v.is_primary_active,
          });
        }
      }
      finalEntries = Array.from(orderedMap.values());
    }

    for (const cid of getCandidateIds(playerId, options)) {
      localStorage.setItem(getBackupKey(cid), JSON.stringify(finalEntries));
      void idbSet(getBackupKey(cid), finalEntries);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function markBackupUsernameAdded(
  playerId: string | undefined | null,
  entry: { username: string; is_listed?: boolean; price_idr?: number; is_primary_active?: boolean; sort_order?: number },
  options?: BackupScopeOptions
): void {
  if (!playerId) return;
  const clean = normalizeHandle(entry.username);
  if (!clean) return;
  const deleted = readDeletedTombstones(playerId, options);
  if (deleted.delete(clean)) {
    writeDeletedTombstones(playerId, deleted, options);
  }
  const existing = readBackupUsernames(playerId, options);
  const map = new Map<string, BackupUsernameEntry>(existing.map((e) => [e.username, e]));
  if (entry.is_primary_active) {
    for (const [k, v] of map.entries()) {
      map.set(k, { ...v, is_primary_active: false });
    }
  }
  const prev = map.get(clean);
  map.set(clean, {
    username: clean,
    is_listed: entry.is_listed !== undefined ? Boolean(entry.is_listed) : Boolean(prev?.is_listed),
    price_idr: entry.price_idr !== undefined ? Math.max(0, Math.floor(entry.price_idr)) : prev?.price_idr || 0,
    is_primary_active:
      entry.is_primary_active !== undefined ? Boolean(entry.is_primary_active) : Boolean(prev?.is_primary_active),
    ...(entry.sort_order
      ? { sort_order: entry.sort_order }
      : prev?.sort_order
        ? { sort_order: prev.sort_order }
        : {}),
  });
  saveBackupUsernames(playerId, Array.from(map.values()), options);
}

export function removeBackupUsername(
  playerId: string | undefined | null,
  username: string,
  options?: BackupScopeOptions
): void {
  if (!playerId || !username || typeof localStorage === 'undefined') return;
  const clean = normalizeHandle(username);
  if (!clean) return;
  try {
    const deleted = readDeletedTombstones(playerId, options);
    deleted.add(clean);
    writeDeletedTombstones(playerId, deleted, options);

    const existing = readBackupUsernames(playerId, options);
    const filtered = existing.filter((entry) => entry.username !== clean);
    for (const cid of getCandidateIds(playerId, options)) {
      localStorage.setItem(getBackupKey(cid), JSON.stringify(filtered));
      void idbSet(getBackupKey(cid), filtered);
      const snap = readAccountBackupSnapshot(cid);
      if (snap) {
        const nextSnap: AccountBackupSnapshot = {
          ...snap,
          collectible_usernames: (snap.collectible_usernames || []).filter(
            (u) => normalizeHandle(u) !== clean
          ),
          updated_at: new Date().toISOString(),
        };
        localStorage.setItem(`${ACCOUNT_BACKUP_PREFIX}${cid}`, JSON.stringify(nextSnap));
      }
    }
  } catch {
    // ignore storage quota errors
  }
}

export function collectCollectibleHandles(
  activeUsername: string | undefined | null,
  assets: Array<{ username: string }>
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw?: string | null) => {
    const clean = normalizeHandle(raw);
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  push(activeUsername);
  for (const a of assets || []) push(a.username);
  return out;
}

export function saveAccountBackupSnapshot(player: Player | null | undefined): void {
  if (!player?.id || player.is_guest || typeof localStorage === 'undefined') return;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(player.id))) {
    return;
  }
  const cleanUsername = normalizeHandle(player.username);
  if (!cleanUsername) return;

  const opts: BackupScopeOptions = {
    isOwner: Boolean(player.is_owner),
    telegramId: player.telegram_id,
    fallbackHandles: player.collectible_usernames,
  };
  const existingHandles = readBackupUsernames(player.id, opts);
  const collectibleSet = new Set<string>([cleanUsername]);
  for (const cu of player.collectible_usernames || []) {
    const c = normalizeHandle(cu);
    if (c) collectibleSet.add(c);
  }
  for (const b of existingHandles) {
    if (b.username) collectibleSet.add(b.username);
  }

  const snapshot: AccountBackupSnapshot = {
    id: player.id,
    auth_mode: player.auth_mode === 'web' || !player.telegram_id ? 'web' : 'telegram',
    telegram_id: player.telegram_id ?? null,
    name: String(player.full_name || player.name || cleanUsername).slice(0, 20),
    username: cleanUsername,
    bio: String(player.bio || ''),
    avatar_url: player.avatar_url || null,
    follows_owner: Boolean(player.follows_owner),
    collectible_usernames: Array.from(collectibleSet),
    updated_at: new Date().toISOString(),
  };

  try {
    localStorage.setItem(`${ACCOUNT_BACKUP_PREFIX}${player.id}`, JSON.stringify(snapshot));
    void idbSet(`${ACCOUNT_BACKUP_PREFIX}${player.id}`, snapshot);
    if (snapshot.auth_mode === 'web') {
      localStorage.setItem(ACTIVE_WEB_ACCOUNT_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readAccountBackupSnapshot(playerId?: string | null): AccountBackupSnapshot | null {
  if (!playerId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${ACCOUNT_BACKUP_PREFIX}${playerId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.username) return null;
    return parsed as AccountBackupSnapshot;
  } catch {
    return null;
  }
}

export function readActiveWebAccountBackup(): AccountBackupSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_WEB_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.username) return null;
    return parsed as AccountBackupSnapshot;
  } catch {
    return null;
  }
}

export function clearActiveWebAccountBackup(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_WEB_ACCOUNT_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function syncAndRecoverMyUsernames(
  playerId: string | undefined | null,
  serverList: UsernameAssetListing[],
  options?: BackupScopeOptions
): Promise<UsernameAssetListing[]> {
  if (!playerId) return Array.isArray(serverList) ? serverList : [];

  const existingPromise = inFlightRecoveries.get(playerId);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<UsernameAssetListing[]> => {
    const currentList = Array.isArray(serverList) ? serverList : [];
    const localBackup = readBackupUsernames(playerId, options);
    const idbBackup = await readIdbBackupUsernames(playerId, options).catch(() => []);

    // Merge localStorage + IndexedDB + fallbackHandles (excluding explicit deletes)
    const deleted = readDeletedTombstones(playerId, options);
    const serverMap = new Map<string, UsernameAssetListing>();
    let deletedUpdated = false;
    for (const item of currentList) {
      const clean = normalizeHandle(item.username);
      if (clean) {
        if (deleted.delete(clean)) {
          deletedUpdated = true;
        }
        serverMap.set(clean, item);
      }
    }
    if (deletedUpdated) {
      writeDeletedTombstones(playerId, deleted, options);
    }

    const mergedBackupMap = new Map<string, BackupUsernameEntry>();
    for (const entry of [...localBackup, ...idbBackup]) {
      if (deleted.has(entry.username)) continue;
      const prev = mergedBackupMap.get(entry.username);
      mergedBackupMap.set(entry.username, {
        username: entry.username,
        is_listed: entry.is_listed || Boolean(prev?.is_listed),
        price_idr: Math.max(entry.price_idr, prev?.price_idr || 0),
        is_primary_active: entry.is_primary_active || Boolean(prev?.is_primary_active),
        ...(entry.sort_order || prev?.sort_order
          ? { sort_order: entry.sort_order || prev?.sort_order }
          : {}),
      });
    }

    const missing = Array.from(mergedBackupMap.values()).filter((b) => !serverMap.has(b.username));
    const backedUpPrimary =
      Array.from(mergedBackupMap.values()).find((b) => b.is_primary_active)?.username || null;

    if (missing.length > 0) {
      try {
        const res = await Promise.race([
          api.bulkRestoreUsernames({
            items: missing,
            restorePrimary: Boolean(backedUpPrimary),
            restoreListingState: true,
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 5500)),
        ]);
        const freshList =
          res && Array.isArray(res.myUsernames) && res.myUsernames.length > 0 ? res.myUsernames : currentList;
        // Merge safely without wiping any handles that weren't explicitly deleted
        saveBackupUsernames(playerId, freshList, options);
        return freshList;
      } catch {
        // CRITICAL: Never overwrite localStorage/IndexedDB with smaller currentList if recovery failed!
        return currentList;
      }
    }

    saveBackupUsernames(playerId, currentList, options);
    return currentList;
  })();

  inFlightRecoveries.set(playerId, run);
  try {
    return await run;
  } finally {
    inFlightRecoveries.delete(playerId);
  }
}

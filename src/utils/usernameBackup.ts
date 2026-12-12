import type { UsernameAssetListing } from '../types';
import { api } from '../services/api';

interface BackupUsernameEntry {
  username: string;
  is_listed: boolean;
  price_idr: number;
  is_primary_active: boolean;
}

const STORAGE_PREFIX = 'nz_my_usernames_v1_';
const restoredThisSession = new Set<string>();

function getBackupKey(playerId: string): string {
  return `${STORAGE_PREFIX}${playerId}`;
}

export function readBackupUsernames(playerId?: string | null): BackupUsernameEntry[] {
  if (!playerId || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getBackupKey(playerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.username === 'string' && item.username.trim().length >= 3)
      .map((item) => ({
        username: String(item.username).trim().replace(/^@+/, '').toLowerCase(),
        is_listed: Boolean(item.is_listed),
        price_idr: Math.max(0, Math.floor(Number(item.price_idr || 0))),
        is_primary_active: Boolean(item.is_primary_active),
      }));
  } catch {
    return [];
  }
}

export function saveBackupUsernames(playerId: string | undefined | null, list: UsernameAssetListing[]): void {
  if (!playerId || typeof localStorage === 'undefined') return;
  try {
    const entries: BackupUsernameEntry[] = (Array.isArray(list) ? list : [])
      .filter((item) => item && typeof item.username === 'string' && item.username.trim().length >= 3)
      .map((item) => ({
        username: item.username.trim().replace(/^@+/, '').toLowerCase(),
        is_listed: Boolean(item.is_listed),
        price_idr: Math.max(0, Math.floor(Number(item.price_idr || 0))),
        is_primary_active: Boolean(item.is_primary_active),
      }));
    localStorage.setItem(getBackupKey(playerId), JSON.stringify(entries));
  } catch {
    // ignore storage quota errors
  }
}

export function removeBackupUsername(playerId: string | undefined | null, username: string): void {
  if (!playerId || !username || typeof localStorage === 'undefined') return;
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return;
  try {
    const existing = readBackupUsernames(playerId);
    const filtered = existing.filter((entry) => entry.username.toLowerCase() !== clean);
    localStorage.setItem(getBackupKey(playerId), JSON.stringify(filtered));
  } catch {
    // ignore storage quota errors
  }
}

export async function syncAndRecoverMyUsernames(
  playerId: string | undefined | null,
  serverList: UsernameAssetListing[]
): Promise<UsernameAssetListing[]> {
  if (!playerId) return serverList;

  const currentList = Array.isArray(serverList) ? serverList : [];
  const backup = readBackupUsernames(playerId);

  // Only attempt recovery once per session when the server clearly restarted from a minimal snapshot
  // (<= 1 active username) while the local browser still remembers multiple saved usernames.
  if (
    !restoredThisSession.has(playerId) &&
    currentList.length <= 1 &&
    backup.length > currentList.length
  ) {
    restoredThisSession.add(playerId);
    const existingSet = new Set(currentList.map((u) => u.username.toLowerCase()));
    const missing = backup.filter((b) => !existingSet.has(b.username.toLowerCase()));
    let restoredAny = false;

    for (const item of missing) {
      try {
        if (item.is_listed && item.price_idr >= 1000) {
          await api.listUsernameForSale({
            username: item.username,
            price_idr: item.price_idr,
          });
        } else {
          await api.addUsername({
            username: item.username,
            equip: false,
          });
        }
        restoredAny = true;
      } catch {
        // Ignore if handle was already claimed by someone else
      }
    }

    if (restoredAny) {
      try {
        const fresh = await api.getUsernameMarket();
        const freshList = Array.isArray(fresh.myUsernames) ? fresh.myUsernames : currentList;
        saveBackupUsernames(playerId, freshList);
        return freshList;
      } catch {
        // Fall through
      }
    }
  } else {
    restoredThisSession.add(playerId);
  }

  saveBackupUsernames(playerId, currentList);
  return currentList;
}

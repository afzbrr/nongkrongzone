import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Player } from '../types';
import { api } from '../services/api';

interface KnownUsersContextValue {
  knownUsernames: string[];
  hasUsername: (username: string) => boolean;
  resolveCanonicalUsername: (username: string) => string | null;
  registerPlayers: (players: Array<Partial<Player> | null | undefined>) => void;
  registerUsernames: (usernames: Array<string | null | undefined>) => void;
  refreshUsernames: () => Promise<void>;
}

const DEFAULT_VALUE: KnownUsersContextValue = {
  knownUsernames: [],
  hasUsername: () => false,
  resolveCanonicalUsername: () => null,
  registerPlayers: () => {},
  registerUsernames: () => {},
  refreshUsernames: async () => {},
};

const KnownUsersContext = createContext<KnownUsersContextValue>(DEFAULT_VALUE);

function isValidUsernameToken(raw?: string | null): string | null {
  const clean = String(raw || '').trim().replace(/^@/, '');
  if (!clean || clean === '-' || clean.length > 64) return null;
  const lower = clean.toLowerCase();
  if (['user', 'guest', 'anonymous', 'anonim'].includes(lower)) return null;
  return clean;
}

export const KnownUsersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mapState, setMapState] = useState<Map<string, string>>(() => new Map());
  const mountedRef = useRef(true);

  const registerUsernames = useCallback((usernames: Array<string | null | undefined>) => {
    if (!Array.isArray(usernames) || usernames.length === 0) return;
    setMapState((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const raw of usernames) {
        const clean = isValidUsernameToken(raw);
        if (!clean) continue;
        const lower = clean.toLowerCase();
        if (next.get(lower) !== clean) {
          next.set(lower, clean);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const registerPlayers = useCallback(
    (players: Array<Partial<Player> | null | undefined>) => {
      if (!Array.isArray(players) || players.length === 0) return;
      const list: string[] = [];
      for (const p of players) {
        if (!p || p.is_guest || p.is_banned) continue;
        if (p.username) list.push(p.username);
        if (Array.isArray(p.collectible_usernames)) {
          for (const cu of p.collectible_usernames) {
            if (cu) list.push(cu);
          }
        }
      }
      if (list.length > 0) registerUsernames(list);
    },
    [registerUsernames]
  );

  const refreshUsernames = useCallback(async () => {
    try {
      const res = await api.getPlayerUsernames();
      if (mountedRef.current && Array.isArray(res?.usernames)) {
        registerUsernames(res.usernames);
      }
    } catch {
      // Ignore silent background sync errors
    }
  }, [registerUsernames]);

  useEffect(() => {
    mountedRef.current = true;
    refreshUsernames();
    const interval = setInterval(() => {
      refreshUsernames();
    }, 60000);
    return () => {
      mountedRef.current = false;
      clearInterval(interval);
    };
  }, [refreshUsernames]);

  const resolveCanonicalUsername = useCallback(
    (username: string): string | null => {
      const clean = String(username || '').trim().replace(/^@/, '').toLowerCase();
      if (!clean) return null;
      return mapState.get(clean) || null;
    },
    [mapState]
  );

  const hasUsername = useCallback(
    (username: string): boolean => Boolean(resolveCanonicalUsername(username)),
    [resolveCanonicalUsername]
  );

  const knownUsernames = useMemo(() => Array.from(mapState.values()), [mapState]);

  const value = useMemo<KnownUsersContextValue>(
    () => ({
      knownUsernames,
      hasUsername,
      resolveCanonicalUsername,
      registerPlayers,
      registerUsernames,
      refreshUsernames,
    }),
    [knownUsernames, hasUsername, resolveCanonicalUsername, registerPlayers, registerUsernames, refreshUsernames]
  );

  return <KnownUsersContext.Provider value={value}>{children}</KnownUsersContext.Provider>;
};

export function useKnownUsers(): KnownUsersContextValue {
  return useContext(KnownUsersContext);
}

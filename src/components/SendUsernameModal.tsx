import React, { useEffect, useMemo, useState } from 'react';
import { AtSign, Check, Loader2, Search, Send, Sparkles, X } from 'lucide-react';
import type { Player, UsernameAssetListing } from '../types';
import { api } from '../services/api';
import {
  readBackupUsernames,
  removeBackupUsername,
  syncAndRecoverMyUsernames,
} from '../utils/usernameBackup';
import { AppleEmojiText } from './AppleEmoji';
import { Avatar } from './Avatar';
import { OwnerBadge } from './PlayerBadges';

const ASSET_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildInitialLocalUsernames(currentUser: Player): UsernameAssetListing[] {
  const backup = readBackupUsernames(currentUser.id, {
    isOwner: currentUser.is_owner,
    telegramId: currentUser.telegram_id,
    fallbackHandles: currentUser.collectible_usernames,
  });
  const nowIso = new Date().toISOString();
  const activeLower = String(currentUser.username || '').trim().replace(/^@+/, '').toLowerCase();
  const seen = new Set<string>();
  const out: UsernameAssetListing[] = [];

  for (const entry of backup) {
    const clean = String(entry.username || '').trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean.length < 3 || seen.has(clean)) continue;
    seen.add(clean);
    out.push({
      id: `local-${out.length}-${clean}`,
      username: clean,
      owner_id: currentUser.id,
      is_listed: Boolean(entry.is_listed),
      price_idr: Number(entry.price_idr || 0),
      price_coins: 0,
      is_primary_active: clean === activeLower || Boolean(entry.is_primary_active),
      sort_order: entry.sort_order ?? out.length + 1,
      created_at: nowIso,
    });
  }

  for (const raw of currentUser.collectible_usernames || []) {
    const clean = String(raw || '').trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean.length < 3 || clean === '-' || /^tg_\d+$/.test(clean) || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    out.push({
      id: `local-${out.length}-${clean}`,
      username: clean,
      owner_id: currentUser.id,
      is_listed: false,
      price_idr: 0,
      price_coins: 0,
      is_primary_active: clean === activeLower,
      sort_order: out.length + 1,
      created_at: nowIso,
    });
  }

  return out;
}

interface SendUsernameModalProps {
  currentUser: Player;
  allPlayers: Player[];
  initialRecipient?: Player | null;
  initialUsername?: string | null;
  onClose: () => void;
  onCurrentUserUpdated?: (updated: Player) => void;
  onUsernameSent?: (data: {
    username: string;
    toPlayer: Player;
    sellerReassignedTo: string | null;
  }) => void;
}

export const SendUsernameModal: React.FC<SendUsernameModalProps> = ({
  currentUser,
  allPlayers,
  initialRecipient = null,
  initialUsername = null,
  onClose,
  onCurrentUserUpdated,
  onUsernameSent,
}) => {
  const [myUsernames, setMyUsernames] = useState<UsernameAssetListing[]>(() =>
    buildInitialLocalUsernames(currentUser)
  );
  const [loadingMine, setLoadingMine] = useState(() => buildInitialLocalUsernames(currentUser).length === 0);
  const [selectedUsername, setSelectedUsername] = useState<string>(() => {
    const initClean = String(initialUsername || '')
      .trim()
      .replace(/^@+/, '')
      .toLowerCase();
    if (initClean) return initClean;
    const localList = buildInitialLocalUsernames(currentUser);
    const preferred = localList.find((u) => !u.is_primary_active) || localList[0] || null;
    return preferred ? preferred.username.toLowerCase() : '';
  });
  const [customUsernameInput, setCustomUsernameInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);

  const [recipient, setRecipient] = useState<Player | null>(initialRecipient);
  const [searchQuery, setSearchQuery] = useState('');
  const [livePlayers, setLivePlayers] = useState<Player[]>([]);
  const [searching, setSearching] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const localList = buildInitialLocalUsernames(currentUser);
    if (localList.length > 0) {
      setMyUsernames((prev) => (prev.length > 0 ? prev : localList));
      setLoadingMine(false);
    } else {
      setLoadingMine(true);
    }

    api
      .getUsernameMarket()
      .then(async (res) => {
        if (cancelled) return;
        const rawMine = Array.isArray(res.myUsernames) ? res.myUsernames : [];
        if (rawMine.length > 0) {
          setMyUsernames(rawMine);
          setLoadingMine(false);
          setSelectedUsername((prevSel) => {
            if (prevSel) return prevSel;
            const preferred = rawMine.find((u) => !u.is_primary_active) || rawMine[0] || null;
            return preferred ? preferred.username.toLowerCase() : '';
          });
        }
        const synced = currentUser.is_guest
          ? rawMine
          : await syncAndRecoverMyUsernames(currentUser.id, rawMine, {
              isOwner: currentUser.is_owner,
              telegramId: currentUser.telegram_id,
              fallbackHandles: currentUser.collectible_usernames,
            });
        if (cancelled) return;
        if (synced.length > 0 || rawMine.length > 0) {
          setMyUsernames(synced);
          setSelectedUsername((prevSel) => {
            if (prevSel) return prevSel;
            const preferred = synced.find((u) => !u.is_primary_active) || synced[0] || null;
            return preferred ? preferred.username.toLowerCase() : '';
          });
        }
      })
      .catch(() => {
        // fallback already populated from local backup / currentUser.collectible_usernames
      })
      .finally(() => {
        if (!cancelled) setLoadingMine(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser.id, currentUser.is_guest]);

  useEffect(() => {
    if (recipient) return;
    const q = searchQuery.trim().replace(/^@+/, '');
    if (!q) {
      setLivePlayers([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      api
        .getPlayers(q)
        .then((res) => {
          if (!cancelled && Array.isArray(res.players)) {
            setLivePlayers(res.players);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, recipient]);

  const candidatePlayers = useMemo(() => {
    const byId = new Map<string, Player>();
    for (const p of [...livePlayers, ...allPlayers]) {
      if (!p?.id || p.id === currentUser.id || p.is_guest || p.is_banned) continue;
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    const q = searchQuery.trim().replace(/^@+/, '').toLowerCase();
    const list = Array.from(byId.values());
    if (!q) return list.slice(0, 14);
    return list
      .filter(
        (p) =>
          p.username.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.collectible_usernames || []).some((u) => u.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [livePlayers, allPlayers, currentUser.id, searchQuery]);

  const effectiveHandle = (
    useCustomInput ? customUsernameInput : selectedUsername
  )
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .toLowerCase();

  const selectedAsset = myUsernames.find(
    (u) => u.username.toLowerCase() === effectiveHandle
  );

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMsg(null);
    if (effectiveHandle.length < 3) {
      setErrorMsg('Pilih atau ketik username minimal 3 karakter (huruf, angka, atau _)');
      return;
    }
    if (!recipient) {
      setErrorMsg('Pilih teman penerima terlebih dahulu');
      return;
    }

    setSubmitting(true);
    try {
      const assetIdToSend =
        selectedAsset?.id && ASSET_UUID_RE.test(selectedAsset.id) ? selectedAsset.id : undefined;

      const res = await api.transferUsername({
        ...(assetIdToSend ? { asset_id: assetIdToSend } : { username: effectiveHandle }),
        to_player_id: recipient.id,
        to_username: recipient.username,
      });

      removeBackupUsername(currentUser.id, res.username, {
        isOwner: currentUser.is_owner,
        telegramId: currentUser.telegram_id,
        fallbackHandles: currentUser.collectible_usernames,
      });
      if (res.sellerPlayer && onCurrentUserUpdated) {
        onCurrentUserUpdated({
          ...currentUser,
          ...res.sellerPlayer,
        });
      } else if (res.sellerReassignedTo && onCurrentUserUpdated) {
        onCurrentUserUpdated({
          ...currentUser,
          username: res.sellerReassignedTo,
        });
      }

      onUsernameSent?.({
        username: res.username,
        toPlayer: res.toPlayer,
        sellerReassignedTo: res.sellerReassignedTo,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengirim username ke teman');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] max-h-[88dvh] nz-surface-card rounded-t-[28px] sm:rounded-[28px] flex flex-col overflow-hidden nz-sheet-enter"
      >
        <div
          className="px-5 h-14 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AtSign className="w-4.5 h-4.5 shrink-0 text-[#38BDF8]" strokeWidth={2.2} />
            <span className="font-display text-[15.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
              Kirim Username ke Temen
            </span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-9 h-9 rounded-full nz-btn-3d-soft flex items-center justify-center shrink-0"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Step 1: Pilih Teman Penerima */}
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text)' }}>
              1. Penerima
            </span>

            {recipient ? (
              <div className="p-3 rounded-[18px] nz-card-soft flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar player={recipient} size={36} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[13.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        <AppleEmojiText text={recipient.name} />
                      </span>
                      {recipient.is_owner && <OwnerBadge compact />}
                    </div>
                    <span className="text-[12px] text-[#38BDF8] font-medium block truncate">
                      @{recipient.username}
                    </span>
                  </div>
                </div>
                {!initialRecipient && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setRecipient(null)}
                    className="h-8 px-3 rounded-full nz-btn-3d-soft text-[11.5px] font-semibold shrink-0"
                    style={{ color: 'var(--nz-text-muted)' }}
                  >
                    Ganti
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div
                  className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
                  style={{
                    background: 'var(--nz-input-bg)',
                    border: '1px solid var(--nz-border)',
                  }}
                >
                  <Search className="w-4 h-4 opacity-60 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama atau @username teman..."
                    className="w-full bg-transparent text-[13px] focus:outline-none"
                    style={{ color: 'var(--nz-text)' }}
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                  {searching && <Loader2 className="w-4 h-4 animate-spin opacity-60 shrink-0" />}
                </div>

                <div className="max-h-40 overflow-y-auto flex flex-col gap-1">
                  {candidatePlayers.length === 0 ? (
                    <div className="py-4 text-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Teman tidak ditemukan
                    </div>
                  ) : (
                    candidatePlayers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setRecipient(p);
                          setErrorMsg(null);
                        }}
                        className="w-full px-3 py-2 rounded-[14px] nz-card-soft flex items-center justify-between gap-2 text-left hover:opacity-90 nz-press"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar player={p} size={32} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="text-[13px] font-semibold truncate" style={{ color: 'var(--nz-text)' }}>
                                <AppleEmojiText text={p.name} />
                              </span>
                              {p.is_owner && <OwnerBadge compact />}
                            </div>
                            <span className="text-[11.5px] text-[#38BDF8] truncate block">
                              @{p.username}
                            </span>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--nz-accent-text)' }}>
                          Pilih
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Pilih Username yang Akan Dikirim */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text)' }}>
                2. Pilih Username Koleksi
              </span>
              <button
                type="button"
                onClick={() => {
                  setUseCustomInput((v) => !v);
                  setErrorMsg(null);
                }}
                className="text-[11.5px] font-semibold text-[#38BDF8] hover:underline"
              >
                {useCustomInput ? 'Pilih dari koleksi' : '+ Ketik username baru'}
              </button>
            </div>

            {useCustomInput ? (
              <div
                className="flex items-center gap-2 px-3.5 h-11 rounded-[16px]"
                style={{
                  background: 'var(--nz-input-bg)',
                  border: '1px solid var(--nz-border)',
                }}
              >
                <AtSign className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <input
                  type="text"
                  value={customUsernameInput}
                  maxLength={30}
                  onChange={(e) => {
                    setCustomUsernameInput(
                      e.target.value
                        .replace(/^@+/, '')
                        .replace(/[^a-zA-Z0-9_]/g, '')
                        .toLowerCase()
                        .slice(0, 30)
                    );
                    setErrorMsg(null);
                  }}
                  placeholder="ketik username baru yang mau dikirim..."
                  className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none"
                  style={{ color: 'var(--nz-text)' }}
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </div>
            ) : loadingMine ? (
              <div className="py-4 flex items-center justify-center gap-2 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memuat koleksi username...</span>
              </div>
            ) : myUsernames.length === 0 ? (
              <div className="p-3.5 rounded-[16px] nz-card-soft text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                Kamu belum punya username tambahan. Tekan "+ Ketik username baru" di atas untuk langsung buat &amp; kirim ke teman!
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {myUsernames.map((asset) => {
                  const active = selectedUsername === asset.username.toLowerCase();
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setSelectedUsername(asset.username.toLowerCase());
                        setErrorMsg(null);
                      }}
                      className="min-h-[48px] px-3 py-2.5 rounded-[16px] border text-left flex items-center justify-between gap-2 transition-all nz-press"
                      style={
                        active
                          ? {
                              background: 'rgba(56, 189, 248, 0.14)',
                              borderColor: '#38BDF8',
                              color: 'var(--nz-text)',
                            }
                          : {
                              background: 'var(--nz-card)',
                              borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)',
                              color: 'var(--nz-text)',
                            }
                      }
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#38BDF8] truncate">
                          @{asset.username}
                        </div>
                        <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                          {asset.is_primary_active
                            ? 'Aktif di profilmu'
                            : asset.is_listed
                              ? 'Sedang dijual'
                              : 'Koleksi'}
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#38BDF8] shrink-0" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Info Auto-Equip */}
          <div className="p-3 rounded-[16px] nz-card-soft flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
              Setelah dikirim, username{' '}
              <strong className="text-[#38BDF8]">
                @{effectiveHandle || '...'}
              </strong>{' '}
              akan langsung berpindah ke akun{' '}
              <strong style={{ color: 'var(--nz-text)' }}>
                @{recipient?.username || 'teman'}
              </strong>{' '}
              dan <strong style={{ color: 'var(--nz-text)' }}>otomatis terpasang di profilnya</strong>.
            </p>
          </div>

          {errorMsg && (
            <p className="text-[12px] text-[#FF453A] font-medium px-1">{errorMsg}</p>
          )}
        </div>

        <div
          className="p-4 border-t shrink-0"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 60%, transparent)' }}
        >
          <button
            type="button"
            disabled={submitting || !recipient || effectiveHandle.length < 3}
            onClick={() => void handleSubmit()}
            className="w-full h-12 rounded-full nz-btn-3d text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-45"
            style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mengirim &amp; Memasang...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Kirim &amp; Langsung Pasang di Profil</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

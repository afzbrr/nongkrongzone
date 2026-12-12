import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  ExternalLink,
  Lock,
  RefreshCw,
  Send,
  UserPlus,
} from 'lucide-react';
import type { Player } from '../types';
import { api } from '../services/api';
import { formatNumber } from '../utils/format';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';
import { OwnerBadge } from './PlayerBadges';
import { RichCaption } from './RichCaption';

const REQUIRED_CHANNEL_URL = 'https://t.me/infonongkrongzone';
const REQUIRED_CHANNEL_HANDLE = '@infonongkrongzone';

interface FollowOwnerGateProps {
  currentUser: Player;
  ownerPlayer: Player | null;
  isWebBrowser?: boolean;
  onFollowedOwner: (resolvedOwner: Player) => void;
}

export const FollowOwnerGate: React.FC<FollowOwnerGateProps> = ({
  currentUser,
  ownerPlayer: initialOwner,
  isWebBrowser = false,
  onFollowedOwner,
}) => {
  const webMode = Boolean(isWebBrowser || currentUser.auth_mode === 'web');
  const [owner, setOwner] = useState<Player | null>(initialOwner);
  const [loadingOwner, setLoadingOwner] = useState(!initialOwner);
  const [followedOwner, setFollowedOwner] = useState<boolean>(
    Boolean(currentUser.follows_owner)
  );
  const [joinedChannel, setJoinedChannel] = useState<boolean>(
    webMode ? true : Boolean(currentUser.joined_channel)
  );
  const [busy, setBusy] = useState(false);
  const [checkingChannel, setCheckingChannel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const awaitingReturnCheckRef = useRef(false);

  useEffect(() => {
    setFollowedOwner(Boolean(currentUser.follows_owner));
    setJoinedChannel(webMode ? true : Boolean(currentUser.joined_channel));
  }, [currentUser.follows_owner, currentUser.joined_channel, webMode]);

  useEffect(() => {
    if (initialOwner) {
      setOwner(initialOwner);
      setLoadingOwner(false);
      return;
    }
    let cancelled = false;
    setLoadingOwner(true);
    api
      .getPlayers()
      .then((res) => {
        if (cancelled) return;
        const found =
          res.players.find((p) => p.is_owner || p.telegram_id === 6189849073) || null;
        setOwner(found);
      })
      .catch(() => {
        if (!cancelled) setOwner(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingOwner(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialOwner]);

  const followOwnerNow = useCallback(async (targetOwner: Player): Promise<boolean> => {
    let res: { ok?: boolean; follows_owner?: boolean } | null = null;
    try {
      res = await api.follow(targetOwner.id);
    } catch (followErr: any) {
      if (/diblokir/i.test(followErr?.message || '')) {
        await api.unblock(targetOwner.id);
        res = await api.follow(targetOwner.id);
      } else {
        throw followErr;
      }
    }
    const isFollowed = Boolean(res?.follows_owner);
    setFollowedOwner(isFollowed);
    return isFollowed;
  }, []);

  const runChannelVerification = useCallback(
    async (silentIfNotJoined = false): Promise<boolean> => {
      setCheckingChannel(true);
      if (!silentIfNotJoined) setError(null);
      try {
        const res = await api.verifyChannelJoin();
        const isJoined = webMode ? true : Boolean(res.joined_channel);
        const isFollowed = Boolean(res.follows_owner);
        setJoinedChannel(isJoined);
        setFollowedOwner(isFollowed);

        if (isJoined && isFollowed && owner) {
          onFollowedOwner(owner);
          return true;
        }
        if (!silentIfNotJoined) {
          if (!isFollowed) {
            setError('Kamu wajib follow akun Owner Faiz terlebih dahulu sebelum masuk.');
          } else if (!isJoined) {
            setError(
              res.error ||
                `Kamu belum bergabung ke channel ${REQUIRED_CHANNEL_HANDLE}. Silakan gabung dulu lalu cek lagi.`
            );
          }
        }
        return isJoined && isFollowed;
      } catch (err: any) {
        if (!silentIfNotJoined) {
          setError(err?.message || 'Gagal mengecek status masuk. Coba lagi.');
        }
        return false;
      } finally {
        setCheckingChannel(false);
      }
    },
    [onFollowedOwner, owner, webMode]
  );

  // Auto re-check channel membership when user returns from Telegram channel
  useEffect(() => {
    if (webMode) return;
    const onReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!awaitingReturnCheckRef.current) return;
      awaitingReturnCheckRef.current = false;
      void runChannelVerification(false);
    };
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [runChannelVerification, webMode]);

  const handleOpenChannelLink = (e: React.MouseEvent<HTMLAnchorElement>) => {
    awaitingReturnCheckRef.current = true;
    setError(null);
    try {
      const tg = (window as any)?.Telegram?.WebApp;
      if (tg && typeof tg.openTelegramLink === 'function') {
        e.preventDefault();
        tg.openTelegramLink(REQUIRED_CHANNEL_URL);
      }
    } catch {
      // Fallback to native <a target="_blank">
    }
  };

  const handleFollowOnly = async () => {
    if (!owner || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ok = await followOwnerNow(owner);
      if (!ok) {
        setError('Follow akun Owner belum tercatat. Coba tekan Follow lagi.');
        return;
      }
      if (webMode) {
        onFollowedOwner(owner);
        return;
      }
      await runChannelVerification(true);
    } catch (err: any) {
      setError(err?.message || 'Gagal follow akun Owner. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAndEnter = async () => {
    if (!owner || busy || checkingChannel) return;
    setBusy(true);
    setError(null);
    try {
      if (webMode && !followedOwner) {
        const ok = await followOwnerNow(owner);
        if (ok) {
          onFollowedOwner(owner);
          return;
        }
      }
      const res = await api.verifyChannelJoin();
      const isJoined = webMode ? true : Boolean(res.joined_channel);
      const isFollowed = Boolean(res.follows_owner);
      setJoinedChannel(isJoined);
      setFollowedOwner(isFollowed);

      if (isFollowed && isJoined) {
        onFollowedOwner(owner);
        return;
      }

      if (!isFollowed) {
        setError(
          'Kamu wajib menekan tombol Follow pada akun Owner Faiz terlebih dahulu sebelum masuk.'
        );
        return;
      }

      setError(
        res.error ||
          `Kamu belum bergabung ke channel ${REQUIRED_CHANNEL_HANDLE}. Gabung channel dulu lalu tekan tombol cek lagi.`
      );
    } catch (err: any) {
      setError(err?.message || 'Gagal memverifikasi syarat masuk. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex justify-center"
      style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}
    >
      <div
        className="w-full max-w-[480px] min-h-dvh sm:border-x flex flex-col"
        style={{ borderColor: 'var(--nz-border)' }}
      >
        <header className="h-[50px] px-4 nz-header-glass border-b flex items-center justify-between">
          <BrandLogo size="sm" />
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full nz-card-soft text-[11.5px] font-semibold tabular-nums"
            style={{ color: 'var(--nz-text)' }}
          >
            <Coins className="w-3.5 h-3.5 text-[#FACC15]" strokeWidth={1.75} />
            <span>{formatNumber(currentUser.coins)} Coin</span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-5">
          <div className="w-full rounded-[28px] nz-surface-card p-5 flex flex-col items-center text-center gap-4 shadow-xl">
            <div
              className="w-12 h-12 rounded-full nz-card-soft flex items-center justify-center"
              style={{ color: 'var(--nz-accent-text)' }}
            >
              <Lock className="w-5 h-5" strokeWidth={1.75} />
            </div>

            <div className="flex flex-col gap-1">
              <h1
                className="font-display text-[17px] font-bold tracking-[-0.4px]"
                style={{ color: 'var(--nz-text)' }}
              >
                Syarat Masuk Nongkrong Zone
              </h1>
              <p
                className="text-[12.5px] leading-relaxed max-w-[330px]"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                {webMode ? (
                  <>
                    Sebelum masuk ke <strong style={{ color: 'var(--nz-text)' }}>NONGKRONG ZONE</strong> lewat web, kamu cukup follow akun Owner Faiz terlebih dahulu.
                  </>
                ) : (
                  <>
                    Sebelum masuk ke <strong style={{ color: 'var(--nz-text)' }}>NONGKRONG ZONE</strong>, kamu wajib follow akun Owner dan gabung ke channel resmi Telegram kami terlebih dahulu.
                  </>
                )}
              </p>
            </div>

            {/* Step 1: Follow Owner */}
            <div className="w-full rounded-[20px] nz-card-soft p-3.5 flex flex-col gap-2.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold uppercase tracking-[0.04em]" style={{ color: 'var(--nz-text-muted)' }}>
                  {webMode ? 'Follow Akun Owner' : '1. Follow Akun Owner'}
                </span>
                {followedOwner ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#30D158]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Sudah Follow</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-[#FFD60A]">Wajib</span>
                )}
              </div>

              {loadingOwner ? (
                <div className="py-3 text-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Memuat profil Owner...
                </div>
              ) : owner ? (
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar player={owner} size={44} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="font-display text-[13.5px] font-bold truncate"
                          style={{ color: 'var(--nz-text)' }}
                        >
                          {owner.name}
                        </span>
                        <OwnerBadge compact />
                      </div>
                      <p className="text-[11.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                        @{owner.username}
                      </p>
                      {owner.bio && (
                        <RichCaption
                          text={owner.bio}
                          parseMentions={false}
                          className="text-[11px] leading-snug line-clamp-1 mt-0.5"
                          textStyle={{ color: 'var(--nz-text-body)' }}
                        />
                      )}
                    </div>
                  </div>
                  {!followedOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleFollowOnly}
                      className="h-8.5 px-3.5 rounded-full nz-btn-3d text-[11.5px] font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Follow</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="py-2 text-[12px] text-[#FF453A]">
                  Akun Owner belum ditemukan.
                </div>
              )}
            </div>

            {/* Step 2: Join Channel Telegram (Telegram Mini App only) */}
            {!webMode && (
              <div className="w-full rounded-[20px] nz-card-soft p-3.5 flex flex-col gap-2.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.04em]" style={{ color: 'var(--nz-text-muted)' }}>
                    2. Join Channel Telegram
                  </span>
                  {joinedChannel ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#30D158]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Sudah Join</span>
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#FFD60A]">Wajib Join</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-[42px] h-[42px] rounded-full nz-card-soft flex items-center justify-center shrink-0"
                      style={{ color: 'var(--nz-accent-text)' }}
                    >
                      <Send className="w-4 h-4" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-[13.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        Info Nongkrong Zone
                      </p>
                      <p className="text-[11.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                        {REQUIRED_CHANNEL_HANDLE}
                      </p>
                    </div>
                  </div>

                  <a
                    href={REQUIRED_CHANNEL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleOpenChannelLink}
                    className={`h-8.5 px-3.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1.5 shrink-0 ${
                      joinedChannel ? 'nz-btn-3d-soft' : 'nz-btn-3d'
                    }`}
                    style={joinedChannel ? { color: 'var(--nz-text)' } : undefined}
                  >
                    <span>{joinedChannel ? 'Buka Channel' : 'Gabung Channel'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {error && (
              <p className="text-[12px] leading-snug text-[#FF453A] px-1">
                {error}
              </p>
            )}

            {owner ? (
              <button
                type="button"
                disabled={busy || checkingChannel}
                onClick={handleVerifyAndEnter}
                className="w-full h-11 rounded-full nz-btn-3d text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {webMode ? (
                  <UserPlus className="w-4 h-4" strokeWidth={2} />
                ) : (
                  <RefreshCw
                    className={`w-4 h-4 ${busy || checkingChannel ? 'animate-spin' : ''}`}
                    strokeWidth={2}
                  />
                )}
                <span>
                  {busy || checkingChannel
                    ? 'Memverifikasi...'
                    : webMode
                      ? followedOwner
                        ? 'Masuk ke Nongkrong Zone'
                        : 'Follow Owner Faiz & Masuk'
                      : !followedOwner
                        ? 'Follow Owner & Gabung Channel Dulu'
                        : 'Cek Sudah Follow & Join Channel'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full h-10 rounded-full nz-btn-3d-soft text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
                style={{ color: 'var(--nz-text)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Muat Ulang</span>
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

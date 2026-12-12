import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { Player } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { compressImageFileToDataUrl } from '../services/telegramProfile';
import { BrandLogo } from './BrandLogo';

export interface AuthSuccessResponse {
  player: Player;
  sessionToken?: string;
  players: Player[];
  ownerPlayer?: Player | null;
}

interface WebAuthScreenProps {
  onAuthSuccess: (data: AuthSuccessResponse) => void;
  onBrowseGuest?: () => void;
}

export const WebAuthScreen: React.FC<WebAuthScreenProps> = ({
  onAuthSuccess,
  onBrowseGuest,
}) => {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');

  // Mode 1: Sudah pernah login di Telegram
  const [tgUsername, setTgUsername] = useState('');
  const [existingBusy, setExistingBusy] = useState(false);
  const [existingError, setExistingError] = useState<string | null>(null);

  // Mode 2: Login Baru (manual nama, username unik, foto profil manual, tanpa email)
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleStatus, setHandleStatus] = useState<{
    valid: boolean;
    available: boolean;
    reason: string;
    listedPrice: number | null;
  } | null>(null);
  const [newBusy, setNewBusy] = useState(false);
  const [newError, setNewError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'new') return;
    const clean = newUsername.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) {
      setHandleStatus(null);
      setCheckingHandle(false);
      return;
    }
    if (clean.length < 3) {
      setHandleStatus({
        valid: false,
        available: false,
        reason: 'Minimal 3 karakter (huruf, angka, atau _)',
        listedPrice: null,
      });
      setCheckingHandle(false);
      return;
    }

    let cancelled = false;
    setCheckingHandle(true);
    const timer = setTimeout(() => {
      api
        .checkUsernameAvailability(clean)
        .then((res) => {
          if (cancelled) return;
          setHandleStatus({
            valid: res.valid,
            available: res.available,
            reason: res.reason,
            listedPrice: res.listedPriceIdr,
          });
        })
        .catch(() => {
          if (!cancelled) setHandleStatus(null);
        })
        .finally(() => {
          if (!cancelled) setCheckingHandle(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, newUsername]);

  const handleExistingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tgUsername.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
    if (cleaned.length < 3) {
      setExistingError('Masukkan username Telegram kamu (minimal 3 karakter)');
      return;
    }
    setExistingBusy(true);
    setExistingError(null);
    try {
      const res = await api.webTelegramUsernameLogin(cleaned);
      onAuthSuccess(res);
    } catch (err: any) {
      setExistingError(err?.message || 'Akun tidak ditemukan. Pastikan username sesuai atau buat Login Baru.');
    } finally {
      setExistingBusy(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setNewError(null);
    try {
      const uploaded = await uploadMediaFile(file);
      setNewAvatarUrl(uploaded.url);
    } catch {
      try {
        const compressed = await compressImageFileToDataUrl(file, 360);
        setNewAvatarUrl(compressed);
      } catch (err: any) {
        setNewError(err?.message || 'Gagal memuat foto profil');
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleNewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim().slice(0, 20);
    const cleanedHandle = newUsername
      .trim()
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .toLowerCase()
      .slice(0, 20);
    if (!trimmedName) {
      setNewError('Masukkan nama tampilan kamu terlebih dahulu');
      return;
    }
    if (cleanedHandle.length < 3) {
      setNewError('Username minimal 3 karakter (huruf, angka, atau _)');
      return;
    }
    setNewBusy(true);
    setNewError(null);
    try {
      const res = await api.webRegister({
        name: trimmedName,
        username: cleanedHandle,
        avatar_url: newAvatarUrl,
        bio: newBio.trim().slice(0, 300),
      });
      onAuthSuccess(res);
    } catch (err: any) {
      setNewError(err?.message || 'Gagal membuat akun baru');
    } finally {
      setNewBusy(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex justify-center"
      style={{ background: 'var(--nz-bg)', color: 'var(--nz-text)' }}
    >
      <div
        className="w-full max-w-[480px] min-h-dvh sm:border-x flex flex-col"
        style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)' }}
      >
        <header
          className="h-[54px] px-4 nz-glass-bar border-b flex items-center justify-between"
          style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 65%, transparent)' }}
        >
          <BrandLogo size="sm" />
          <span
            className="text-[11px] font-semibold tracking-wide"
            style={{ color: 'var(--nz-text-muted)' }}
          >
            Web Access
          </span>
        </header>

        <main className="flex-1 flex flex-col justify-center p-4 sm:p-5 gap-4">
          <div className="rounded-[28px] nz-surface-card p-5 flex flex-col gap-4 shadow-xl">
            <div className="flex flex-col items-center text-center gap-1.5">
              <div
                className="w-12 h-12 rounded-2xl nz-card-soft flex items-center justify-center mb-0.5"
                style={{ color: 'var(--nz-accent-text)' }}
              >
                <Sparkles className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <h1
                className="font-display text-[18px] font-bold tracking-[-0.4px]"
                style={{ color: 'var(--nz-text)' }}
              >
                Masuk ke NONGKRONG ZONE
              </h1>
              <p
                className="text-[12.5px] leading-relaxed max-w-[330px]"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                Tanpa email &amp; tanpa ribet. Pilih masuk pakai akun Telegram yang sudah ada atau buat profil baru sekarang.
              </p>
            </div>

            {/* 2 Mode Selector */}
            <div className="p-1 rounded-full nz-segmented-track grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('existing');
                  setExistingError(null);
                }}
                className={`h-10 rounded-full text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-all px-2 ${
                  mode === 'existing' ? 'nz-btn-3d' : ''
                }`}
                style={
                  mode === 'existing'
                    ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                    : { color: 'var(--nz-text-muted)' }
                }
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sudah di Telegram</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('new');
                  setNewError(null);
                }}
                className={`h-10 rounded-full text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-all px-2 ${
                  mode === 'new' ? 'nz-btn-3d' : ''
                }`}
                style={
                  mode === 'new'
                    ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                    : { color: 'var(--nz-text-muted)' }
                }
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Login Baru</span>
              </button>
            </div>

            {mode === 'existing' ? (
              <form onSubmit={handleExistingSubmit} className="flex flex-col gap-3.5">
                <div className="rounded-[20px] nz-card-soft p-3.5 text-[12px] leading-relaxed" style={{ color: 'var(--nz-text-muted)' }}>
                  Sudah pernah membuka <strong style={{ color: 'var(--nz-text)' }}>NONGKRONG ZONE</strong> lewat Telegram? Cantumkan username Telegram kamu di bawah untuk langsung masuk ke akun aslimu.
                </div>

                <label className="flex flex-col gap-1.5 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span className="font-semibold" style={{ color: 'var(--nz-text)' }}>
                    Username Telegram
                  </span>
                  <div className="relative flex items-center">
                    <AtSign
                      className="w-4 h-4 absolute left-3.5 pointer-events-none"
                      style={{ color: 'var(--nz-text-muted)' }}
                    />
                    <input
                      type="text"
                      value={tgUsername}
                      maxLength={20}
                      autoCapitalize="none"
                      autoCorrect="off"
                      onChange={(e) => {
                        setTgUsername(
                          e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20)
                        );
                        setExistingError(null);
                      }}
                      placeholder="contoh: username_kamu"
                      className="w-full h-11 rounded-[16px] nz-card-soft pl-9 pr-4 text-[13.5px] font-medium focus:outline-none"
                      style={{ color: 'var(--nz-text)' }}
                    />
                  </div>
                </label>

                {existingError && (
                  <div className="rounded-[16px] border border-[#FF453A]/35 bg-[#FF453A]/10 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[#FF453A]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{existingError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={existingBusy}
                  className="w-full h-11 rounded-full nz-btn-3d text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  {existingBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" strokeWidth={2} />
                  )}
                  <span>{existingBusy ? 'Memuat Akun...' : 'Masuk ke Akun Saya'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleNewSubmit} className="flex flex-col gap-3">
                {/* Manual Avatar Upload */}
                <div className="flex items-center gap-3.5 p-3 rounded-[20px] nz-card-soft">
                  <div
                    className="w-16 h-16 rounded-full border overflow-hidden flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                    }}
                  >
                    {newAvatarUrl ? (
                      <img
                        src={newAvatarUrl}
                        alt="Preview profil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-lg font-bold" style={{ color: 'var(--nz-text)' }}>
                        {(newName.trim()[0] || 'N').toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text)' }}>
                      Foto Profil Manual (Opsional)
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <label
                        className="h-8.5 px-3.5 rounded-full nz-btn-3d-soft text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ color: 'var(--nz-text)' }}
                      >
                        {uploadingAvatar ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingAvatar ? 'Mengunggah...' : newAvatarUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingAvatar}
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) await handleAvatarUpload(f);
                          }}
                        />
                      </label>
                      {newAvatarUrl && (
                        <button
                          type="button"
                          onClick={() => setNewAvatarUrl(null)}
                          className="w-8.5 h-8.5 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/10 text-[#FF453A] flex items-center justify-center"
                          aria-label="Hapus foto profil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Display Name */}
                <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold" style={{ color: 'var(--nz-text)' }}>
                      Nama Tampilan
                    </span>
                    <span className="tabular-nums text-[11px]">{newName.length}/20</span>
                  </div>
                  <input
                    type="text"
                    value={newName}
                    maxLength={20}
                    required
                    onChange={(e) => {
                      setNewName(e.target.value.slice(0, 20));
                      setNewError(null);
                    }}
                    placeholder="Masukkan nama panggilanmu"
                    className="w-full h-10.5 rounded-[16px] nz-card-soft px-3.5 text-[13px] focus:outline-none"
                    style={{ color: 'var(--nz-text)' }}
                  />
                </label>

                {/* Unique Handle */}
                <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold" style={{ color: 'var(--nz-text)' }}>
                      Username Unik (Sistem Fragment)
                    </span>
                    <span className="tabular-nums text-[11px]">{newUsername.length}/20</span>
                  </div>
                  <div className="relative flex items-center">
                    <AtSign
                      className="w-4 h-4 absolute left-3.5 pointer-events-none"
                      style={{ color: 'var(--nz-text-muted)' }}
                    />
                    <input
                      type="text"
                      value={newUsername}
                      maxLength={20}
                      required
                      autoCapitalize="none"
                      autoCorrect="off"
                      onChange={(e) => {
                        setNewUsername(
                          e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20)
                        );
                        setNewError(null);
                      }}
                      placeholder="buat_username_unik"
                      className="w-full h-10.5 rounded-[16px] nz-card-soft pl-9 pr-9 text-[13px] font-medium focus:outline-none"
                      style={{ color: 'var(--nz-text)' }}
                    />
                    <span className="absolute right-3">
                      {checkingHandle ? (
                        <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--nz-text-muted)' }} />
                      ) : handleStatus ? (
                        handleStatus.available ? (
                          <CheckCircle2 className="w-4 h-4 text-[#30D158]" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-[#FF453A]" />
                        )
                      ) : null}
                    </span>
                  </div>
                  {handleStatus && (
                    <span
                      className="text-[11px] font-medium leading-snug"
                      style={{ color: handleStatus.available ? '#30D158' : '#FF453A' }}
                    >
                      {handleStatus.reason}
                    </span>
                  )}
                </label>

                {/* Optional Bio */}
                <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
                  <span className="font-semibold" style={{ color: 'var(--nz-text)' }}>
                    Bio Singkat (Opsional)
                  </span>
                  <input
                    type="text"
                    value={newBio}
                    maxLength={120}
                    onChange={(e) => setNewBio(e.target.value.slice(0, 120))}
                    placeholder="Contoh: Suka nongkrong & nobar malam"
                    className="w-full h-10.5 rounded-[16px] nz-card-soft px-3.5 text-[13px] focus:outline-none"
                    style={{ color: 'var(--nz-text)' }}
                  />
                </label>

                {newError && (
                  <div className="rounded-[16px] border border-[#FF453A]/35 bg-[#FF453A]/10 px-3.5 py-2.5 flex items-start gap-2 text-[12px] text-[#FF453A]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{newError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={newBusy || uploadingAvatar || (handleStatus !== null && !handleStatus.available)}
                  className="w-full h-11 rounded-full nz-btn-3d text-[13.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-50 mt-0.5"
                  style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                >
                  {newBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" strokeWidth={2} />
                  )}
                  <span>{newBusy ? 'Membuat Akun...' : 'Buat Akun & Masuk'}</span>
                </button>
              </form>
            )}

            {onBrowseGuest && (
              <button
                type="button"
                onClick={onBrowseGuest}
                className="text-[12px] font-semibold text-center hover:opacity-80 pt-0.5"
                style={{ color: 'var(--nz-text-muted)' }}
              >
                Lihat sekilas tanpa login
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

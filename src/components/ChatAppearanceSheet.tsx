import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Wallpaper,
  X,
} from 'lucide-react';
import { uploadMediaFile } from '../services/api';
import {
  CHAT_THEMES,
  CHAT_WALLPAPERS,
  compressGalleryWallpaper,
  getChatThemeById,
  getChatWallpaperById,
  type ChatAppearanceConfig,
  type ChatThemePreset,
  type ChatWallpaperPreset,
} from '../utils/chatAppearance';

export interface ChatAppearanceTargetOption {
  type: 'dm' | 'group';
  id: string;
  label: string;
}

interface ChatAppearanceSheetProps {
  value: ChatAppearanceConfig;
  target?: ChatAppearanceTargetOption | null;
  availableTargets?: ChatAppearanceTargetOption[];
  onSwitchTarget?: (nextTarget: ChatAppearanceTargetOption) => void;
  saving?: boolean;
  onChange: (
    next: ChatAppearanceConfig
  ) => Promise<{ ok: boolean; error?: string } | void> | { ok: boolean; error?: string } | void;
  onClose: () => void;
}

function dataUrlToJpegFile(dataUrl: string, filename = 'chat-wallpaper.jpg'): File | null {
  try {
    const [header, b64] = dataUrl.split(',');
    if (!header || !b64) return null;
    const mimeMatch = header.match(/data:([^;]+);/i);
    const mime = mimeMatch?.[1] || 'image/jpeg';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], filename, { type: mime });
  } catch {
    return null;
  }
}

export const ChatAppearanceSheet: React.FC<ChatAppearanceSheetProps> = ({
  value,
  target,
  availableTargets,
  onSwitchTarget,
  saving = false,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'themes' | 'wallpapers'>('themes');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const activeTheme = useMemo(
    () => getChatThemeById(value.chatThemeId),
    [value.chatThemeId]
  );
  const activeWallpaper = useMemo(
    () => getChatWallpaperById(value.wallpaperId),
    [value.wallpaperId]
  );

  const ceweThemes = useMemo(
    () => CHAT_THEMES.filter((t) => t.category === 'cewe'),
    []
  );
  const cowoThemes = useMemo(
    () => CHAT_THEMES.filter((t) => t.category === 'cowo'),
    []
  );
  const ceweWallpapers = useMemo(
    () => CHAT_WALLPAPERS.filter((w) => w.category === 'cewe'),
    []
  );
  const cowoWallpapers = useMemo(
    () => CHAT_WALLPAPERS.filter((w) => w.category === 'cowo'),
    []
  );

  const applyChange = async (next: ChatAppearanceConfig) => {
    setErrorMsg(null);
    const res = await onChange(next);
    if (res && res.ok === false && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleGallerySelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file foto dari galeri ya.');
      return;
    }
    setProcessingPhoto(true);
    setErrorMsg(null);
    try {
      const compressedDataUrl = await compressGalleryWallpaper(file);
      let finalWallpaperUrl = compressedDataUrl;
      const compressedFile = dataUrlToJpegFile(compressedDataUrl, `wallpaper-${Date.now()}.jpg`);
      if (compressedFile) {
        try {
          const uploaded = await uploadMediaFile(compressedFile);
          if (uploaded?.url) {
            finalWallpaperUrl = uploaded.url;
          }
        } catch {
          // fallback to compact compressed data URL when upload storage is unavailable
        }
      }
      const res = await onChange({
        ...value,
        wallpaperId: null,
        customWallpaperUrl: finalWallpaperUrl,
      });
      if (res && res.ok === false && res.error) {
        setErrorMsg(res.error);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memuat foto dari galeri');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const previewStageStyle: React.CSSProperties = value.customWallpaperUrl
    ? {
        backgroundImage: value.wallpaperDim
          ? `linear-gradient(rgba(0,0,0,0.42), rgba(0,0,0,0.42)), url("${value.customWallpaperUrl}")`
          : `url("${value.customWallpaperUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
    : activeWallpaper
      ? {
          backgroundColor: activeWallpaper.backgroundColor,
          backgroundImage: activeWallpaper.backgroundImage,
          backgroundSize: activeWallpaper.backgroundSize,
          backgroundRepeat: activeWallpaper.backgroundRepeat,
        }
      : {
          background:
            'radial-gradient(120% 55% at 50% 0%, color-mix(in srgb, var(--nz-accent) 12%, transparent) 0%, var(--nz-bg) 80%)',
        };

  const previewMineStyle: React.CSSProperties = activeTheme
    ? {
        background: activeTheme.mineBg,
        color: activeTheme.mineText,
        borderColor: activeTheme.mineBorder,
      }
    : {
        background: 'var(--nz-bubble-mine-bg)',
        color: 'var(--nz-bubble-mine-text)',
        borderColor: 'transparent',
      };

  const previewOtherStyle: React.CSSProperties = activeTheme
    ? {
        background: activeTheme.otherBg,
        color: activeTheme.otherText,
        borderColor: activeTheme.otherBorder,
      }
    : {
        background: 'var(--nz-bubble-other-bg)',
        color: 'var(--nz-bubble-other-text)',
        borderColor: 'var(--nz-border)',
      };

  const renderThemeCard = (t: ChatThemePreset) => {
    const selected = value.chatThemeId === t.id;
    return (
      <button
        key={t.id}
        type="button"
        onClick={() => applyChange({ ...value, chatThemeId: t.id })}
        className="rounded-[18px] border p-2.5 text-left flex flex-col gap-2 transition-all nz-press relative overflow-hidden"
        style={{
          background: selected
            ? 'color-mix(in srgb, var(--nz-elevated) 85%, var(--nz-card))'
            : 'var(--nz-card)',
          borderColor: selected ? t.accent : 'var(--nz-border)',
          boxShadow: selected ? `0 0 0 1.5px ${t.accent}` : undefined,
        }}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {t.previewSwatches.map((hex, i) => (
              <span
                key={i}
                className="w-3.5 h-3.5 rounded-full border border-white/20"
                style={{ background: hex }}
              />
            ))}
          </div>
          {selected && (
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
              style={{ background: t.btnBg, color: t.btnText }}
            >
              <Check className="w-3 h-3" strokeWidth={2.7} />
            </span>
          )}
        </div>

        {/* Mini bubble preview inside card */}
        <div
          className="rounded-[12px] p-2 flex flex-col gap-1 border"
          style={{
            background: 'rgba(0,0,0,0.22)',
            borderColor: 'rgba(255,255,255,0.06)',
          }}
        >
          <div
            className="self-start px-2 py-1 rounded-[10px] rounded-bl-[3px] text-[10px] font-medium border max-w-[85%] truncate"
            style={{ background: t.otherBg, color: t.otherText, borderColor: t.otherBorder }}
          >
            Halo bestie!
          </div>
          <div
            className="self-end px-2 py-1 rounded-[10px] rounded-br-[3px] text-[10px] font-semibold max-w-[85%] truncate"
            style={{ background: t.mineBg, color: t.mineText }}
          >
            Gas nongkrong!
          </div>
        </div>

        <div className="min-w-0">
          <div
            className="font-display text-[12.5px] font-bold truncate"
            style={{ color: 'var(--nz-text)' }}
          >
            {t.name}
          </div>
          <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
            {t.tagline}
          </div>
        </div>
      </button>
    );
  };

  const renderWallpaperCard = (w: ChatWallpaperPreset) => {
    const selected = !value.customWallpaperUrl && value.wallpaperId === w.id;
    return (
      <button
        key={w.id}
        type="button"
        onClick={() =>
          applyChange({
            ...value,
            wallpaperId: w.id,
            customWallpaperUrl: null,
          })
        }
        className="rounded-[18px] border overflow-hidden text-left flex flex-col transition-all nz-press"
        style={{
          background: 'var(--nz-card)',
          borderColor: selected ? 'var(--nz-accent)' : 'var(--nz-border)',
          boxShadow: selected ? '0 0 0 1.5px var(--nz-accent)' : undefined,
        }}
      >
        <div
          className="h-[88px] w-full relative p-2 flex flex-col justify-end gap-1 border-b"
          style={{
            backgroundColor: w.backgroundColor,
            backgroundImage: w.backgroundImage,
            backgroundSize: w.backgroundSize,
            backgroundRepeat: w.backgroundRepeat,
            borderColor: 'var(--nz-border)',
          }}
        >
          {selected && (
            <span
              className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center shadow-md"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              <Check className="w-3 h-3" strokeWidth={2.7} />
            </span>
          )}
          <div
            className="self-start px-2 py-0.5 rounded-[8px] rounded-bl-[2px] text-[9.5px] font-medium border"
            style={previewOtherStyle}
          >
            Chat masuk
          </div>
          <div
            className="self-end px-2 py-0.5 rounded-[8px] rounded-br-[2px] text-[9.5px] font-semibold"
            style={previewMineStyle}
          >
            Chat kamu
          </div>
        </div>
        <div className="p-2.5 min-w-0">
          <div
            className="font-display text-[12px] font-bold truncate"
            style={{ color: 'var(--nz-text)' }}
          >
            {w.name}
          </div>
          <div className="text-[10.5px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
            {w.tagline}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div
        className="w-full max-w-[480px] max-h-[92dvh] border rounded-t-[28px] sm:rounded-[26px] flex flex-col overflow-hidden nz-sheet-enter shadow-2xl"
        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
      >
        {/* Drag Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span
            className="w-10 h-1 rounded-full opacity-40"
            style={{ background: 'var(--nz-text-muted)' }}
          />
        </div>

        {/* Header */}
        <div
          className="px-4 h-13 border-b flex items-center justify-between gap-2 shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-elevated))',
                color: 'var(--nz-accent-text)',
              }}
            >
              <Palette className="w-4 h-4" strokeWidth={2} />
            </span>
            <h3
              className="font-display text-[15px] font-bold truncate"
              style={{ color: 'var(--nz-text)' }}
            >
              Tema & Wallpaper Chat
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(value.chatThemeId || value.wallpaperId || value.customWallpaperUrl) && (
              <button
                type="button"
                onClick={() =>
                  applyChange({
                    chatThemeId: null,
                    wallpaperId: null,
                    customWallpaperUrl: null,
                    wallpaperDim: true,
                  })
                }
                className="h-8 px-2.5 rounded-[10px] border text-[11px] font-semibold flex items-center gap-1 nz-press"
                style={{
                  background: 'var(--nz-elevated)',
                  borderColor: 'var(--nz-border)',
                  color: 'var(--nz-text-muted)',
                }}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-[10px] border flex items-center justify-center nz-press"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text-muted)',
              }}
              aria-label="Tutup tampilan chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Sync Info & Optional Target Switcher */}
        <div className="px-4 pt-2.5 flex flex-col gap-2 shrink-0">
          {tab === 'themes' ? (
            <div
              className="px-3 py-2 rounded-[14px] border flex items-center justify-between gap-2 text-[11.5px]"
              style={{
                background: 'color-mix(in srgb, var(--nz-elevated) 75%, var(--nz-card))',
                borderColor: 'var(--nz-border)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-accent-text)' }} />
                <span className="truncate font-medium" style={{ color: 'var(--nz-text)' }}>
                  Warna tema ini hanya untuk tampilan kamu sendiri
                </span>
              </div>
            </div>
          ) : target ? (
            <div
              className="px-3 py-2 rounded-[14px] border flex items-center justify-between gap-2 text-[11.5px]"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 9%, var(--nz-card))',
                borderColor: 'color-mix(in srgb, var(--nz-accent) 28%, var(--nz-border))',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                {target.type === 'group' ? (
                  <Users className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--nz-accent-text)' }} />
                ) : (
                  <RefreshCw
                    className={`w-3.5 h-3.5 shrink-0 ${saving ? 'animate-spin' : ''}`}
                    style={{ color: 'var(--nz-accent-text)' }}
                  />
                )}
                <span className="truncate font-medium" style={{ color: 'var(--nz-text)' }}>
                  {target.type === 'group'
                    ? `Wallpaper sinkron untuk semua anggota grup "${target.label}"`
                    : `Wallpaper sinkron berdua buat kamu & ${target.label}`}
                </span>
              </div>
              {saving && (
                <span className="text-[10.5px] font-semibold shrink-0" style={{ color: 'var(--nz-accent-text)' }}>
                  Menyinkronkan...
                </span>
              )}
            </div>
          ) : (
            <div
              className="px-3 py-2 rounded-[14px] border text-[11.5px]"
              style={{
                background: 'var(--nz-card)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text-muted)',
              }}
            >
              Mulai atau buka salah satu obrolan untuk menyinkronkan wallpaper ke lawan chat atau grup.
            </div>
          )}

          {availableTargets && availableTargets.length > 1 && onSwitchTarget && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {availableTargets.map((opt) => {
                const isSelected = target?.type === opt.type && target?.id === opt.id;
                return (
                  <button
                    key={`${opt.type}:${opt.id}`}
                    type="button"
                    onClick={() => onSwitchTarget(opt)}
                    className="h-7 px-2.5 rounded-[10px] border text-[11px] font-semibold shrink-0 flex items-center gap-1 nz-press"
                    style={
                      isSelected
                        ? {
                            background: 'var(--nz-btn-bg)',
                            color: 'var(--nz-btn-text)',
                            borderColor: 'transparent',
                          }
                        : {
                            background: 'var(--nz-card)',
                            borderColor: 'var(--nz-border)',
                            color: 'var(--nz-text-muted)',
                          }
                    }
                  >
                    {opt.type === 'group' && <Users className="w-3 h-3" />}
                    <span className="max-w-[120px] truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Mini Preview */}
        <div className="px-4 pt-2 pb-2 shrink-0">
          <div
            className="rounded-[20px] border p-3.5 flex flex-col gap-2 shadow-inner overflow-hidden"
            style={{
              ...previewStageStyle,
              borderColor: 'var(--nz-border)',
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-85">
              <span
                className="px-2 py-0.5 rounded-[8px] bg-black/45 text-white backdrop-blur-xs"
              >
                {activeTheme ? `Tema: ${activeTheme.name}` : 'Tema: Ikut Aplikasi'}
              </span>
              <span
                className="px-2 py-0.5 rounded-[8px] bg-black/45 text-white backdrop-blur-xs"
              >
                {value.customWallpaperUrl
                  ? 'Foto Galeri'
                  : activeWallpaper
                    ? activeWallpaper.name
                    : 'Polos'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 pt-1">
              <div
                className="self-start max-w-[78%] px-3 py-2 rounded-[16px] rounded-bl-[5px] border text-[12px] shadow-sm"
                style={previewOtherStyle}
              >
                Lagi di mana nih? Yuk nongkrong bareng!
              </div>
              <div
                className="self-end max-w-[78%] px-3 py-2 rounded-[16px] rounded-br-[5px] border text-[12px] font-medium shadow-sm"
                style={previewMineStyle}
              >
                Gas! Ini lagi buka Nongkrong Zone
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-2 px-3 py-2 rounded-[12px] border border-[#FF453A]/40 bg-[#FF453A]/10 text-[11.5px] text-[#FF453A] font-medium">
              {errorMsg}
            </div>
          )}

          {/* Segmented Tabs */}
          <div
            className="mt-2.5 grid grid-cols-2 gap-1 p-1 rounded-[14px] border"
            style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
          >
            <button
              type="button"
              onClick={() => setTab('themes')}
              className="h-9 rounded-[10px] text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all nz-press"
              style={
                tab === 'themes'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tema Chat (10)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('wallpapers')}
              className="h-9 rounded-[10px] text-[12px] font-bold flex items-center justify-center gap-1.5 transition-all nz-press"
              style={
                tab === 'wallpapers'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              <Wallpaper className="w-3.5 h-3.5" />
              <span>Wallpaper + Galeri</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-safe pb-5 flex flex-col gap-4">
          {tab === 'themes' ? (
            <>
              <button
                type="button"
                onClick={() => applyChange({ ...value, chatThemeId: null })}
                className="w-full px-3.5 py-2.5 rounded-[16px] border flex items-center justify-between text-left nz-press"
                style={{
                  background: !value.chatThemeId
                    ? 'color-mix(in srgb, var(--nz-elevated) 85%, var(--nz-card))'
                    : 'var(--nz-card)',
                  borderColor: !value.chatThemeId ? 'var(--nz-accent)' : 'var(--nz-border)',
                }}
              >
                <div>
                  <div className="text-[12.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Default (Ikuti Tema Aplikasi)
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Bubble chat mengikuti tema profil yang aktif
                  </div>
                </div>
                {!value.chatThemeId && (
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.7} />
                  </span>
                )}
              </button>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[12.5px] font-bold text-[#F472B6]">
                    5 Tema Lucu Buat Cewe
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Pastel & Manis
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {ceweThemes.map(renderThemeCard)}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[12.5px] font-bold text-[#38BDF8]">
                    5 Tema Keren Buat Cowo
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Elegan & Tajam
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {cowoThemes.map(renderThemeCard)}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Gallery Photo Picker */}
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleGallerySelected}
                className="hidden"
              />

              <div
                className="p-3.5 rounded-[18px] border flex flex-col gap-2.5"
                style={{
                  background: value.customWallpaperUrl
                    ? 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-card))'
                    : 'var(--nz-card)',
                  borderColor: value.customWallpaperUrl
                    ? 'var(--nz-accent)'
                    : 'var(--nz-border)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="font-display text-[13px] font-bold"
                      style={{ color: 'var(--nz-text)' }}
                    >
                      Pakai Foto Sendiri dari Galeri
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Pilih foto favorit kamu jadi latar belakang chat
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={processingPhoto}
                    onClick={() => galleryInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-[12px] text-[12px] font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-50 nz-press"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{processingPhoto ? 'Memuat...' : 'Pilih Foto'}</span>
                  </button>
                </div>

                {value.customWallpaperUrl && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--nz-border)' }}>
                    <button
                      type="button"
                      onClick={() =>
                        applyChange({ ...value, wallpaperDim: !value.wallpaperDim })
                      }
                      className="h-8 px-3 rounded-[10px] border text-[11.5px] font-semibold flex items-center gap-1.5 nz-press"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    >
                      {value.wallpaperDim ? (
                        <Moon className="w-3.5 h-3.5 text-[#38BDF8]" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-[#FACC15]" />
                      )}
                      <span>
                        {value.wallpaperDim ? 'Gelapkan Foto: Aktif' : 'Gelapkan Foto: Mati'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        applyChange({ ...value, customWallpaperUrl: null })
                      }
                      className="h-8 px-3 rounded-[10px] border border-[#FF453A]/35 text-[11.5px] font-semibold text-[#FF453A] flex items-center gap-1 nz-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Foto</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  applyChange({ ...value, wallpaperId: null, customWallpaperUrl: null })
                }
                className="w-full px-3.5 py-2.5 rounded-[16px] border flex items-center justify-between text-left nz-press"
                style={{
                  background:
                    !value.wallpaperId && !value.customWallpaperUrl
                      ? 'color-mix(in srgb, var(--nz-elevated) 85%, var(--nz-card))'
                      : 'var(--nz-card)',
                  borderColor:
                    !value.wallpaperId && !value.customWallpaperUrl
                      ? 'var(--nz-accent)'
                      : 'var(--nz-border)',
                }}
              >
                <div>
                  <div className="text-[12.5px] font-bold" style={{ color: 'var(--nz-text)' }}>
                    Polos (Ikuti Tema Aplikasi)
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Tanpa gambar latar khusus
                  </div>
                </div>
                {!value.wallpaperId && !value.customWallpaperUrl && (
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.7} />
                  </span>
                )}
              </button>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[12.5px] font-bold text-[#F472B6]">
                    5 Wallpaper Lucu Buat Cewe
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Ilustrasi Vektor Halus
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {ceweWallpapers.map(renderWallpaperCard)}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[12.5px] font-bold text-[#38BDF8]">
                    5 Wallpaper Keren Buat Cowo
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                    Gelap & Berkarakter
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {cowoWallpapers.map(renderWallpaperCard)}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

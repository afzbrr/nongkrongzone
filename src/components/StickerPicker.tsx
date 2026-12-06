import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Reply,
  Smile,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  User,
  X,
} from 'lucide-react';
import type { Player, StickerItem } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { sanitizeMediaUrl } from '../utils/format';

export interface StickerCollectionsState {
  globalStickers: StickerItem[];
  myStickers: StickerItem[];
  savedStickers: StickerItem[];
  globalCategories: string[];
}

let cachedStickersState: StickerCollectionsState | null = null;
let lastStickersFetchAt = 0;

export function invalidateStickerCollectionsCache() {
  cachedStickersState = null;
  lastStickersFetchAt = 0;
}

export async function fetchStickerCollections(force = false): Promise<StickerCollectionsState> {
  if (!force && cachedStickersState && Date.now() - lastStickersFetchAt < 15_000) {
    return cachedStickersState;
  }
  const res = await api.getStickers();
  const globalStickers = res.globalStickers || [];
  const derivedCats = Array.from(
    new Set(
      globalStickers
        .map((s) => (s.category || 'Stiker Bawaan').trim() || 'Stiker Bawaan')
        .filter(Boolean)
    )
  );
  const globalCategories =
    Array.isArray(res.globalCategories) && res.globalCategories.length > 0
      ? res.globalCategories
      : derivedCats;
  cachedStickersState = {
    globalStickers,
    myStickers: res.myStickers || [],
    savedStickers: res.savedStickers || [],
    globalCategories,
  };
  lastStickersFetchAt = Date.now();
  return cachedStickersState;
}

type StickerShape = 'free' | 'rounded' | 'circle';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    if (/^https?:\/\//i.test(src)) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = async () => {
      try {
        if (typeof el.decode === 'function') {
          await el.decode().catch(() => {});
        }
      } catch {
        // ignore decode error if already loaded
      }
      resolve(el);
    };
    el.onerror = () => reject(new Error('Gagal memproses gambar stiker'));
    el.src = src;
  });
}

async function decodeStickerSource(
  file: File | null,
  imageSrc: string
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (file && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width || 512,
        height: bitmap.height || 512,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // ignore
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  let img: HTMLImageElement | null = null;
  if (file) {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      img = await loadHtmlImage(dataUrl);
    } catch {
      img = null;
    }
  }
  if (!img && imageSrc) {
    img = await loadHtmlImage(imageSrc);
  }
  if (!img) {
    throw new Error('Gagal memproses gambar stiker');
  }
  return {
    source: img,
    width: img.naturalWidth || img.width || 512,
    height: img.naturalHeight || img.height || 512,
    cleanup: () => {},
  };
}

function canvasToBlobSafe(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (b) => {
          if (b) {
            resolve(b);
            return;
          }
          try {
            const dataUrl = canvas.toDataURL(mimeType, quality);
            const parts = dataUrl.split(',');
            if (parts.length === 2) {
              const bin = atob(parts[1]);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              resolve(new Blob([bytes], { type: mimeType }));
              return;
            }
          } catch {
            // ignore
          }
          resolve(null);
        },
        mimeType,
        quality
      );
    } catch {
      resolve(null);
    }
  });
}

async function renderStickerCanvasBlob(params: {
  file: File | null;
  imageSrc: string;
  shape: StickerShape;
  whiteOutline: boolean;
  captionText: string;
}): Promise<File> {
  const decoded = await decodeStickerSource(params.file, params.imageSrc);

  try {
    const size = 384;
    const pad = params.whiteOutline ? 18 : 8;
    const boxSize = size - pad * 2;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak didukung browser');

    ctx.clearRect(0, 0, size, size);

    const iw = decoded.width || size;
    const ih = decoded.height || size;

    let dw = boxSize;
    let dh = boxSize;
    let dx = pad;
    let dy = pad;

    if (params.shape === 'free') {
      const scale = Math.min(boxSize / iw, boxSize / ih);
      dw = iw * scale;
      dh = ih * scale;
      dx = (size - dw) / 2;
      dy = (size - dh) / 2;
    } else {
      const scale = Math.max(boxSize / iw, boxSize / ih);
      dw = iw * scale;
      dh = ih * scale;
      dx = (size - dw) / 2;
      dy = (size - dh) / 2;
    }

    const artCanvas = document.createElement('canvas');
    artCanvas.width = size;
    artCanvas.height = size;
    const artCtx = artCanvas.getContext('2d');
    if (!artCtx) throw new Error('Canvas tidak didukung browser');

    artCtx.save();
    if (params.shape === 'circle') {
      artCtx.beginPath();
      artCtx.arc(size / 2, size / 2, boxSize / 2, 0, Math.PI * 2);
      artCtx.closePath();
      artCtx.clip();
    } else if (params.shape === 'rounded') {
      drawRoundedRectPath(artCtx, pad, pad, boxSize, boxSize, 56);
      artCtx.clip();
    }
    artCtx.drawImage(decoded.source, dx, dy, dw, dh);
    artCtx.restore();

    if (params.whiteOutline) {
      // Fast 12-angle die-cut white WhatsApp sticker outline (smooth & lag-free on mobile)
      const outlineCanvas = document.createElement('canvas');
      outlineCanvas.width = size;
      outlineCanvas.height = size;
      const oCtx = outlineCanvas.getContext('2d');
      if (oCtx) {
        const r = 10;
        for (let i = 0; i < 12; i++) {
          const angle = (i * Math.PI * 2) / 12;
          oCtx.drawImage(artCanvas, Math.cos(angle) * r, Math.sin(angle) * r);
        }
        oCtx.globalCompositeOperation = 'source-in';
        oCtx.fillStyle = '#FFFFFF';
        oCtx.fillRect(0, 0, size, size);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetY = 4;
        ctx.drawImage(outlineCanvas, 0, 0);
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(artCanvas, 0, 0);
      ctx.restore();
    }

    ctx.drawImage(artCanvas, 0, 0);

    const trimmedCaption = params.captionText.trim();
    if (trimmedCaption) {
      ctx.save();
      ctx.font = '900 42px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#111827';
      ctx.strokeText(trimmedCaption, size / 2, size - 18, size - 44);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(trimmedCaption, size / 2, size - 18, size - 44);
      ctx.restore();
    }

    let blob = await canvasToBlobSafe(canvas, 'image/webp', 0.9);
    let outExt = 'webp';
    let outMime = 'image/webp';
    if (!blob || blob.size === 0) {
      blob = await canvasToBlobSafe(canvas, 'image/png');
      outExt = 'png';
      outMime = 'image/png';
    }
    if (!blob) {
      throw new Error('Gagal mengonversi gambar stiker');
    }

    return new File([blob], `sticker-${Date.now()}.${outExt}`, { type: outMime });
  } finally {
    decoded.cleanup();
  }
}

interface StickerCreatorModalProps {
  title?: string;
  submitLabel?: string;
  onCreated: (sticker: StickerItem) => void;
  onClose: () => void;
  mode?: 'user' | 'owner';
  initialCategory?: string;
  existingCategories?: string[];
}

export const StickerCreatorModal: React.FC<StickerCreatorModalProps> = ({
  title = 'Bikin Stiker WhatsApp',
  submitLabel = 'Simpan Stiker',
  onCreated,
  onClose,
  mode = 'user',
  initialCategory,
  existingCategories = [],
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [shape, setShape] = useState<StickerShape>('free');
  const [whiteOutline, setWhiteOutline] = useState(true);
  const [keepAnimation, setKeepAnimation] = useState(true);
  const [captionText, setCaptionText] = useState('');
  const [stickerName, setStickerName] = useState('');
  const [categoryName, setCategoryName] = useState(
    () => initialCategory?.trim() || existingCategories[0] || ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAnimatedCandidate = Boolean(
    selectedFile && (selectedFile.type === 'image/gif' || selectedFile.type === 'image/webp')
  );

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isValidImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|heic|heif|bmp|avif)$/i.test(file.name);
    if (!isValidImage) {
      setError('Pilih file gambar (PNG, JPG, WebP, atau GIF)');
      return;
    }
    setError(null);
    setSelectedFile(file);

    try {
      if (file.size <= 3_500_000) {
        const dataUrl = await readFileAsDataUrl(file);
        if (previewUrl && previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(dataUrl);
        return;
      }
    } catch {
      // fallback to object URL
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!selectedFile || !previewUrl || saving) return;
    setSaving(true);
    setError(null);
    try {
      let uploadTarget: File = selectedFile;
      if (!(isAnimatedCandidate && keepAnimation)) {
        try {
          uploadTarget = await renderStickerCanvasBlob({
            file: selectedFile,
            imageSrc: previewUrl,
            shape,
            whiteOutline,
            captionText,
          });
        } catch (renderErr) {
          // Graceful fallback: if WebView cannot canvas-decode exotic image format, upload the original image directly
          if (selectedFile.size <= 15_000_000) {
            uploadTarget = selectedFile;
          } else {
            throw renderErr;
          }
        }
      }
      const up = await uploadMediaFile(uploadTarget);
      const cleanName =
        stickerName.trim() || captionText.trim() || (mode === 'owner' ? 'Stiker Mini App' : 'Stiker Saya');
      const cleanCategory = categoryName.trim() || 'Stiker Bawaan';
      const res =
        mode === 'owner'
          ? await api.ownerAddSticker({
              image_url: up.url,
              name: cleanName,
              emoji: '✨',
              category: cleanCategory,
            })
          : await api.createSticker({ image_url: up.url, name: cleanName, emoji: '✨' });
      invalidateStickerCollectionsCache();
      onCreated(res.sticker);
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan stiker');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] nz-surface-card overflow-hidden flex flex-col nz-sheet-enter shadow-2xl"
        style={{ color: 'var(--nz-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 h-13 border-b flex items-center justify-between shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2">
            <Sticker className="w-4.5 h-4.5" style={{ color: 'var(--nz-accent-text)' }} />
            <h3 className="font-display text-[15px] font-bold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8.5 h-8.5 rounded-full nz-card-soft flex items-center justify-center"
            style={{ color: 'var(--nz-text-muted)' }}
            aria-label="Tutup pembuat stiker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePickFile}
            className="hidden"
          />

          {/* Transparency Checkerboard Preview Stage */}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full h-52 rounded-[22px] border flex flex-col items-center justify-center gap-2 relative overflow-hidden group transition-transform active:scale-[0.99]"
            style={{
              borderColor: 'var(--nz-border)',
              backgroundColor: 'var(--nz-card)',
              backgroundImage:
                'linear-gradient(45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.09) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.09) 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }}
          >
            {previewUrl ? (
              <div className="relative w-40 h-40 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Preview stiker"
                  className={`max-w-full max-h-full transition-all ${
                    isAnimatedCandidate && keepAnimation
                      ? 'object-contain'
                      : shape === 'circle'
                        ? 'w-36 h-36 rounded-full object-cover'
                        : shape === 'rounded'
                          ? 'w-36 h-36 rounded-[26px] object-cover'
                          : 'object-contain'
                  }`}
                  style={{
                    filter:
                      whiteOutline && !(isAnimatedCandidate && keepAnimation)
                        ? 'drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 5px 10px rgba(0,0,0,0.35))'
                        : 'drop-shadow(0 5px 10px rgba(0,0,0,0.3))',
                  }}
                />
                {captionText.trim() && !(isAnimatedCandidate && keepAnimation) && (
                  <span
                    className="absolute bottom-1 left-1/2 -translate-x-1/2 px-2 text-center font-black text-[18px] leading-tight text-white whitespace-nowrap max-w-[152px] truncate pointer-events-none"
                    style={{
                      WebkitTextStroke: '1.5px #111827',
                      textShadow: '0 2px 4px rgba(0,0,0,0.85)',
                    }}
                  >
                    {captionText.trim()}
                  </span>
                )}
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-[16px] nz-btn-3d-soft flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" style={{ color: 'var(--nz-accent-text)' }} />
                </div>
                <div className="text-[13px] font-bold">Pilih Foto / PNG / GIF</div>
                <div className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                  Foto akan otomatis diubah jadi format stiker WhatsApp
                </div>
              </>
            )}
            {previewUrl && (
              <span
                className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-[10px] text-[11px] font-bold nz-btn-3d-soft"
                style={{ color: 'var(--nz-text)' }}
              >
                Ganti Gambar
              </span>
            )}
          </button>

          {isAnimatedCandidate && (
            <label
              className="px-3 py-2 rounded-[14px] border flex items-center justify-between gap-2 text-[12px] cursor-pointer"
              style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
            >
              <span className="font-semibold">Pertahankan animasi GIF / WebP bergerak</span>
              <input
                type="checkbox"
                checked={keepAnimation}
                onChange={(e) => setKeepAnimation(e.target.checked)}
                className="accent-[var(--nz-accent)] w-4 h-4"
              />
            </label>
          )}

          {!(isAnimatedCandidate && keepAnimation) && (
            <>
              <div>
                <div className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--nz-text-muted)' }}>
                  Bentuk Potongan
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'free', label: 'Asli / Utuh' },
                      { id: 'rounded', label: 'Kotak Halus' },
                      { id: 'circle', label: 'Bulat' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShape(opt.id)}
                      className={`h-8.5 rounded-full text-[11.5px] font-bold ${
                        shape === opt.id ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                      }`}
                      style={shape !== opt.id ? { color: 'var(--nz-text-muted)' } : undefined}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setWhiteOutline((v) => !v)}
                  className={`flex-1 h-9 px-3 rounded-full text-[12px] font-bold flex items-center justify-center gap-1.5 ${
                    whiteOutline ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                  }`}
                  style={!whiteOutline ? { color: 'var(--nz-text-muted)' } : undefined}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Garis Putih Stiker</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-10 px-4 rounded-full nz-card-soft flex items-center gap-2">
                  <Type className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
                  <input
                    type="text"
                    value={captionText}
                    onChange={(e) => setCaptionText(e.target.value.slice(0, 24))}
                    placeholder="Teks di stiker (opsional)..."
                    className="flex-1 bg-transparent text-[12.5px] focus:outline-none min-w-0"
                    style={{ color: 'var(--nz-text)' }}
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'owner' ? (
            <div className="flex flex-col gap-1.5">
              <div className="text-[11.5px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
                Kategori Stiker (muncul di semua user)
              </div>
              <input
                type="text"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value.slice(0, 36))}
                placeholder="Namai kategori (misal: Stiker Random, Stiker Kpop, Stiker Lucu)..."
                className="h-10 px-4 rounded-full nz-card-soft text-[12.5px] focus:outline-none"
                style={{ color: 'var(--nz-text)' }}
              />
              {existingCategories.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {existingCategories.map((cat) => {
                    const selected = categoryName.trim().toLowerCase() === cat.toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryName(cat)}
                        className={`h-7.5 px-3 rounded-full text-[11px] font-bold transition-transform active:scale-95 ${
                          selected ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                        }`}
                        style={!selected ? { color: 'var(--nz-text-muted)' } : undefined}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="px-4 py-2.5 rounded-full nz-card-soft flex items-center justify-between gap-2 text-[11.5px]">
              <span style={{ color: 'var(--nz-text-muted)' }}>Kategori Stiker</span>
              <span className="font-bold" style={{ color: 'var(--nz-accent-text)' }}>
                Stiker Buatan Kamu
              </span>
            </div>
          )}

          <input
            type="text"
            value={stickerName}
            onChange={(e) => setStickerName(e.target.value.slice(0, 48))}
            placeholder="Nama stiker (opsional, misal: Ngakak / Semangat)..."
            className="h-10 px-4 rounded-full nz-card-soft text-[12.5px] focus:outline-none"
            style={{ color: 'var(--nz-text)' }}
          />

          {error && <p className="text-[12px] text-[#FF453A] font-medium">{error}</p>}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10.5 rounded-full nz-btn-3d-soft text-[13px] font-bold"
              style={{ color: 'var(--nz-text-muted)' }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!selectedFile || saving}
              onClick={handleSave}
              className="flex-[1.5] h-10.5 rounded-full nz-btn-3d text-[13px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{submitLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StickerPickerProps {
  currentUser: Player;
  onSelectSticker: (sticker: StickerItem) => void;
  onClose: () => void;
  onRequireTelegram?: () => void;
}

export const StickerPicker: React.FC<StickerPickerProps> = ({
  currentUser,
  onSelectSticker,
  onClose,
  onRequireTelegram,
}) => {
  const [tab, setTab] = useState<string>(() => {
    const firstCat = cachedStickersState?.globalCategories?.[0];
    return firstCat ? `cat:${firstCat}` : 'cat:__default__';
  });
  const [data, setData] = useState<StickerCollectionsState>(
    () =>
      cachedStickersState || {
        globalStickers: [],
        myStickers: [],
        savedStickers: [],
        globalCategories: [],
      }
  );
  const [loading, setLoading] = useState(!cachedStickersState);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    if (!cachedStickersState || force) setLoading(true);
    try {
      const next = await fetchStickerCollections(force);
      setData(next);
      setTab((prev) => {
        if (prev === 'saved' || prev === 'mine') return prev;
        if (prev.startsWith('cat:')) {
          const curCat = prev.slice(4);
          if (curCat !== '__default__' && next.globalCategories.includes(curCat)) {
            return prev;
          }
          if (next.globalCategories.length > 0) {
            return `cat:${next.globalCategories[0]}`;
          }
        }
        return next.globalCategories.length > 0
          ? `cat:${next.globalCategories[0]}`
          : 'cat:__default__';
      });
    } catch {
      // ignore load failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const onWs = (ev: Event) => {
      const detail = (ev as CustomEvent<{ event?: string }>).detail;
      if (detail?.event === 'stickers:updated') {
        invalidateStickerCollectionsCache();
        void load(true);
      }
    };
    window.addEventListener('nz-ws-event', onWs);
    return () => window.removeEventListener('nz-ws-event', onWs);
  }, [load]);

  const savedUrlSet = new Set(data.savedStickers.map((s) => s.image_url));

  const handleToggleSave = async (e: React.MouseEvent, stk: StickerItem) => {
    e.stopPropagation();
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (busyId === stk.id) return;
    setBusyId(stk.id);
    try {
      if (savedUrlSet.has(stk.image_url)) {
        await api.unsaveSticker(stk.image_url);
      } else {
        await api.saveSticker({
          image_url: stk.image_url,
          sticker_id: stk.id,
          name: stk.name,
          emoji: stk.emoji,
          category: stk.category || (stk.scope === 'global' ? 'Stiker Bawaan' : 'Stiker Buatan Kamu'),
          scope: stk.scope,
          created_by_username: stk.created_by_username || null,
        });
      }
      await load(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePersonal = async (e: React.MouseEvent, stk: StickerItem) => {
    e.stopPropagation();
    if (busyId === stk.id) return;
    setBusyId(stk.id);
    try {
      await api.deleteSticker(stk.id);
      await load(true);
    } finally {
      setBusyId(null);
    }
  };

  const activeCategoryName = tab.startsWith('cat:') ? tab.slice(4) : null;
  const activeList =
    tab === 'saved'
      ? data.savedStickers
      : tab === 'mine'
        ? data.myStickers
        : activeCategoryName === '__default__'
          ? data.globalStickers
          : data.globalStickers.filter(
              (s) => (s.category || 'Stiker Bawaan') === activeCategoryName
            );

  return (
    <>
      <div
        className="w-full rounded-[22px] nz-surface-card overflow-hidden flex flex-col shadow-xl"
        style={{ color: 'var(--nz-text)' }}
      >
        {/* Top WhatsApp-like Sticker Pack / Category Tabs */}
        <div
          className="px-2.5 py-2 border-b flex items-center justify-between gap-1"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar">
            {data.globalCategories.length === 0 ? (
              <button
                type="button"
                onClick={() => setTab('cat:__default__')}
                className={`h-8 px-3 rounded-full text-[11.5px] font-bold flex items-center gap-1 shrink-0 ${
                  tab === 'cat:__default__' ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                }`}
                style={tab !== 'cat:__default__' ? { color: 'var(--nz-text-muted)' } : undefined}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Stiker Bawaan</span>
              </button>
            ) : (
              data.globalCategories.map((cat) => {
                const key = `cat:${cat}`;
                const active = tab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`h-8 px-3 rounded-full text-[11.5px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                      active ? 'nz-btn-3d' : 'nz-btn-3d-soft'
                    }`}
                    style={!active ? { color: 'var(--nz-text-muted)' } : undefined}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>{cat}</span>
                  </button>
                );
              })
            )}

            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`h-8 px-3 rounded-full text-[11.5px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                tab === 'saved' ? 'nz-btn-3d' : 'nz-btn-3d-soft'
              }`}
              style={tab !== 'saved' ? { color: 'var(--nz-text-muted)' } : undefined}
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>Tersimpan</span>
              {data.savedStickers.length > 0 && (
                <span className="text-[10px] opacity-80 tabular-nums">({data.savedStickers.length})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('mine')}
              className={`h-8 px-3 rounded-full text-[11.5px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                tab === 'mine' ? 'nz-btn-3d' : 'nz-btn-3d-soft'
              }`}
              style={tab !== 'mine' ? { color: 'var(--nz-text-muted)' } : undefined}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Stiker Buatan Kamu</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (currentUser.is_guest) {
                  onRequireTelegram?.();
                  return;
                }
                setCreatorOpen(true);
              }}
              className="h-8 px-3 rounded-full nz-btn-3d text-[11.5px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>Bikin</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full nz-card-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text-muted)' }}
              aria-label="Tutup pemilih stiker"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Sticker Grid */}
        <div className="h-[206px] overflow-y-auto p-2.5">
          {loading ? (
            <div className="h-full flex items-center justify-center text-[12px]" style={{ color: 'var(--nz-text-muted)' }}>
              Memuat stiker...
            </div>
          ) : activeList.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-4">
              <Sticker className="w-7 h-7 opacity-60" style={{ color: 'var(--nz-text-muted)' }} />
              <p className="text-[12px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                {tab === 'saved'
                  ? 'Belum ada stiker tersimpan'
                  : tab === 'mine'
                    ? 'Kamu belum bikin stiker di kategori Stiker Buatan Kamu'
                    : 'Belum ada stiker bawaan dari Owner Faiz'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (currentUser.is_guest) {
                    onRequireTelegram?.();
                    return;
                  }
                  setCreatorOpen(true);
                }}
                className="h-8 px-3.5 rounded-full nz-btn-3d text-[11.5px] font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Bikin Stiker Sendiri</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {activeList.map((stk) => {
                const safeImg = sanitizeMediaUrl(stk.image_url);
                if (!safeImg) return null;
                const isSaved = savedUrlSet.has(stk.image_url);
                return (
                  <div
                    key={`${tab}-${stk.id}-${stk.image_url}`}
                    onClick={() => onSelectSticker(stk)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSticker(stk);
                      }
                    }}
                    title={stk.name}
                    className="group relative aspect-square rounded-[14px] p-1.5 flex items-center justify-center cursor-pointer transition-transform active:scale-90 hover:scale-105 hover:bg-white/5"
                  >
                    <img
                      src={safeImg}
                      alt={stk.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]"
                    />
                    {tab === 'mine' ? (
                      <button
                        type="button"
                        disabled={busyId === stk.id}
                        onClick={(e) => handleDeletePersonal(e, stk)}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-label="Hapus stiker"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === stk.id}
                        onClick={(e) => handleToggleSave(e, stk)}
                        className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center transition-opacity ${
                          isSaved
                            ? 'bg-[#FACC15] text-black opacity-95'
                            : 'bg-black/70 text-white opacity-0 group-hover:opacity-100'
                        }`}
                        aria-label={isSaved ? 'Hapus dari tersimpan' : 'Simpan stiker'}
                      >
                        <Bookmark className={`w-2.5 h-2.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {creatorOpen && (
        <StickerCreatorModal
          mode="user"
          onClose={() => setCreatorOpen(false)}
          onCreated={(created) => {
            setCreatorOpen(false);
            setTab('mine');
            setData((prev) => {
              const next: StickerCollectionsState = {
                ...prev,
                myStickers: [created, ...prev.myStickers.filter((s) => s.id !== created.id)],
                savedStickers: [
                  created,
                  ...prev.savedStickers.filter((s) => s.image_url !== created.image_url),
                ],
              };
              cachedStickersState = next;
              lastStickersFetchAt = Date.now();
              return next;
            });
            onSelectSticker(created);
          }}
        />
      )}
    </>
  );
};

interface StickerPreviewSheetProps {
  sticker: {
    id?: string | null;
    image_url: string;
    name?: string | null;
    category?: string | null;
    scope?: string | null;
    creator?: string | null;
  } | null;
  currentUser: Player;
  onClose: () => void;
  onRequireTelegram?: () => void;
  // Optional chat message actions
  onReply?: () => void;
  onReact?: () => void;
  onDeleteForMe?: () => void;
  onDeleteForAll?: () => void;
}

export const StickerPreviewSheet: React.FC<StickerPreviewSheetProps> = ({
  sticker,
  currentUser,
  onClose,
  onRequireTelegram,
  onReply,
  onReact,
  onDeleteForMe,
  onDeleteForAll,
}) => {
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const safeImg = sticker ? sanitizeMediaUrl(sticker.image_url) : null;

  useEffect(() => {
    if (!safeImg) return;
    let cancelled = false;
    void fetchStickerCollections(false)
      .then((res) => {
        if (!cancelled) {
          setIsSaved(res.savedStickers.some((s) => s.image_url === safeImg));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [safeImg]);

  if (!sticker || !safeImg) return null;

  const handleToggleSave = async () => {
    if (currentUser.is_guest) {
      onRequireTelegram?.();
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      if (isSaved) {
        await api.unsaveSticker(safeImg);
        setIsSaved(false);
      } else {
        await api.saveSticker({
          image_url: safeImg,
          sticker_id: sticker.id || undefined,
          name: sticker.name || 'Stiker',
          category: sticker.category || (sticker.scope === 'global' ? 'Stiker Bawaan' : 'Stiker Buatan Kamu'),
          scope: sticker.scope === 'global' ? 'global' : 'personal',
          created_by_username: sticker.creator || null,
        });
        setIsSaved(true);
      }
      invalidateStickerCollectionsCache();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] rounded-t-[28px] sm:rounded-[28px] nz-surface-card overflow-hidden nz-sheet-enter shadow-2xl"
        style={{ color: 'var(--nz-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 flex flex-col items-center text-center gap-3.5">
          <div className="w-full flex items-center justify-between">
            <span className="text-[12px] font-bold" style={{ color: 'var(--nz-text-muted)' }}>
              {sticker.category
                ? `${sticker.category}${sticker.creator ? ` · @${sticker.creator}` : ''}`
                : sticker.scope === 'global'
                  ? 'Stiker Bawaan Mini App'
                  : sticker.creator
                    ? `Stiker oleh @${sticker.creator}`
                    : 'Stiker WhatsApp'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full nz-card-soft flex items-center justify-center"
              style={{ color: 'var(--nz-text-muted)' }}
              aria-label="Tutup preview stiker"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <img
            src={safeImg}
            alt={sticker.name || 'Stiker'}
            referrerPolicy="no-referrer"
            className="w-40 h-40 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.42)]"
          />

          {sticker.name && (
            <div className="text-[14px] font-bold" style={{ color: 'var(--nz-text)' }}>
              {sticker.name}
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleToggleSave}
            className={`w-full h-11 rounded-full text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${
              isSaved ? 'nz-btn-3d-soft' : 'nz-btn-3d'
            }`}
            style={isSaved ? { color: 'var(--nz-accent-text)' } : undefined}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            <span>
              {saving
                ? 'Menyimpan...'
                : isSaved
                  ? 'Tersimpan di Stiker Saya · Hapus'
                  : 'Simpan ke Stiker Saya'}
            </span>
          </button>

          {(onReply || onReact || onDeleteForMe || onDeleteForAll) && (
            <div className="w-full flex items-center gap-1.5 pt-1">
              {onReact && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReact();
                  }}
                  className="flex-1 h-9.5 rounded-full nz-btn-3d-soft text-[12px] font-semibold flex items-center justify-center gap-1"
                  style={{ color: 'var(--nz-text)' }}
                >
                  <Smile className="w-3.5 h-3.5" />
                  <span>Reaksi</span>
                </button>
              )}
              {onReply && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReply();
                  }}
                  className="flex-1 h-9.5 rounded-full nz-btn-3d-soft text-[12px] font-semibold flex items-center justify-center gap-1"
                  style={{ color: 'var(--nz-text)' }}
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>Balas</span>
                </button>
              )}
              {(onDeleteForAll || onDeleteForMe) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onDeleteForAll) onDeleteForAll();
                    else if (onDeleteForMe) onDeleteForMe();
                  }}
                  className="flex-1 h-9.5 rounded-full nz-btn-3d-soft text-[12px] font-semibold text-[#FF453A] flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{onDeleteForAll ? 'Tarik' : 'Hapus'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

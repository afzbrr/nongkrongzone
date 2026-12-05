import React, { useEffect, useState } from 'react';
import { Disc3, Loader2, Music2, Pause, Play, Search, Upload, X } from 'lucide-react';
import type { MusicTrack, ProfileSong } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { audioController, useGlobalAudioState } from '../utils/audioController';

interface MusicPickerModalProps {
  open: boolean;
  title?: string;
  initialTrack?: ProfileSong | null;
  onClose: () => void;
  onSelect: (track: ProfileSong) => void | Promise<void>;
  onRemove?: () => void | Promise<void>;
}

export const MusicPickerModal: React.FC<MusicPickerModalProps> = ({
  open,
  title = 'Pilih Lagu Musik',
  initialTrack = null,
  onClose,
  onSelect,
  onRemove,
}) => {
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [removingTrack, setRemovingTrack] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const audioState = useGlobalAudioState();

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await api.searchMusic(trimmed);
        if (!cancelled) {
          setTracks(res.tracks || []);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Gagal memuat daftar lagu');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, trimmed ? 320 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  const handleClose = () => {
    if (audioState.activeKey?.startsWith('picker:')) {
      audioController.pause(audioState.activeKey);
    }
    onClose();
  };

  const handleSelectTrack = async (track: ProfileSong, trackKey: string) => {
    if (audioState.activeKey?.startsWith('picker:')) {
      audioController.pause(audioState.activeKey);
    }
    setSelectingId(trackKey);
    setError(null);
    try {
      await onSelect(track);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal memasang lagu. Silakan coba lagi.');
    } finally {
      setSelectingId(null);
    }
  };

  const handleRemoveAttached = async () => {
    if (!onRemove || removingTrack) return;
    setRemovingTrack(true);
    setError(null);
    try {
      await onRemove();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus lagu terpasang');
    } finally {
      setRemovingTrack(false);
    }
  };

  const handleUploadCustomAudio = async (file: File) => {
    if (!file) return;
    setUploadingAudio(true);
    setError(null);
    try {
      const up = await uploadMediaFile(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '').trim() || 'Audio Pilihan';
      await handleSelectTrack(
        {
          song_title: cleanName.slice(0, 120),
          song_artist: 'Audio Upload',
          song_url: up.url,
          song_cover_url: null,
        },
        'custom-upload'
      );
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah file audio');
    } finally {
      setUploadingAudio(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[440px] max-h-[86vh] rounded-t-[24px] sm:rounded-[24px] border flex flex-col overflow-hidden nz-sheet-enter"
        style={{
          background: 'var(--nz-card)',
          borderColor: 'var(--nz-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 18%, var(--nz-elevated))',
                color: 'var(--nz-accent-text)',
              }}
            >
              <Music2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                {title}
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                Play & pilih musik — terdengar untuk semua orang
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--nz-elevated)', color: 'var(--nz-text-muted)' }}
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 border-b flex flex-col gap-2.5 shrink-0" style={{ borderColor: 'var(--nz-border)' }}>
          <div className="flex items-center gap-2">
            <div
              className="flex-1 h-10 px-3 rounded-[12px] border flex items-center gap-2"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
              }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--nz-text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul lagu atau artis..."
                className="w-full bg-transparent text-[13px] outline-none"
                style={{ color: 'var(--nz-text)' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[11px] font-semibold px-1.5"
                  style={{ color: 'var(--nz-text-muted)' }}
                >
                  Hapus
                </button>
              )}
            </div>

            <label
              className="h-10 px-3 rounded-[12px] border text-[11.5px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 nz-press"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text)',
              }}
              title="Upload MP3 / M4A dari perangkat"
            >
              {uploadingAudio ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>Upload</span>
              <input
                type="file"
                accept="audio/*"
                disabled={uploadingAudio}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadCustomAudio(f);
                }}
              />
            </label>
          </div>

          {initialTrack?.song_url && (
            <div
              className="px-3 py-2 rounded-[12px] border flex items-center justify-between gap-2 text-[11.5px]"
              style={{
                background: 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-elevated))',
                borderColor: 'color-mix(in srgb, var(--nz-accent) 28%, var(--nz-border))',
              }}
            >
              <div className="min-w-0 truncate">
                <span style={{ color: 'var(--nz-text-muted)' }}>Lagu terpasang: </span>
                <span className="font-bold" style={{ color: 'var(--nz-text)' }}>
                  {initialTrack.song_title} — {initialTrack.song_artist}
                </span>
              </div>
              {onRemove && (
                <button
                  type="button"
                  disabled={removingTrack}
                  onClick={() => void handleRemoveAttached()}
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 hover:bg-white/10 disabled:opacity-50"
                  style={{ color: 'var(--nz-text-muted)' }}
                  aria-label="Hapus lagu terpasang"
                  title="Hapus lagu"
                >
                  {removingTrack ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="text-[11.5px] text-[#FF453A] font-medium px-1">{error}</div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          {!loading && tracks.length > 0 && (
            <div className="px-1 pb-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--nz-text-muted)' }}>
              {query.trim() ? 'Hasil Artis & Lagu Asli' : 'Lagu Populer · Artis Asli'}
            </div>
          )}
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{query.trim() ? 'Mencari lagu artis asli versi full...' : 'Memuat daftar lagu populer...'}</span>
            </div>
          ) : tracks.length === 0 ? (
            <div className="py-12 text-center text-[12.5px]" style={{ color: 'var(--nz-text-muted)' }}>
              Lagu tidak ditemukan. Coba ketik judul/artis lain atau upload file MP3.
            </div>
          ) : (
            tracks.map((track) => {
              const trackKey = `picker:${track.id}`;
              const isActive = audioState.activeKey === trackKey;
              const isPlaying = isActive && audioState.isPlaying;
              const isLoadingAudio = isActive && audioState.isLoading;
              const isChoosing = selectingId === track.id;
              const durSec =
                typeof track.duration_ms === 'number' && track.duration_ms > 0
                  ? Math.round(track.duration_ms / 1000)
                  : 0;
              const durFormatted =
                durSec > 0
                  ? `${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`
                  : '';
              const isFullTrack = Boolean(track.is_full) || durSec >= 45;

              return (
                <div
                  key={track.id}
                  className="p-2.5 rounded-[14px] border flex items-center gap-2.5 transition-colors"
                  style={{
                    background: isActive
                      ? 'color-mix(in srgb, var(--nz-accent) 11%, var(--nz-elevated))'
                      : 'var(--nz-elevated)',
                    borderColor: isActive
                      ? 'color-mix(in srgb, var(--nz-accent) 42%, var(--nz-border))'
                      : 'var(--nz-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void audioController.toggle(trackKey, track.song_url)}
                    className="relative w-11 h-11 rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center border"
                    style={{
                      background: 'var(--nz-card)',
                      borderColor: 'var(--nz-border)',
                    }}
                    aria-label={isPlaying ? 'Jeda lagu' : 'Putar pratinjau'}
                  >
                    {track.song_cover_url ? (
                      <img
                        src={track.song_cover_url}
                        alt={track.song_title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Disc3 className={`w-5 h-5 ${isPlaying ? 'animate-spin' : ''}`} style={{ color: 'var(--nz-accent-text)' }} />
                    )}
                    <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                      {isLoadingAudio ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(selectingId)}
                    onClick={() => void handleSelectTrack(track, track.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer disabled:opacity-50"
                  >
                    <div className="text-[13px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                      {track.song_title}
                    </div>
                    <div className="text-[11.5px] truncate tabular-nums" style={{ color: 'var(--nz-text-muted)' }}>
                      {track.song_artist}
                      {durFormatted ? ` · ${durFormatted}` : ''}
                      {durFormatted ? (isFullTrack ? ' · Full' : ' · Preview 30d') : ''}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(selectingId)}
                    onClick={() => void handleSelectTrack(track, track.id)}
                    className="h-8 px-3.5 rounded-full text-[11.5px] font-bold shrink-0 nz-press disabled:opacity-50"
                    style={{
                      background: 'var(--nz-btn-bg)',
                      color: 'var(--nz-btn-text)',
                    }}
                  >
                    {isChoosing ? '...' : 'Pilih'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

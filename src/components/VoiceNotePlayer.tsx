import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface VoiceNotePlayerProps {
  src: string;
  isMine?: boolean;
  initialDurationSec?: number;
}

const WAVEFORM_BARS = [
  0.35, 0.72, 0.5, 0.9, 0.65, 0.4, 0.82, 0.96, 0.58, 0.76,
  0.44, 0.88, 0.62, 0.48, 0.92, 0.7, 0.52, 0.84, 0.46, 0.68,
  0.38, 0.78, 0.56, 0.42,
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  src,
  isMine = false,
  initialDurationSec,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playerIdRef = useRef(`vn-${Math.random().toString(36).slice(2, 10)}`);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(() =>
    initialDurationSec && Number.isFinite(initialDurationSec) ? initialDurationSec : 0
  );
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    const onOtherPlay = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== playerIdRef.current && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    window.addEventListener('nz-vn-play', onOtherPlay);
    return () => {
      window.removeEventListener('nz-vn-play', onOtherPlay);
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(initialDurationSec && Number.isFinite(initialDurationSec) ? initialDurationSec : 0);
  }, [src, initialDurationSec]);

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      window.dispatchEvent(new CustomEvent('nz-vn-play', { detail: playerIdRef.current }));
      audio.playbackRate = speed;
      try {
        await audio.play();
      } catch {
        setPlaying(false);
      }
    } else {
      audio.pause();
    }
  };

  const cycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(duration) || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const progress =
    Number.isFinite(duration) && duration > 0
      ? Math.max(0, Math.min(1, currentTime / duration))
      : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[205px] max-w-[260px] py-0.5 select-none">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime || 0);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95"
        style={
          isMine
            ? {
                background: 'var(--nz-bubble-mine-text)',
                color: 'var(--nz-bubble-mine-bg)',
              }
            : {
                background: 'var(--nz-btn-bg)',
                color: 'var(--nz-btn-text)',
              }
        }
        aria-label={playing ? 'Jeda pesan suara' : 'Putar pesan suara'}
      >
        {playing ? (
          <Pause className="w-4 h-4 fill-current" strokeWidth={2} />
        ) : (
          <Play className="w-4 h-4 fill-current translate-x-[1px]" strokeWidth={2} />
        )}
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div
          onClick={handleSeek}
          className="h-6 flex items-center gap-[2px] cursor-pointer"
          role="slider"
          aria-label="Progres pesan suara"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration || 0)}
          aria-valuenow={Math.round(currentTime || 0)}
        >
          {WAVEFORM_BARS.map((heightRatio, idx) => {
            const barPos = (idx + 0.5) / WAVEFORM_BARS.length;
            const active = barPos <= progress;
            return (
              <span
                key={idx}
                className="flex-1 rounded-full transition-opacity duration-100"
                style={{
                  height: `${Math.round(heightRatio * 18) + 4}px`,
                  background: isMine ? 'var(--nz-bubble-mine-text)' : 'var(--nz-accent-text)',
                  opacity: active ? 1 : 0.32,
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[10.5px] tabular-nums leading-none opacity-80">
          <span>
            {playing || currentTime > 0
              ? `${formatDuration(currentTime)}${duration > 0 ? ` / ${formatDuration(duration)}` : ''}`
              : duration > 0
                ? formatDuration(duration)
                : 'Pesan suara'}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-black/15 hover:opacity-100"
            aria-label="Ubah kecepatan putar"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
};

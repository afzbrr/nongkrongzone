import { useEffect, useState } from 'react';

export interface AudioPlaybackSnapshot {
  activeKey: string | null;
  activeUrl: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
}

class GlobalAudioController {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<(snap: AudioPlaybackSnapshot) => void>();
  private snapshot: AudioPlaybackSnapshot = {
    activeKey: null,
    activeUrl: null,
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    error: null,
  };

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (this.audio) return this.audio;
    const el = new Audio();
    el.preload = 'auto';
    el.loop = false;

    el.addEventListener('playing', () => {
      this.patch({ isPlaying: true, isLoading: false, error: null });
    });
    el.addEventListener('pause', () => {
      this.patch({ isPlaying: false, isLoading: false });
    });
    el.addEventListener('ended', () => {
      this.patch({ isPlaying: false, isLoading: false, currentTime: 0 });
    });
    el.addEventListener('waiting', () => {
      this.patch({ isLoading: true });
    });
    el.addEventListener('canplay', () => {
      this.patch({ isLoading: false });
    });
    el.addEventListener('timeupdate', () => {
      this.patch({
        currentTime: Number.isFinite(el.currentTime) ? el.currentTime : 0,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
      });
    });
    el.addEventListener('loadedmetadata', () => {
      this.patch({
        duration: Number.isFinite(el.duration) ? el.duration : 0,
      });
    });
    el.addEventListener('error', () => {
      this.patch({
        isPlaying: false,
        isLoading: false,
        error: 'Gagal memutar audio lagu ini',
      });
    });

    this.audio = el;
    return el;
  }

  private patch(partial: Partial<AudioPlaybackSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const fn of this.listeners) {
      fn(this.snapshot);
    }
  }

  getSnapshot(): AudioPlaybackSnapshot {
    return this.snapshot;
  }

  subscribe(fn: (snap: AudioPlaybackSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot);
    return () => {
      this.listeners.delete(fn);
    };
  }

  async toggle(key: string, url: string) {
    const cleanUrl = (url || '').trim();
    if (!cleanUrl) return;
    const el = this.ensureAudio();
    if (!el) return;

    if (this.snapshot.activeKey === key && this.snapshot.activeUrl === cleanUrl) {
      if (this.snapshot.isPlaying && !el.ended) {
        el.pause();
        return;
      }
      try {
        if (el.ended || (Number.isFinite(el.duration) && el.duration > 0 && el.currentTime >= el.duration - 0.25)) {
          el.currentTime = 0;
        }
        this.patch({ isLoading: true, error: null });
        await el.play();
      } catch {
        this.patch({
          isPlaying: false,
          isLoading: false,
          error: 'Ketuk sekali lagi untuk memutar musik',
        });
      }
      return;
    }

    try {
      el.pause();
      el.src = cleanUrl;
      el.currentTime = 0;
      el.muted = false;
      el.volume = 0.85;
      this.patch({
        activeKey: key,
        activeUrl: cleanUrl,
        isPlaying: false,
        isLoading: true,
        currentTime: 0,
        duration: 0,
        error: null,
      });
      await el.play();
    } catch {
      this.patch({
        isPlaying: false,
        isLoading: false,
        error: 'Audio diblokir browser, coba ketuk Play lagi',
      });
    }
  }

  pause(key?: string) {
    if (!this.audio) return;
    if (key && this.snapshot.activeKey !== key) return;
    this.audio.pause();
  }

  stopAll() {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
    }
    this.patch({
      activeKey: null,
      activeUrl: null,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      error: null,
    });
  }
}

export const audioController = new GlobalAudioController();

export function useGlobalAudioState(): AudioPlaybackSnapshot {
  const [snap, setSnap] = useState<AudioPlaybackSnapshot>(() => audioController.getSnapshot());
  useEffect(() => audioController.subscribe(setSnap), []);
  return snap;
}

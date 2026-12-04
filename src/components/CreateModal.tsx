import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Clock,
  Disc3,
  FileText,
  Film,
  Link2,
  Music,
  Pause,
  Play,
  Smile,
  Upload,
  X,
} from 'lucide-react';
import type { Player, Post, ProfileSong } from '../types';
import { api, uploadMediaFile } from '../services/api';
import { THEMES } from '../context/ThemeContext';
import { useKnownUsers } from '../context/KnownUsersContext';
import { audioController, useGlobalAudioState } from '../utils/audioController';
import { AppleEmojiText } from './AppleEmoji';
import { AppleEmojiPicker } from './AppleEmojiPicker';
import { Avatar } from './Avatar';
import { MusicPickerModal } from './MusicPickerModal';
import { MediaVideoPlayer } from './PostMedia';
import { RichCaption } from './RichCaption';

interface CreateModalProps {
  initialMode: 'post' | 'story';
  currentUser: Player;
  allPlayers: Player[];
  onClose: () => void;
  onCreatedPost: (createdPost?: Post) => void;
  onCreatedStory: () => void;
}

type MediaChoice = 'text' | 'image' | 'video';
type StoryDurationHours = 1 | 6 | 12 | 24;

const STORY_DURATIONS: { hours: StoryDurationHours; label: string }[] = [
  { hours: 1, label: '1 Jam' },
  { hours: 6, label: '6 Jam' },
  { hours: 12, label: '12 Jam' },
  { hours: 24, label: '24 Jam' },
];

function getVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';

    const cleanup = () => {
      vid.removeAttribute('src');
      vid.load();
      URL.revokeObjectURL(objectUrl);
    };

    vid.onloadedmetadata = () => {
      const duration = Number.isFinite(vid.duration) ? vid.duration : 0;
      cleanup();
      resolve(duration);
    };

    vid.onerror = () => {
      cleanup();
      reject(new Error('Format video tidak terbaca'));
    };

    vid.src = objectUrl;
  });
}

export const CreateModal: React.FC<CreateModalProps> = ({
  initialMode,
  currentUser,
  allPlayers,
  onClose,
  onCreatedPost,
  onCreatedStory,
}) => {
  const [mode, setMode] = useState<'post' | 'story'>(initialMode);

  // Post state
  const [postKind, setPostKind] = useState<MediaChoice>('text');
  const [caption, setCaption] = useState('');
  const [textPosition, setTextPosition] = useState<'top' | 'bottom'>('bottom');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [postSong, setPostSong] = useState<ProfileSong | null>(null);
  const [musicPickerTarget, setMusicPickerTarget] = useState<'post' | 'story' | null>(null);

  // Story state
  const [storyKind, setStoryKind] = useState<MediaChoice>('text');
  const [storyMediaUrl, setStoryMediaUrl] = useState('');
  const [storyText, setStoryText] = useState('');
  const [selectedThemeId, setSelectedThemeId] = useState(THEMES[0].id);
  const [durationHours, setDurationHours] = useState<StoryDurationHours>(24);
  const [storySong, setStorySong] = useState<ProfileSong | null>(null);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postEmojiOpen, setPostEmojiOpen] = useState(false);
  const [storyEmojiOpen, setStoryEmojiOpen] = useState(false);
  const audioState = useGlobalAudioState();

  const postImageRef = useRef<HTMLInputElement | null>(null);
  const postVideoRef = useRef<HTMLInputElement | null>(null);
  const storyImageRef = useRef<HTMLInputElement | null>(null);
  const storyVideoRef = useRef<HTMLInputElement | null>(null);

  const { registerPlayers, resolveCanonicalUsername } = useKnownUsers();
  const [livePlayers, setLivePlayers] = useState<Player[]>([]);

  const selectedTheme = useMemo(
    () => THEMES.find((t) => t.id === selectedThemeId) || THEMES[0],
    [selectedThemeId]
  );

  const mentionPool = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of allPlayers) {
      if (p?.username) map.set(p.username.toLowerCase(), p);
    }
    for (const p of livePlayers) {
      if (p?.username && !map.has(p.username.toLowerCase())) {
        map.set(p.username.toLowerCase(), p);
      }
    }
    return Array.from(map.values());
  }, [allPlayers, livePlayers]);

  const mentionQuery = useMemo(() => {
    const match = caption.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    return match ? match[1].toLowerCase() : null;
  }, [caption]);

  const storyMentionQuery = useMemo(() => {
    const match = storyText.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    return match ? match[1].toLowerCase() : null;
  }, [storyText]);

  const activeQuery = mode === 'post' ? mentionQuery : storyMentionQuery;

  useEffect(() => {
    if (!activeQuery || activeQuery.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .getPlayers(activeQuery)
        .then((res) => {
          if (!cancelled && Array.isArray(res?.players)) {
            registerPlayers(res.players);
            setLivePlayers(res.players);
          }
        })
        .catch(() => {});
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeQuery, registerPlayers]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    return mentionPool
      .filter(
        (p) =>
          p.username.toLowerCase().includes(mentionQuery) ||
          p.name.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 5);
  }, [mentionPool, mentionQuery]);

  const storyMentionCandidates = useMemo(() => {
    if (storyMentionQuery === null) return [];
    return mentionPool
      .filter(
        (p) =>
          p.username.toLowerCase().includes(storyMentionQuery) ||
          p.name.toLowerCase().includes(storyMentionQuery)
      )
      .slice(0, 5);
  }, [mentionPool, storyMentionQuery]);

  const insertMention = (username: string) => {
    setCaption((prev) => prev.replace(/@([a-zA-Z0-9_]*)$/, `@${username} `));
  };

  const insertStoryMention = (username: string) => {
    setStoryText((prev) => prev.replace(/@([a-zA-Z0-9_]*)$/, `@${username} `));
  };

  const extractTaggedUsernames = (rawText: string): string[] => {
    const matches = rawText.match(/(?:^|\s)@([a-zA-Z0-9_]+)/g) || [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const m of matches) {
      const clean = m.trim().slice(1);
      const canonical = resolveCanonicalUsername(clean);
      if (canonical && !seen.has(canonical.toLowerCase())) {
        seen.add(canonical.toLowerCase());
        out.push(canonical);
      }
    }
    return out;
  };

  const handleSelectPostKind = (kind: MediaChoice) => {
    setError(null);
    if (kind !== postKind) {
      setPostMediaUrl('');
      setShowUrlInput(false);
      setUrlInput('');
    }
    setPostKind(kind);
  };

  const handleSelectStoryKind = (kind: MediaChoice) => {
    setError(null);
    if (kind !== storyKind) {
      setStoryMediaUrl('');
    }
    setStoryKind(kind);
  };

  const handleUploadPostImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Pilih file foto yang valid');
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const res = await uploadMediaFile(file);
      setPostMediaUrl(res.url);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah foto');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadPostVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('video/')) {
      setError('Pilih file video yang valid');
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const duration = await getVideoDurationSeconds(file);
      if (duration > 60) {
        setError('Durasi video postingan maksimal 60 detik');
        setUploading(false);
        e.target.value = '';
        return;
      }
      const res = await uploadMediaFile(file);
      setPostMediaUrl(res.url);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah video');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadStoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Pilih file foto yang valid');
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const res = await uploadMediaFile(file);
      setStoryMediaUrl(res.url);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah foto story');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadStoryVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('video/')) {
      setError('Pilih file video yang valid');
      e.target.value = '';
      return;
    }
    setUploading(true);
    try {
      const duration = await getVideoDurationSeconds(file);
      if (duration > 15) {
        setError('Durasi video story maksimal 15 detik');
        setUploading(false);
        e.target.value = '';
        return;
      }
      const res = await uploadMediaFile(file);
      setStoryMediaUrl(res.url);
    } catch (err: any) {
      setError(err?.message || 'Gagal mengunggah video story');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    return () => {
      audioController.pause('composer:post');
      audioController.pause('composer:story');
    };
  }, []);

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setPostMediaUrl(trimmed);
    setUrlInput('');
    setShowUrlInput(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploading) return;
    setError(null);
    setSubmitting(true);
    audioController.pause('composer:post');
    audioController.pause('composer:story');

    try {
      if (mode === 'post') {
        let createdRes: { post: Post };
        const tagged = extractTaggedUsernames(caption.trim());
        const songPayload = postSong?.song_url
          ? {
              song_title: postSong.song_title,
              song_artist: postSong.song_artist,
              song_url: postSong.song_url,
              song_cover_url: postSong.song_cover_url || undefined,
            }
          : {};
        if (postKind === 'text') {
          if (!caption.trim()) {
            setError('Tulis isi postingan terlebih dahulu');
            setSubmitting(false);
            return;
          }
          createdRes = await api.createPost({
            caption: caption.trim(),
            media_urls: [],
            media_type: 'text',
            ...(tagged.length > 0 ? { tagged_usernames: tagged } : {}),
            ...songPayload,
          });
        } else {
          if (!postMediaUrl.trim()) {
            setError(postKind === 'video' ? 'Pilih 1 video dulu (maks 60 detik)' : 'Pilih 1 foto dulu');
            setSubmitting(false);
            return;
          }
          createdRes = await api.createPost({
            caption: caption.trim(),
            media_urls: [postMediaUrl.trim()],
            media_type: postKind,
            text_position: textPosition,
            ...(tagged.length > 0 ? { tagged_usernames: tagged } : {}),
            ...songPayload,
          });
        }
        onCreatedPost(createdRes.post);
        onClose();
      } else {
        const storySongPayload = storySong?.song_url
          ? {
              song_title: storySong.song_title,
              song_artist: storySong.song_artist,
              song_url: storySong.song_url,
              song_cover_url: storySong.song_cover_url || undefined,
            }
          : {};
        if (storyKind === 'text') {
          if (!storyText.trim()) {
            setError('Tulis teks story terlebih dahulu');
            setSubmitting(false);
            return;
          }
          await api.createStory({
            media_type: 'text',
            media_url: null,
            text: storyText.trim(),
            caption: storyText.trim(),
            bg_color: selectedTheme.bg,
            duration_hours: durationHours,
            ...storySongPayload,
          });
        } else {
          if (!storyMediaUrl.trim()) {
            setError(storyKind === 'video' ? 'Pilih 1 video story (maks 15 detik)' : 'Pilih 1 foto story');
            setSubmitting(false);
            return;
          }
          await api.createStory({
            media_url: storyMediaUrl.trim(),
            media_type: storyKind,
            text: storyText.trim() || undefined,
            caption: storyText.trim() || undefined,
            bg_color: '#000000',
            duration_hours: durationHours,
            ...storySongPayload,
          });
        }
        onCreatedStory();
        onClose();
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal mempublikasikan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center">
      <div
        className="w-full max-w-[480px] max-h-[92dvh] border rounded-t-[28px] sm:rounded-[26px] flex flex-col overflow-hidden nz-sheet-enter shadow-2xl"
        style={{ background: 'var(--nz-modal-bg)', borderColor: 'var(--nz-border)' }}
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span
            className="w-10 h-1 rounded-full opacity-40"
            style={{ background: 'var(--nz-text-muted)' }}
          />
        </div>

        {/* Header */}
        <div
          className="px-4 h-14 border-b flex items-center justify-between shrink-0 nz-glass-bar"
          style={{ borderColor: 'var(--nz-border)' }}
        >
          <div
            className="flex items-center gap-1 p-1 rounded-[14px] border"
            style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('post');
              }}
              className="px-3.5 py-1.5 text-[12px] font-bold rounded-[10px] transition-all nz-press"
              style={
                mode === 'post'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Postingan
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('story');
              }}
              className="px-3.5 py-1.5 text-[12px] font-bold rounded-[10px] transition-all nz-press"
              style={
                mode === 'story'
                  ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                  : { color: 'var(--nz-text-muted)' }
              }
            >
              Story
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-[12px] border flex items-center justify-center nz-press"
            style={{
              background: 'var(--nz-elevated)',
              borderColor: 'var(--nz-border)',
              color: 'var(--nz-text-muted)',
            }}
            aria-label="Tutup"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex-1 p-4 flex flex-col gap-3.5">
            {error && (
              <div className="px-3.5 py-2.5 rounded-[14px] border border-[#FF453A]/40 bg-[#FF453A]/10 text-[12px] font-medium text-[#FF453A]">
                {error}
              </div>
            )}

            {mode === 'post' ? (
              <>
                <div
                  className="rounded-[20px] border p-3.5 flex flex-col gap-2.5"
                  style={{
                    background: 'color-mix(in srgb, var(--nz-elevated) 72%, var(--nz-card))',
                    borderColor: 'var(--nz-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar player={currentUser} size={36} />
                    <div className="min-w-0">
                      <div className="font-display text-[13.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        <AppleEmojiText text={currentUser.name} />
                      </div>
                      <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                        @{currentUser.username}
                      </div>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Lagi nongkrong di mana? Ketik @username untuk tag teman..."
                    className="w-full bg-transparent text-[14px] leading-[1.55] focus:outline-none resize-none placeholder:opacity-65"
                    style={{ color: 'var(--nz-text)' }}
                  />

                  <div
                    className="pt-2 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'color-mix(in srgb, var(--nz-border) 75%, transparent)' }}
                  >
                    <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                      Gunakan @ untuk tag teman
                    </span>
                    <button
                      type="button"
                      onClick={() => setPostEmojiOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[11px] border text-[11.5px] font-semibold nz-press"
                      style={{
                        background: postEmojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-card)',
                        color: postEmojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text)',
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      <Smile className="w-3.5 h-3.5" />
                      <span>Emoji iPhone</span>
                    </button>
                  </div>
                </div>

                {postEmojiOpen && (
                  <AppleEmojiPicker
                    onSelect={(emoji) => setCaption((prev) => `${prev}${emoji}`)}
                    onClose={() => setPostEmojiOpen(false)}
                  />
                )}

                {caption.includes('@') && (
                  <div
                    className="px-3.5 py-2 rounded-[14px] border flex flex-col gap-1"
                    style={{
                      background: 'color-mix(in srgb, var(--nz-elevated) 60%, var(--nz-card))',
                      borderColor: 'var(--nz-border)',
                    }}
                  >
                    <span className="text-[10.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                      Pratinjau Tag Akun (biru = ada di mini app)
                    </span>
                    <RichCaption
                      text={caption}
                      allowMentionPreview
                      className="text-[13px] leading-[1.45]"
                    />
                  </div>
                )}

                {mentionCandidates.length > 0 && (
                  <div className="rounded-[16px] nz-surface-card overflow-hidden">
                    {mentionCandidates.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => insertMention(p.username)}
                        className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left border-b last:border-b-0 hover:opacity-90"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <Avatar player={p} size={28} />
                        <span className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {p.name}
                        </span>
                        <span className="text-[12px] font-semibold text-[#38BDF8]">
                          @{p.username}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* 3 Post Choices: Teks | Foto | Video */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'text', label: 'Teks', icon: FileText },
                      { id: 'image', label: 'Foto', icon: Camera },
                      { id: 'video', label: 'Video', icon: Film },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = postKind === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectPostKind(item.id)}
                        className="h-11 rounded-[14px] border text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all nz-press"
                        style={
                          active
                            ? {
                                background: 'var(--nz-btn-bg)',
                                color: 'var(--nz-btn-text)',
                                borderColor: 'transparent',
                                boxShadow: '0 8px 18px -10px var(--nz-accent)',
                              }
                            : {
                                background: 'var(--nz-elevated)',
                                borderColor: 'var(--nz-border)',
                                color: 'var(--nz-text)',
                              }
                        }
                      >
                        <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {(postKind === 'image' || postKind === 'video') && (
                  <div
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[16px] border"
                    style={{ background: 'var(--nz-elevated)', borderColor: 'var(--nz-border)' }}
                  >
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                      Posisi Teks
                    </span>
                    <div
                      className="inline-flex items-center gap-1 p-1 rounded-[12px] border"
                      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                    >
                      <button
                        type="button"
                        onClick={() => setTextPosition('top')}
                        className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-bold inline-flex items-center gap-1 transition-all nz-press"
                        style={
                          textPosition === 'top'
                            ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                            : { color: 'var(--nz-text-muted)' }
                        }
                      >
                        <ArrowUp className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Di Atas</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTextPosition('bottom')}
                        className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-bold inline-flex items-center gap-1 transition-all nz-press"
                        style={
                          textPosition === 'bottom'
                            ? { background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }
                            : { color: 'var(--nz-text-muted)' }
                        }
                      >
                        <ArrowDown className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>Di Bawah</span>
                      </button>
                    </div>
                  </div>
                )}

                <input
                  ref={postImageRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadPostImage}
                  className="hidden"
                />
                <input
                  ref={postVideoRef}
                  type="file"
                  accept="video/*"
                  onChange={handleUploadPostVideo}
                  className="hidden"
                />

                {postKind === 'image' && (
                  <div className="flex flex-col gap-2">
                    {postMediaUrl ? (
                      <div
                        className="relative rounded-[18px] overflow-hidden border bg-black flex items-center justify-center"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <img
                          src={postMediaUrl}
                          alt="Preview Foto"
                          referrerPolicy="no-referrer"
                          className="w-full h-auto max-h-[280px] sm:max-h-[320px] object-contain mx-auto block bg-black"
                        />
                        <button
                          type="button"
                          onClick={() => setPostMediaUrl('')}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-[10px] bg-black/80 text-white flex items-center justify-center border border-white/20 nz-press"
                          aria-label="Hapus foto"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => postImageRef.current?.click()}
                        disabled={uploading}
                        className="w-full py-8 px-4 rounded-[18px] border border-dashed flex flex-col items-center justify-center gap-2.5 disabled:opacity-50 nz-press"
                        style={{
                          background: 'color-mix(in srgb, var(--nz-elevated) 75%, var(--nz-card))',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 65%, var(--nz-accent) 35%)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        <span
                          className="w-11 h-11 rounded-[14px] flex items-center justify-center"
                          style={{
                            background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-card))',
                            color: 'var(--nz-accent-text)',
                          }}
                        >
                          <Upload className="w-5 h-5" strokeWidth={1.9} />
                        </span>
                        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {uploading ? 'Mengunggah foto...' : 'Pilih 1 Foto (Ukuran Asli, Tanpa Crop)'}
                        </span>
                      </button>
                    )}

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setShowUrlInput((v) => !v)}
                        className="text-[11.5px] font-semibold flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--nz-accent-text)' }}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Pakai URL foto</span>
                      </button>
                    </div>
                  </div>
                )}

                {postKind === 'video' && (
                  <div className="flex flex-col gap-2">
                    {postMediaUrl ? (
                      <div
                        className="relative rounded-[18px] overflow-hidden border bg-black"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <MediaVideoPlayer src={postMediaUrl} maxHeightClass="max-h-[280px] sm:max-h-[320px]" />
                        <button
                          type="button"
                          onClick={() => setPostMediaUrl('')}
                          className="absolute top-3 left-3 w-8 h-8 rounded-[10px] bg-black/80 text-white flex items-center justify-center border border-white/20 z-20 nz-press"
                          aria-label="Hapus video"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => postVideoRef.current?.click()}
                        disabled={uploading}
                        className="w-full py-8 px-4 rounded-[18px] border border-dashed flex flex-col items-center justify-center gap-2.5 disabled:opacity-50 nz-press"
                        style={{
                          background: 'color-mix(in srgb, var(--nz-elevated) 75%, var(--nz-card))',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 65%, var(--nz-accent) 35%)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        <span
                          className="w-11 h-11 rounded-[14px] flex items-center justify-center"
                          style={{
                            background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-card))',
                            color: 'var(--nz-accent-text)',
                          }}
                        >
                          <Film className="w-5 h-5" strokeWidth={1.9} />
                        </span>
                        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {uploading ? 'Memeriksa & mengunggah video...' : 'Pilih 1 Video (Maks 60 Detik)'}
                        </span>
                      </button>
                    )}

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setShowUrlInput((v) => !v)}
                        className="text-[11.5px] font-semibold flex items-center gap-1 hover:underline"
                        style={{ color: 'var(--nz-accent-text)' }}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Pakai URL video</span>
                      </button>
                    </div>
                  </div>
                )}

                {showUrlInput && postKind !== 'text' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder={postKind === 'video' ? 'https://... (.mp4/.webm)' : 'https://... (URL foto)'}
                      className="flex-1 border rounded-[12px] px-3.5 py-2 text-[12.5px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="h-9 px-3.5 rounded-[12px] text-[12px] font-bold nz-press"
                      style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
                    >
                      Pakai
                    </button>
                  </div>
                )}

                {/* Post Song Selector */}
                {postSong ? (
                  <div
                    className="p-2.5 rounded-[16px] border flex items-center gap-2.5"
                    style={{
                      background: 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-elevated))',
                      borderColor: 'color-mix(in srgb, var(--nz-accent) 36%, var(--nz-border))',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void audioController.toggle('composer:post', postSong.song_url)}
                      className="relative w-10 h-10 rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center border"
                      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      aria-label="Putar lagu postingan"
                    >
                      {postSong.song_cover_url ? (
                        <img
                          src={postSong.song_cover_url}
                          alt={postSong.song_title}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Disc3
                          className={`w-4 h-4 ${
                            audioState.activeKey === 'composer:post' && audioState.isPlaying ? 'animate-spin' : ''
                          }`}
                          style={{ color: 'var(--nz-accent-text)' }}
                        />
                      )}
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                        {audioState.activeKey === 'composer:post' && audioState.isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        {postSong.song_title}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                        {postSong.song_artist} · Terdengar untuk semua
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMusicPickerTarget('post')}
                      className="px-2.5 py-1 rounded-[10px] text-[11px] font-bold border nz-press"
                      style={{
                        background: 'var(--nz-card)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        audioController.pause('composer:post');
                        setPostSong(null);
                      }}
                      className="w-7 h-7 rounded-full flex items-center justify-center"
                      style={{ background: 'var(--nz-card)', color: 'var(--nz-text-muted)' }}
                      aria-label="Hapus lagu postingan"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMusicPickerTarget('post')}
                    className="h-10 px-3.5 rounded-[14px] border flex items-center justify-between gap-2 text-[12.5px] font-semibold nz-press"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Music className="w-4 h-4" style={{ color: 'var(--nz-accent-text)' }} />
                      <span>Tambah Lagu Musik (Opsional)</span>
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--nz-accent-text)' }}>
                      Pilih Lagu
                    </span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <Avatar player={currentUser} size={32} />
                  <div className="min-w-0">
                    <div className="font-display text-[13px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                      <AppleEmojiText text={currentUser.name} />
                    </div>
                    <div className="text-[11.5px]" style={{ color: 'var(--nz-text-muted)' }}>
                      @{currentUser.username} · Story
                    </div>
                  </div>
                </div>

                {/* 3 Story Choices: Teks | Foto | Video */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'text', label: 'Teks', icon: FileText },
                      { id: 'image', label: 'Foto', icon: Camera },
                      { id: 'video', label: 'Video', icon: Film },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = storyKind === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectStoryKind(item.id)}
                        className="h-11 rounded-[14px] border text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all nz-press"
                        style={
                          active
                            ? {
                                background: 'var(--nz-btn-bg)',
                                color: 'var(--nz-btn-text)',
                                borderColor: 'transparent',
                                boxShadow: '0 8px 18px -10px var(--nz-accent)',
                              }
                            : {
                                background: 'var(--nz-elevated)',
                                borderColor: 'var(--nz-border)',
                                color: 'var(--nz-text)',
                              }
                        }
                      >
                        <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <input
                  ref={storyImageRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadStoryImage}
                  className="hidden"
                />
                <input
                  ref={storyVideoRef}
                  type="file"
                  accept="video/*"
                  onChange={handleUploadStoryVideo}
                  className="hidden"
                />

                {storyKind === 'text' ? (
                  <>
                    {/* Live Story Text Preview */}
                    <div
                      className="w-full min-h-[210px] rounded-[20px] border p-5 flex items-center justify-center text-center transition-all shadow-inner"
                      style={{
                        background: selectedTheme.bg,
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      {storyText.trim() ? (
                        <RichCaption
                          text={storyText.trim()}
                          allowMentionPreview
                          isLightSurface={selectedTheme.isLight}
                          className="font-display text-[19px] font-bold leading-[1.35] break-words max-w-full"
                          textStyle={{ color: selectedTheme.isLight ? '#111111' : '#FFFFFF' }}
                          linkStyle={{ color: selectedTheme.isLight ? '#0284C7' : '#7DD3FC' }}
                        />
                      ) : (
                        <p
                          className="font-display text-[19px] font-bold leading-[1.35] break-words max-w-full"
                          style={{ color: selectedTheme.isLight ? '#111111' : '#FFFFFF' }}
                        >
                          Tulis sesuatu untuk Story kamu...
                        </p>
                      )}
                    </div>

                    {/* Theme Color Picker */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                        Pilih Warna Background ({selectedTheme.name})
                      </span>
                      <div className="grid grid-cols-6 gap-2">
                        {THEMES.map((t) => {
                          const isSelected = t.id === selectedThemeId;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedThemeId(t.id)}
                              title={t.name}
                              aria-label={`Background ${t.name}`}
                              className="h-9 rounded-[12px] border flex items-center justify-center nz-press"
                              style={{
                                background: t.bg,
                                borderColor: isSelected ? 'var(--nz-accent)' : 'var(--nz-border)',
                                boxShadow: isSelected ? '0 0 0 2px var(--nz-accent)' : undefined,
                              }}
                            >
                              {isSelected && (
                                <Check
                                  className="w-4 h-4"
                                  style={{ color: t.isLight ? '#111111' : '#FFFFFF' }}
                                  strokeWidth={2.5}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="rounded-[18px] border p-3 flex flex-col gap-2"
                      style={{
                        background: 'color-mix(in srgb, var(--nz-elevated) 72%, var(--nz-card))',
                        borderColor: 'var(--nz-border)',
                      }}
                    >
                      <textarea
                        rows={3}
                        value={storyText}
                        onChange={(e) => setStoryText(e.target.value)}
                        placeholder="Tulis teks story... (ketik @username untuk tag akun)"
                        className="w-full bg-transparent text-[13.5px] leading-[1.5] focus:outline-none resize-none"
                        style={{ color: 'var(--nz-text)' }}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px]" style={{ color: 'var(--nz-text-muted)' }}>
                          Ketik @ untuk tag teman
                        </span>
                        <button
                          type="button"
                          onClick={() => setStoryEmojiOpen((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[11px] border text-[11.5px] font-semibold nz-press"
                          style={{
                            background: storyEmojiOpen ? 'var(--nz-btn-bg)' : 'var(--nz-card)',
                            color: storyEmojiOpen ? 'var(--nz-btn-text)' : 'var(--nz-text)',
                            borderColor: 'var(--nz-border)',
                          }}
                        >
                          <Smile className="w-3.5 h-3.5" />
                          <span>Emoji iPhone</span>
                        </button>
                      </div>
                    </div>
                    {storyMentionCandidates.length > 0 && (
                      <div className="rounded-[16px] nz-surface-card overflow-hidden">
                        {storyMentionCandidates.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => insertStoryMention(p.username)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left border-b last:border-b-0 hover:opacity-90"
                            style={{ borderColor: 'var(--nz-border)' }}
                          >
                            <Avatar player={p} size={28} />
                            <span className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                              {p.name}
                            </span>
                            <span className="text-[12px] font-semibold text-[#38BDF8]">
                              @{p.username}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {storyEmojiOpen && (
                      <AppleEmojiPicker
                        onSelect={(emoji) => setStoryText((prev) => `${prev}${emoji}`)}
                        onClose={() => setStoryEmojiOpen(false)}
                      />
                    )}
                  </>
                ) : storyKind === 'image' ? (
                  <>
                    {storyMediaUrl ? (
                      <div
                        className="relative rounded-[18px] overflow-hidden border bg-black flex items-center justify-center"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <img
                          src={storyMediaUrl}
                          alt="Preview Story"
                          referrerPolicy="no-referrer"
                          className="w-full h-auto max-h-[320px] sm:max-h-[360px] object-contain mx-auto block bg-black"
                        />
                        {storyText.trim() && (
                          <div className="absolute bottom-3 inset-x-3 flex justify-center pointer-events-none">
                            <span className="px-3 py-1.5 rounded-[12px] bg-black/65 backdrop-blur-xs text-white text-[13px] text-center max-w-full break-words">
                              <RichCaption
                                text={storyText.trim()}
                                inline
                                allowMentionPreview
                                isLightSurface={false}
                                textStyle={{ color: '#FFFFFF' }}
                                linkStyle={{ color: '#7DD3FC' }}
                              />
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setStoryMediaUrl('')}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-[10px] bg-black/80 text-white flex items-center justify-center border border-white/20 nz-press"
                          aria-label="Hapus foto story"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => storyImageRef.current?.click()}
                        disabled={uploading}
                        className="w-full py-10 px-4 rounded-[18px] border border-dashed flex flex-col items-center justify-center gap-2.5 disabled:opacity-50 nz-press"
                        style={{
                          background: 'color-mix(in srgb, var(--nz-elevated) 75%, var(--nz-card))',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 65%, var(--nz-accent) 35%)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        <span
                          className="w-11 h-11 rounded-[14px] flex items-center justify-center"
                          style={{
                            background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-card))',
                            color: 'var(--nz-accent-text)',
                          }}
                        >
                          <Camera className="w-5 h-5" strokeWidth={1.9} />
                        </span>
                        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {uploading ? 'Mengunggah foto...' : 'Pilih 1 Foto Story (Ukuran Asli)'}
                        </span>
                      </button>
                    )}

                    <input
                      type="text"
                      value={storyText}
                      onChange={(e) => setStoryText(e.target.value)}
                      placeholder="Tambahkan teks di bawah foto, ketik @username untuk tag..."
                      className="w-full border rounded-[14px] px-3.5 py-2.5 text-[13px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    {storyMentionCandidates.length > 0 && (
                      <div className="rounded-[16px] nz-surface-card overflow-hidden">
                        {storyMentionCandidates.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => insertStoryMention(p.username)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left border-b last:border-b-0 hover:opacity-90"
                            style={{ borderColor: 'var(--nz-border)' }}
                          >
                            <Avatar player={p} size={28} />
                            <span className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                              {p.name}
                            </span>
                            <span className="text-[12px] font-semibold text-[#38BDF8]">
                              @{p.username}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {storyMediaUrl ? (
                      <div
                        className="relative rounded-[18px] overflow-hidden border bg-black"
                        style={{ borderColor: 'var(--nz-border)' }}
                      >
                        <MediaVideoPlayer src={storyMediaUrl} maxHeightClass="max-h-[320px] sm:max-h-[360px]" />
                        {storyText.trim() && (
                          <div className="px-3 py-2 bg-black/75 border-t border-white/10 text-center text-white text-[12.5px]">
                            <RichCaption
                              text={storyText.trim()}
                              inline
                              allowMentionPreview
                              isLightSurface={false}
                              textStyle={{ color: '#FFFFFF' }}
                              linkStyle={{ color: '#7DD3FC' }}
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setStoryMediaUrl('')}
                          className="absolute top-3 left-3 w-8 h-8 rounded-[10px] bg-black/80 text-white flex items-center justify-center border border-white/20 z-20 nz-press"
                          aria-label="Hapus video story"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => storyVideoRef.current?.click()}
                        disabled={uploading}
                        className="w-full py-10 px-4 rounded-[18px] border border-dashed flex flex-col items-center justify-center gap-2.5 disabled:opacity-50 nz-press"
                        style={{
                          background: 'color-mix(in srgb, var(--nz-elevated) 75%, var(--nz-card))',
                          borderColor: 'color-mix(in srgb, var(--nz-border) 65%, var(--nz-accent) 35%)',
                          color: 'var(--nz-text-muted)',
                        }}
                      >
                        <span
                          className="w-11 h-11 rounded-[14px] flex items-center justify-center"
                          style={{
                            background: 'color-mix(in srgb, var(--nz-accent) 16%, var(--nz-card))',
                            color: 'var(--nz-accent-text)',
                          }}
                        >
                          <Film className="w-5 h-5" strokeWidth={1.9} />
                        </span>
                        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                          {uploading ? 'Memeriksa & mengunggah video...' : 'Pilih 1 Video Story (Maks 15 Detik)'}
                        </span>
                      </button>
                    )}

                    <input
                      type="text"
                      value={storyText}
                      onChange={(e) => setStoryText(e.target.value)}
                      placeholder="Tambahkan teks di bawah video, ketik @username untuk tag..."
                      className="w-full border rounded-[14px] px-3.5 py-2.5 text-[13px] focus:outline-none"
                      style={{
                        background: 'var(--nz-elevated)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    />
                    {storyMentionCandidates.length > 0 && (
                      <div className="rounded-[16px] nz-surface-card overflow-hidden">
                        {storyMentionCandidates.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => insertStoryMention(p.username)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left border-b last:border-b-0 hover:opacity-90"
                            style={{ borderColor: 'var(--nz-border)' }}
                          >
                            <Avatar player={p} size={28} />
                            <span className="text-[13px] font-semibold" style={{ color: 'var(--nz-text)' }}>
                              {p.name}
                            </span>
                            <span className="text-[12px] font-semibold text-[#38BDF8]">
                              @{p.username}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {/* Mandatory Story Duration Picker: 1 Jam | 6 Jam | 12 Jam | 24 Jam */}
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: 'var(--nz-text-muted)' }}>
                    <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Durasi Story</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {STORY_DURATIONS.map((opt) => {
                      const active = durationHours === opt.hours;
                      return (
                        <button
                          key={opt.hours}
                          type="button"
                          onClick={() => setDurationHours(opt.hours)}
                          className="h-9 rounded-[12px] border text-[12px] font-bold transition-all nz-press"
                          style={
                            active
                              ? {
                                  background: 'var(--nz-btn-bg)',
                                  color: 'var(--nz-btn-text)',
                                  borderColor: 'transparent',
                                }
                              : {
                                  background: 'var(--nz-elevated)',
                                  borderColor: 'var(--nz-border)',
                                  color: 'var(--nz-text)',
                                }
                          }
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Story Music Picker Section */}
                {storySong ? (
                  <div
                    className="p-2.5 rounded-[16px] border flex items-center gap-2.5"
                    style={{
                      background: 'color-mix(in srgb, var(--nz-accent) 10%, var(--nz-elevated))',
                      borderColor: 'color-mix(in srgb, var(--nz-accent) 36%, var(--nz-border))',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => void audioController.toggle('composer:story', storySong.song_url)}
                      className="relative w-10 h-10 rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center border"
                      style={{ background: 'var(--nz-card)', borderColor: 'var(--nz-border)' }}
                      aria-label="Putar lagu story"
                    >
                      {storySong.song_cover_url ? (
                        <img
                          src={storySong.song_cover_url}
                          alt={storySong.song_title}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Disc3
                          className={`w-4 h-4 ${
                            audioState.activeKey === 'composer:story' && audioState.isPlaying ? 'animate-spin' : ''
                          }`}
                          style={{ color: 'var(--nz-accent-text)' }}
                        />
                      )}
                      <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                        {audioState.activeKey === 'composer:story' && audioState.isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold truncate" style={{ color: 'var(--nz-text)' }}>
                        {storySong.song_title}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--nz-text-muted)' }}>
                        {storySong.song_artist} · Musik Story
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMusicPickerTarget('story')}
                      className="px-2.5 py-1 rounded-[10px] text-[11px] font-bold border nz-press"
                      style={{
                        background: 'var(--nz-card)',
                        borderColor: 'var(--nz-border)',
                        color: 'var(--nz-text)',
                      }}
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        audioController.pause('composer:story');
                        setStorySong(null);
                      }}
                      className="w-7 h-7 rounded-full flex items-center justify-center"
                      style={{ background: 'var(--nz-card)', color: 'var(--nz-text-muted)' }}
                      aria-label="Hapus musik story"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMusicPickerTarget('story')}
                    className="h-10 px-3.5 rounded-[14px] border flex items-center justify-between gap-2 text-[12.5px] font-semibold nz-press"
                    style={{
                      background: 'var(--nz-elevated)',
                      borderColor: 'var(--nz-border)',
                      color: 'var(--nz-text)',
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Music className="w-4 h-4" style={{ color: 'var(--nz-accent-text)' }} />
                      <span>Tambah Musik Story (Opsional)</span>
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--nz-accent-text)' }}>
                      Pilih Lagu
                    </span>
                  </button>
                )}
              </>
            )}
          </div>

          <div
            className="px-4 py-3 pb-safe border-t nz-glass-bar flex items-center justify-end gap-2.5 shrink-0"
            style={{ borderColor: 'var(--nz-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-[14px] border text-[13px] font-semibold nz-press"
              style={{
                background: 'var(--nz-elevated)',
                borderColor: 'var(--nz-border)',
                color: 'var(--nz-text-muted)',
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="h-11 px-6 rounded-[14px] text-[13px] font-bold hover:opacity-95 disabled:opacity-40 shadow-md nz-press"
              style={{ background: 'var(--nz-btn-bg)', color: 'var(--nz-btn-text)' }}
            >
              {submitting ? 'Memproses...' : mode === 'post' ? 'Bagikan' : 'Terbitkan Story'}
            </button>
          </div>
        </form>
      </div>

      <MusicPickerModal
        open={musicPickerTarget !== null}
        title={musicPickerTarget === 'post' ? 'Pilih Lagu Postingan' : 'Pilih Lagu Story'}
        initialTrack={musicPickerTarget === 'post' ? postSong : storySong}
        onClose={() => setMusicPickerTarget(null)}
        onSelect={(track) => {
          if (musicPickerTarget === 'post') {
            setPostSong(track);
          } else {
            setStorySong(track);
          }
        }}
      />
    </div>
  );
};

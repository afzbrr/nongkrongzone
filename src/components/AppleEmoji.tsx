import React, { useMemo, useState } from 'react';

const APPLE_CDN_BASE = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64';

/**
 * Convert a Unicode emoji grapheme into candidate emoji-datasource-apple filenames.
 * E.g. "❤️" -> ["2764-fe0f", "2764"], "👍" -> ["1f44d", "1f44d-fe0f"], "🪄" -> ["1fa84"]
 */
function getAppleEmojiCandidates(emoji: string): string[] {
  const codePoints: number[] = [];
  for (const char of emoji) {
    const cp = char.codePointAt(0);
    if (cp !== undefined) codePoints.push(cp);
  }
  if (codePoints.length === 0) return [];

  const toHex = (cps: number[]) => cps.map((c) => c.toString(16).toLowerCase()).join('-');
  const full = toHex(codePoints);
  const withoutFe0f = toHex(codePoints.filter((c) => c !== 0xfe0f));

  const candidates: string[] = [];
  if (full) candidates.push(full);
  if (withoutFe0f && withoutFe0f !== full) candidates.push(withoutFe0f);

  // Some BMP emojis in emoji-datasource-apple require "-fe0f" even if keyboard omitted it (e.g. ❤ -> 2764-fe0f)
  if (codePoints.length === 1 && !codePoints.includes(0xfe0f)) {
    candidates.push(`${full}-fe0f`);
  }
  return Array.from(new Set(candidates));
}

const EMOJI_GRAPHEME_RE =
  /(\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*|(?:\p{Regional_Indicator}){2}|[#*0-9]\uFE0F?\u20E3)/u;

function splitEmojiSegments(text: string): Array<{ type: 'text' | 'emoji'; value: string }> {
  if (!text) return [];
  const segments: Array<{ type: 'text' | 'emoji'; value: string }> = [];

  if (typeof Intl !== 'undefined' && typeof (Intl as any).Segmenter === 'function') {
    const segmenter = new (Intl as any).Segmenter('en', { granularity: 'grapheme' });
    let textBuffer = '';
    for (const part of segmenter.segment(text)) {
      const seg: string = part.segment;
      const isEmoji =
        EMOJI_GRAPHEME_RE.test(seg) && !/^[#*0-9]$/.test(seg);
      if (isEmoji) {
        if (textBuffer) {
          segments.push({ type: 'text', value: textBuffer });
          textBuffer = '';
        }
        segments.push({ type: 'emoji', value: seg });
      } else {
        textBuffer += seg;
      }
    }
    if (textBuffer) {
      segments.push({ type: 'text', value: textBuffer });
    }
    return segments;
  }

  // Fallback for environments without Intl.Segmenter
  const globalRe = new RegExp(EMOJI_GRAPHEME_RE.source, 'gu');
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = globalRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'emoji', value: match[0] });
    lastIndex = globalRe.lastIndex;
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

interface AppleEmojiProps {
  emoji: string;
  size?: number | string;
  className?: string;
  alt?: string;
}

export const AppleEmoji: React.FC<AppleEmojiProps> = ({
  emoji,
  size = '1.18em',
  className = '',
  alt,
}) => {
  const candidates = useMemo(() => getAppleEmojiCandidates(emoji), [emoji]);
  const [attemptIdx, setAttemptIdx] = useState(0);

  if (candidates.length === 0 || attemptIdx >= candidates.length) {
    return (
      <span
        className={`inline-block align-baseline leading-none select-none ${className}`}
        aria-label={alt || emoji}
      >
        {emoji}
      </span>
    );
  }

  const code = candidates[attemptIdx];
  const src = `${APPLE_CDN_BASE}/${code}.png`;

  return (
    <img
      src={src}
      alt={alt || emoji}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setAttemptIdx((i) => i + 1)}
      className={`inline-block align-[-0.18em] object-contain select-none pointer-events-none ${className}`}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
      }}
    />
  );
};

interface AppleEmojiTextProps {
  text?: string | null;
  className?: string;
  emojiSize?: number | string;
  size?: number | string;
}

export const AppleEmojiText: React.FC<AppleEmojiTextProps> = ({
  text,
  className,
  emojiSize,
  size,
}) => {
  const resolvedSize = emojiSize ?? size ?? '1.16em';
  const parts = useMemo(() => (text ? splitEmojiSegments(text) : []), [text]);
  if (!text) return null;

  if (parts.length === 1 && parts[0].type === 'text') {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  const content = parts.map((p, idx) =>
    p.type === 'emoji' ? (
      <AppleEmoji key={`${idx}-${p.value}`} emoji={p.value} size={resolvedSize} className="mx-[0.03em]" />
    ) : (
      <React.Fragment key={idx}>{p.value}</React.Fragment>
    )
  );

  return className ? <span className={className}>{content}</span> : <>{content}</>;
};

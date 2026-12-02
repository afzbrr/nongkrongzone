import React from 'react';
import { handleExternalLinkClick, tokenizeRichText } from '../utils/links';
import { AppleEmojiText } from './AppleEmoji';

interface RichCaptionProps {
  text?: string | null;
  onSelectUsername?: (username: string) => void;
  className?: string;
  parseMentions?: boolean;
  inline?: boolean;
  textStyle?: React.CSSProperties;
  linkStyle?: React.CSSProperties;
}

export const RichCaption: React.FC<RichCaptionProps> = ({
  text,
  onSelectUsername,
  className = '',
  parseMentions = true,
  inline = false,
  textStyle,
  linkStyle,
}) => {
  if (!text) return null;

  const tokens = tokenizeRichText(text, { parseMentions: parseMentions && Boolean(onSelectUsername) });
  const content = tokens.map((tok, idx) => {
    if (tok.type === 'mention') {
      return (
        <button
          key={`${idx}-m-${tok.username}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectUsername?.(tok.username);
          }}
          className="font-medium hover:underline focus:outline-none"
          style={linkStyle || { color: 'var(--nz-accent-text)' }}
        >
          {tok.value}
        </button>
      );
    }
    if (tok.type === 'link') {
      return (
        <a
          key={`${idx}-l-${tok.href}`}
          href={tok.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => handleExternalLinkClick(e, tok.href)}
          className="underline underline-offset-2 font-medium break-all hover:opacity-80"
          style={linkStyle || { color: 'var(--nz-accent-text)' }}
        >
          {tok.value}
        </a>
      );
    }
    return <AppleEmojiText key={idx} text={tok.value} />;
  });

  if (inline) {
    return (
      <span
        className={`whitespace-pre-wrap break-words ${className}`}
        style={textStyle || { color: 'var(--nz-text-body)' }}
      >
        {content}
      </span>
    );
  }

  return (
    <p
      className={`text-[13.5px] leading-[1.5] whitespace-pre-wrap break-words ${className}`}
      style={textStyle || { color: 'var(--nz-text-body)' }}
    >
      {content}
    </p>
  );
};

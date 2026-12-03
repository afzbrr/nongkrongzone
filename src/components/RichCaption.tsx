import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import {
  handleExternalLinkClick,
  isDanaKagetUrl,
  openProtectedExternalUrl,
  tokenizeRichText,
} from '../utils/links';
import { useKnownUsers } from '../context/KnownUsersContext';
import { useTheme } from '../context/ThemeContext';
import { AppleEmojiText } from './AppleEmoji';

interface RichCaptionProps {
  text?: string | null;
  onSelectUsername?: (username: string) => void;
  allowMentionPreview?: boolean;
  isLightSurface?: boolean;
  className?: string;
  parseMentions?: boolean;
  inline?: boolean;
  textStyle?: React.CSSProperties;
  linkStyle?: React.CSSProperties;
  mentionStyle?: React.CSSProperties;
}

const blockCopyAndContext = (e: React.SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

const DanaKagetProtectedLink: React.FC<{ href: string; inline?: boolean }> = ({ href, inline }) => {
  const [shielded, setShielded] = useState(false);

  useEffect(() => {
    let restoreTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerTemporaryShield = (durationMs = 2600) => {
      setShielded(true);
      if (restoreTimer) clearTimeout(restoreTimer);
      restoreTimer = setTimeout(() => {
        if (typeof document === 'undefined' || !document.hidden) {
          setShielded(false);
        }
      }, durationMs);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        setShielded(true);
      } else {
        triggerTemporaryShield(900);
      }
    };

    const onWindowBlur = () => {
      setShielded(true);
    };

    const onWindowFocus = () => {
      triggerTemporaryShield(700);
    };

    const onKeyEvent = (e: KeyboardEvent) => {
      const key = String(e.key || '').toLowerCase();
      const isPrintScreen = key === 'printscreen' || e.code === 'PrintScreen';
      const isMacShot = e.metaKey && e.shiftKey && ['3', '4', '5', '6'].includes(key);
      const isWinOrBrowserShot = (e.ctrlKey || e.metaKey) && e.shiftKey && ['s', 'i'].includes(key);
      const isPrintOrDev = ((e.ctrlKey || e.metaKey) && key === 'p') || key === 'f12';
      if (isPrintScreen || isMacShot || isWinOrBrowserShot || isPrintOrDev) {
        if (isPrintScreen && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText('').catch(() => {});
        }
        triggerTemporaryShield(3000);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('keydown', onKeyEvent, true);
    window.addEventListener('keyup', onKeyEvent, true);

    return () => {
      if (restoreTimer) clearTimeout(restoreTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('keydown', onKeyEvent, true);
      window.removeEventListener('keyup', onKeyEvent, true);
    };
  }, []);

  return (
    <button
      type="button"
      draggable={false}
      onCopy={blockCopyAndContext}
      onCut={blockCopyAndContext}
      onContextMenu={blockCopyAndContext}
      onDragStart={blockCopyAndContext}
      onClick={(e) => {
        e.stopPropagation();
        if (shielded) return;
        openProtectedExternalUrl(href);
      }}
      className={`nz-danakaget-shield ${
        inline ? 'inline-flex align-middle mx-0.5' : 'inline-flex my-1'
      } items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[12px] font-semibold transition-all active:scale-[0.98] cursor-pointer select-none`}
      style={
        shielded
          ? {
              background: 'rgba(15, 23, 42, 0.94)',
              borderColor: 'rgba(248, 113, 113, 0.6)',
              color: '#FCA5A5',
              filter: 'blur(0.4px)',
            }
          : {
              background:
                'linear-gradient(135deg, rgba(16, 142, 233, 0.22), rgba(56, 189, 248, 0.14))',
              borderColor: 'rgba(56, 189, 248, 0.52)',
              color: '#7DD3FC',
            }
      }
    >
      {shielded ? (
        <>
          <Lock className="w-3.5 h-3.5 shrink-0 text-[#FCA5A5]" strokeWidth={2.1} />
          <span>Dilindungi Anti-Screenshot</span>
        </>
      ) : (
        <>
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" strokeWidth={2.1} />
          <span>Link DANA Kaget · Tap untuk Klaim</span>
        </>
      )}
    </button>
  );
};

export const RichCaption: React.FC<RichCaptionProps> = ({
  text,
  onSelectUsername,
  allowMentionPreview = false,
  isLightSurface,
  className = '',
  parseMentions = true,
  inline = false,
  textStyle,
  linkStyle,
  mentionStyle,
}) => {
  const { resolveCanonicalUsername } = useKnownUsers();
  const { theme } = useTheme();

  if (!text) return null;

  const onLightBg = isLightSurface ?? theme.isLight;
  const shouldParseMentions = parseMentions && (Boolean(onSelectUsername) || allowMentionPreview);
  const tokens = tokenizeRichText(text, { parseMentions: shouldParseMentions });
  const hasDanaKaget = tokens.some((tok) => tok.type === 'link' && isDanaKagetUrl(tok.href));

  const registeredMentionColor = onLightBg ? '#0284C7' : '#38BDF8';
  const unregisteredMentionColor = onLightBg ? 'var(--nz-text)' : '#FFFFFF';

  const content = tokens.map((tok, idx) => {
    if (tok.type === 'mention') {
      const canonical = resolveCanonicalUsername(tok.username);
      if (canonical) {
        if (onSelectUsername) {
          return (
            <button
              key={`${idx}-m-${tok.username}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectUsername(canonical);
              }}
              className="relative z-30 inline font-semibold hover:underline cursor-pointer focus:outline-none"
              style={mentionStyle || { color: registeredMentionColor }}
            >
              {tok.value}
            </button>
          );
        }
        return (
          <span
            key={`${idx}-m-${tok.username}`}
            className="font-semibold"
            style={mentionStyle || { color: registeredMentionColor }}
          >
            {tok.value}
          </span>
        );
      }

      // Username tidak ada di mini app: tampil putih (atau gelap hanya jika latar putih terang agar tetap terbaca) & tidak bisa diklik
      return (
        <span
          key={`${idx}-u-${tok.username}`}
          className="font-normal"
          style={{ color: unregisteredMentionColor }}
        >
          {tok.value}
        </span>
      );
    }

    if (tok.type === 'link') {
      if (isDanaKagetUrl(tok.href)) {
        return <DanaKagetProtectedLink key={`${idx}-dk`} href={tok.href} inline={inline} />;
      }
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

  const shieldProps = hasDanaKaget
    ? {
        onCopy: blockCopyAndContext,
        onCut: blockCopyAndContext,
        onContextMenu: blockCopyAndContext,
        onDragStart: blockCopyAndContext,
      }
    : {};

  if (inline) {
    return (
      <span
        className={`whitespace-pre-wrap break-words ${hasDanaKaget ? 'nz-danakaget-shield' : ''} ${className}`}
        style={textStyle || { color: 'var(--nz-text-body)' }}
        {...shieldProps}
      >
        {content}
      </span>
    );
  }

  return (
    <p
      className={`text-[13.5px] leading-[1.5] whitespace-pre-wrap break-words ${hasDanaKaget ? 'nz-danakaget-shield' : ''} ${className}`}
      style={textStyle || { color: 'var(--nz-text-body)' }}
      {...shieldProps}
    >
      {content}
    </p>
  );
};

import type React from 'react';

export type RichTextToken =
  | { type: 'text'; value: string }
  | { type: 'mention'; value: string; username: string }
  | { type: 'link'; value: string; href: string };

const COMMON_TLDS = new Set([
  'com',
  'id',
  'co',
  'net',
  'org',
  'io',
  'me',
  'gg',
  'tv',
  'app',
  'xyz',
  'ly',
  'to',
  'cc',
  'info',
  'biz',
  'site',
  'online',
  'store',
  'shop',
  'link',
  'live',
  'fun',
  'pro',
  'dev',
  'ai',
  'in',
  'be',
  'us',
  'uk',
  'jp',
  'sg',
  'my',
]);

export function sanitizeExternalHttpUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return null;

    if (!/^https?:\/\//i.test(trimmed) && !/^www\./i.test(trimmed)) {
      const parts = host.split('.');
      const tld = parts[parts.length - 1] || '';
      if (!COMMON_TLDS.has(tld)) {
        return null;
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function splitTrailingPunctuation(rawUrl: string): { core: string; trailing: string } {
  let core = rawUrl;
  let trailing = '';
  while (core.length > 0) {
    const last = core[core.length - 1];
    if (/[.,!?;:'"<>]/.test(last)) {
      trailing = last + trailing;
      core = core.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const opens = (core.match(/\(/g) || []).length;
      const closes = (core.match(/\)/g) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        core = core.slice(0, -1);
        continue;
      }
    }
    if (last === ']') {
      const opens = (core.match(/\[/g) || []).length;
      const closes = (core.match(/\]/g) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        core = core.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return { core, trailing };
}

const TOKEN_REGEX =
  /(https?:\/\/[^\s<>"']+|(?:www\.)?[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s<>"']*)?(?:\?[^\s<>"']*)?(?:#[^\s<>"']*)?|@[a-zA-Z0-9_]+)/g;

export function tokenizeRichText(
  text: string,
  options?: { parseMentions?: boolean }
): RichTextToken[] {
  if (!text) return [];
  const parseMentions = options?.parseMentions !== false;
  const tokens: RichTextToken[] = [];
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const prevChar = start > 0 ? text[start - 1] : '';

    if (start > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    if (raw.startsWith('@')) {
      if (parseMentions && raw.length > 1 && (!prevChar || /\s|[(\[{]/.test(prevChar))) {
        tokens.push({ type: 'mention', value: raw, username: raw.slice(1) });
      } else {
        tokens.push({ type: 'text', value: raw });
      }
      lastIndex = start + raw.length;
      continue;
    }

    // Skip email addresses like user@domain.com
    if (prevChar === '@' || /[a-zA-Z0-9_-]/.test(prevChar)) {
      tokens.push({ type: 'text', value: raw });
      lastIndex = start + raw.length;
      continue;
    }

    const { core, trailing } = splitTrailingPunctuation(raw);
    const safeHref = sanitizeExternalHttpUrl(core);
    if (safeHref) {
      tokens.push({ type: 'link', value: core, href: safeHref });
      if (trailing) {
        tokens.push({ type: 'text', value: trailing });
      }
    } else {
      tokens.push({ type: 'text', value: raw });
    }
    lastIndex = start + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

export function handleExternalLinkClick(e: React.MouseEvent, safeUrl: string): void {
  e.stopPropagation();
  try {
    const win = typeof window !== 'undefined' ? (window as any) : null;
    const tgWebApp = win?.Telegram?.WebApp;
    const platform = String(tgWebApp?.platform || '').toLowerCase();
    const inTelegramWebView = Boolean(
      tgWebApp && (tgWebApp.initData || (platform && platform !== 'unknown'))
    );
    if (!inTelegramWebView) return;

    const parsed = new URL(safeUrl);
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 't.me' || host.endsWith('.t.me') || host === 'telegram.me') &&
      typeof tgWebApp.openTelegramLink === 'function'
    ) {
      e.preventDefault();
      tgWebApp.openTelegramLink(safeUrl);
      return;
    }
    if (typeof tgWebApp.openLink === 'function') {
      e.preventDefault();
      tgWebApp.openLink(safeUrl);
    }
  } catch {
    // Fallback to native <a target="_blank" rel="noopener noreferrer">
  }
}

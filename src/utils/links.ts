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

export function isDanaKagetUrl(rawUrl: string): boolean {
  const safe = sanitizeExternalHttpUrl(rawUrl) || String(rawUrl || '').trim();
  if (!safe) return false;
  try {
    const parsed = new URL(/^https?:\/\//i.test(safe) ? safe : `https://${safe}`);
    const host = parsed.hostname.toLowerCase();
    const full = `${host}${parsed.pathname}${parsed.search}`.toLowerCase();
    if (host === 'link.dana.id' || host.endsWith('.link.dana.id')) return true;
    if ((host === 'dana.id' || host.endsWith('.dana.id')) && /kaget|danakaget/i.test(full)) {
      return true;
    }
    if (/danakaget|dana\.id\/kaget/i.test(full)) return true;
    return false;
  } catch {
    return /link\.dana\.id|dana\.id\/[^\s]*kaget|danakaget/i.test(String(rawUrl || ''));
  }
}

export function containsDanaKagetUrl(text?: string | null): boolean {
  if (!text) return false;
  const tokens = tokenizeRichText(text, { parseMentions: false });
  return tokens.some((tok) => tok.type === 'link' && isDanaKagetUrl(tok.href));
}

export function maskDanaKagetUrlsInPreview(text?: string | null): string {
  if (!text) return '';
  const tokens = tokenizeRichText(text, { parseMentions: false });
  let changed = false;
  const mapped = tokens
    .map((tok) => {
      if (tok.type === 'link' && isDanaKagetUrl(tok.href)) {
        changed = true;
        return '🎁 [Link DANA Kaget Terlindungi]';
      }
      return tok.value;
    })
    .join('');
  return changed ? mapped : text;
}

export function openProtectedExternalUrl(safeUrl: string): void {
  try {
    const win = typeof window !== 'undefined' ? (window as any) : null;
    const tgWebApp = win?.Telegram?.WebApp;
    const platform = String(tgWebApp?.platform || '').toLowerCase();
    const inTelegramWebView = Boolean(
      tgWebApp && (tgWebApp.initData || (platform && platform !== 'unknown'))
    );
    if (inTelegramWebView) {
      const parsed = new URL(safeUrl);
      const host = parsed.hostname.toLowerCase();
      if (
        (host === 't.me' || host.endsWith('.t.me') || host === 'telegram.me') &&
        typeof tgWebApp.openTelegramLink === 'function'
      ) {
        tgWebApp.openTelegramLink(safeUrl);
        return;
      }
      if (typeof tgWebApp.openLink === 'function') {
        tgWebApp.openLink(safeUrl);
        return;
      }
    }
    if (typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = safeUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch {
    // Ignore navigation errors
  }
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

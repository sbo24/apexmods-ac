import type { InstallMethod } from './types';

const SUPPORTED_HOSTS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /files\.assettocorsaclub\.com/i, label: 'AC Club Directo' },
  { pattern: /modsfire\.com/i, label: 'ModsFire' },
  { pattern: /sharemods\.com/i, label: 'ShareMods' },
  { pattern: /drive\.google\.com/i, label: 'Google Drive' },
  { pattern: /mega\.nz/i, label: 'MEGA' },
  { pattern: /mediafire\.com/i, label: 'MediaFire' },
  { pattern: /dropbox\.com/i, label: 'Dropbox' },
  { pattern: /pixeldrain\.com/i, label: 'Pixeldrain' },
  { pattern: /gofile\.io/i, label: 'GoFile' },
  { pattern: /github\.com\/.*\/releases\/download\//i, label: 'GitHub Release' },
  { pattern: /codeload\.github\.com|github\.com\/.*\/archive\//i, label: 'GitHub ZIP' },
  { pattern: /acstuff\.ru|acstuff\.club/i, label: 'ACStuff' },
];

const DIRECT_ARCHIVE_RE = /\.(zip|7z|rar)(\?.*)?$/i;

export function classifyDownloadUrl(url: string): {
  installMethod: InstallMethod;
  hostLabel: string;
} {
  if (!url) {
    return { installMethod: 'page-only', hostLabel: 'Web' };
  }

  for (const host of SUPPORTED_HOSTS) {
    if (host.pattern.test(url)) {
      const isDirect =
        DIRECT_ARCHIVE_RE.test(url) ||
        /files\.assettocorsaclub\.com/i.test(url) ||
        /github\.com\/.*\/releases\/download\//i.test(url) ||
        /codeload\.github\.com/i.test(url);
      return {
        installMethod: isDirect ? 'cm-direct' : 'cm-host',
        hostLabel: host.label,
      };
    }
  }

  if (DIRECT_ARCHIVE_RE.test(url)) {
    return { installMethod: 'cm-direct', hostLabel: 'Archivo Directo' };
  }

  try {
    const hostname = new URL(url).hostname.replace(/^www\./, '');
    return { installMethod: 'page-only', hostLabel: hostname };
  } catch {
    return { installMethod: 'page-only', hostLabel: 'Enlace externo' };
  }
}

export function buildContentManagerInstallUrl(downloadUrl: string): string {
  return `acmanager://install?url=${encodeURIComponent(downloadUrl)}`;
}

export function extractBestDownloadLink(html: string, fallbackPageUrl: string): string {
  const matches = [...html.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);

  const directArchive = matches.find((url) => DIRECT_ARCHIVE_RE.test(url));
  if (directArchive) return directArchive;

  for (const host of SUPPORTED_HOSTS) {
    const found = matches.find((url) => host.pattern.test(url));
    if (found) return found;
  }

  return fallbackPageUrl;
}

export function proxyImageUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/api/image')) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return `/api/image?url=${encodeURIComponent(rawUrl)}`;
    }
  } catch {
    return null;
  }
  return null;
}

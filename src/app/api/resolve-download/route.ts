import { NextRequest, NextResponse } from 'next/server';
import { classifyDownloadUrl } from '@/lib/cm-protocol';

const cache = new Map<string, { downloadUrl: string; installMethod: string; hostLabel: string }>();

const RESOLVABLE_HOSTS = new Set([
  'assettocorsa.club',
  'www.assettocorsa.club',
  'assettohub.com',
  'www.assettohub.com',
  'assetto-db.com',
  'www.assetto-db.com',
]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pageUrl = searchParams.get('url');

  if (!pageUrl) {
    return NextResponse.json({ error: 'Missing url' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(pageUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid url' }, { status: 400 });
  }

  const host = parsed.hostname.toLowerCase();
  if (!RESOLVABLE_HOSTS.has(host)) {
    const info = classifyDownloadUrl(pageUrl);
    return NextResponse.json({ downloadUrl: pageUrl, ...info });
  }

  const cached = cache.get(pageUrl);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const res = await fetch(pageUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json({
        downloadUrl: pageUrl,
        installMethod: 'page-only',
        hostLabel: host.replace(/^www\./, ''),
      });
    }

    const html = await res.text();
    const links = [...html.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);

    // 1. Prefer direct .7z / .zip / .rar archive
    const directArchive = links.find((u) => /\.(7z|zip|rar)(\?.*)?$/i.test(u));
    // 2. Next prefer CM-compatible hosts
    const hostLink = links.find((u) =>
      /(modsfire\.com|sharemods\.com|mega\.nz|drive\.google\.com|mediafire\.com|dropbox\.com|pixeldrain\.com|gofile\.io)/i.test(
        u
      )
    );
    // 3. Assetto-DB relative /car/<slug>/download link
    let assettoDbDl: string | null = null;
    if (host.includes('assetto-db.com')) {
      const m = html.match(/href=["'](\/car\/[^"']+\/download)["']/i);
      if (m) assettoDbDl = `https://assetto-db.com${m[1]}`;
    }
    // 4. Fallback to official RaceDepartment / OverTake release page
    const rdLink = links.find((u) => /(racedepartment\.com|overtake\.gg)\/downloads\//i.test(u));

    const downloadUrl = directArchive || hostLink || assettoDbDl || rdLink || pageUrl;
    const info = classifyDownloadUrl(downloadUrl);
    const result = { downloadUrl, ...info };

    cache.set(pageUrl, result);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({
      downloadUrl: pageUrl,
      installMethod: 'page-only',
      hostLabel: host.replace(/^www\./, ''),
    });
  }
}

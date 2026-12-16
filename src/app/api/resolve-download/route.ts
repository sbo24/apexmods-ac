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
    // 3. Assetto-DB: follow /car/<slug>/download server-side to extract the real MEGA/Drive/ZIP link
    let assettoDbResolved: string | null = null;
    if (host.includes('assetto-db.com')) {
      const m = html.match(/href=["'](\/car\/[^"']+\/download)["']/i);
      const dlPageUrl = m ? `https://assetto-db.com${m[1]}` : `${pageUrl.replace(/\/$/, '')}/download`;
      try {
        const dlRes = await fetch(dlPageUrl, {
          redirect: 'manual',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: pageUrl,
          },
          signal: AbortSignal.timeout(7000),
        });
        const loc = dlRes.headers.get('location');
        if (loc && /^https?:\/\//i.test(loc)) {
          assettoDbResolved = loc;
        } else if (dlRes.ok) {
          const dlHtml = await dlRes.text();
          const dlLinks = [...dlHtml.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map(
            (x) => x[1]
          );
          const dbDirect = dlLinks.find((u) => /\.(7z|zip|rar)(\?.*)?$/i.test(u));
          const dbHost = dlLinks.find((u) =>
            /(mega\.nz|mega\.co\.nz|drive\.google\.com|mediafire\.com|modsfire\.com|sharemods\.com|dropbox\.com|pixeldrain\.com|gofile\.io|1drv\.ms|onedrive)/i.test(
              u
            )
          );
          assettoDbResolved = dbDirect || dbHost || null;
        }
      } catch {
        // fallback below
      }
    }
    // 4. Fallback to official RaceDepartment / OverTake release page
    const rdLink = links.find((u) => /(racedepartment\.com|overtake\.gg)\/downloads\//i.test(u));

    const downloadUrl = directArchive || hostLink || assettoDbResolved || rdLink || pageUrl;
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

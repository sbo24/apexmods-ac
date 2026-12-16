import { NextRequest, NextResponse } from 'next/server';
import { classifyDownloadUrl, proxyImageUrl } from '@/lib/cm-protocol';
import { extractHorsepower } from '@/lib/car-specs';

interface ModDetailsResult {
  images: string[];
  hp?: number;
  weight?: string;
  torque?: string;
  downloadUrl?: string;
  installMethod?: string;
  hostLabel?: string;
}

const detailsCache = new Map<string, ModDetailsResult>();

const ALLOWED_DETAIL_HOSTS = new Set([
  'assettocorsa.club',
  'www.assettocorsa.club',
  'assettohub.com',
  'www.assettohub.com',
  'assetto-db.com',
  'www.assetto-db.com',
  'acmods.net',
  'www.acmods.net',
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
  if (!ALLOWED_DETAIL_HOSTS.has(host)) {
    return NextResponse.json({ images: [] });
  }

  const cached = detailsCache.get(pageUrl);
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
      return NextResponse.json({ images: [] });
    }

    const html = await res.text();
    const rawImages: string[] = [];

    if (host.includes('assettocorsa.club')) {
      const largeMatches = [
        ...html.matchAll(
          /(?:href|src)=["'](assets\/template\/images\/(?:auto|tracks)\/[^"']+\/large\/[^"']+\.(?:jpg|jpeg|png|webp))["']/gi
        ),
      ].map((m) => `https://assettocorsa.club/${m[1]}`);
      rawImages.push(...largeMatches);
    } else if (host.includes('assetto-db.com')) {
      const dbImgs = [
        ...html.matchAll(/(?:href|src)=["'](\/img\/previews\/[^"']+\.(?:png|jpg|jpeg|webp))["']/gi),
      ]
        .map((m) => m[1])
        .filter((p) => !p.includes('/peq/') && !p.includes('/med/'))
        .map((p) => `https://assetto-db.com${p}`);
      rawImages.push(...dbImgs);
    } else if (host.includes('assettohub.com') || host.includes('acmods.net')) {
      const wpImgs = [
        ...html.matchAll(
          /(?:src|data-src|href)=["'](https?:\/\/(?:www\.)?(?:assettohub\.com|acmods\.net)\/wp-content\/uploads\/[^"']+\.(?:jpg|jpeg|png|webp))["']/gi
        ),
      ]
        .map((m) => m[1])
        .filter((u) => !/-\d{2,3}x\d{2,3}\./.test(u) && !/logo|icon|avatar/i.test(u));
      rawImages.push(...wpImgs);
    }

    const uniqueProxied = [...new Set(rawImages)]
      .slice(0, 8)
      .map((u) => proxyImageUrl(u))
      .filter((u): u is string => Boolean(u));

    const plainText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const hp = extractHorsepower(plainText);
    const weightMatch = plainText.match(/\b(\d{3,4})\s*kg\b/i);
    const torqueMatch = plainText.match(/\b(\d{2,4})\s*(?:nm|n·m)\b/i);

    // Also resolve download link while we have the HTML
    const links = [...html.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);
    const directArchive = links.find((u) => /\.(7z|zip|rar)(\?.*)?$/i.test(u));
    const hostLink = links.find((u) =>
      /(modsfire\.com|sharemods\.com|mega\.nz|drive\.google\.com|mediafire\.com|dropbox\.com|pixeldrain\.com|gofile\.io)/i.test(
        u
      )
    );
    let assettoDbResolved: string | undefined;
    if (!directArchive && !hostLink && host.includes('assetto-db.com')) {
      const m = html.match(/href=["'](\/car\/[^"']+\/download)["']/i);
      const dlPageUrl = m ? `https://assetto-db.com${m[1]}` : `${pageUrl.replace(/\/$/, '')}/download`;
      try {
        const dlRes = await fetch(dlPageUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: pageUrl,
          },
          signal: AbortSignal.timeout(6000),
        });
        if (dlRes.ok) {
          const dlHtml = await dlRes.text();
          const dlLinks = [...dlHtml.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)].map(
            (x) => x[1]
          );
          assettoDbResolved =
            dlLinks.find((u) => /\.(7z|zip|rar)(\?.*)?$/i.test(u)) ||
            dlLinks.find((u) =>
              /(mega\.nz|mega\.co\.nz|drive\.google\.com|mediafire\.com|modsfire\.com|sharemods\.com|dropbox\.com|pixeldrain\.com|gofile\.io)/i.test(
                u
              )
            );
        }
      } catch {
        // ignore
      }
    }
    const downloadUrl = directArchive || hostLink || assettoDbResolved;
    const dlInfo = downloadUrl ? classifyDownloadUrl(downloadUrl) : null;

    const result: ModDetailsResult = {
      images: uniqueProxied,
      hp,
      weight: weightMatch ? `${weightMatch[1]} kg` : undefined,
      torque: torqueMatch ? `${torqueMatch[1]} Nm` : undefined,
      downloadUrl,
      installMethod: dlInfo?.installMethod,
      hostLabel: dlInfo?.hostLabel,
    };

    detailsCache.set(pageUrl, result);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ images: [] });
  }
}

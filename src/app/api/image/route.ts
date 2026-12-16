import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTS = new Set([
  'acmods.net',
  'www.acmods.net',
  'assettocorsa.club',
  'www.assettocorsa.club',
  'files.assettocorsaclub.com',
  'assettohub.com',
  'www.assettohub.com',
  'assetto-db.com',
  'www.assetto-db.com',
  'racesimstudio.com',
  'www.racesimstudio.com',
  'virtual-racing-cars.com',
  'www.virtual-racing-cars.com',
  'opengraph.githubassets.com',
  'raw.githubusercontent.com',
  'images.unsplash.com',
]);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url');

  if (!rawUrl) {
    return new NextResponse('Missing url parameter', { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new NextResponse('Invalid URL', { status: 400 });
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return new NextResponse('Unsupported protocol', { status: 400 });
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return new NextResponse('Host not allowed', { status: 403 });
  }

  try {
    const fetchHeaders = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    };

    let upstream = await fetch(parsed.toString(), {
      headers: fetchHeaders,
      signal: AbortSignal.timeout(8000),
    });

    // Automatic fallback from HD image to thumbnail if a specific car/track lacks a large/big variant
    if (!upstream.ok && parsed.pathname.includes('/large/image1.jpg')) {
      const fallbackUrl = parsed.toString().replace('/large/image1.jpg', '/menu.jpg');
      upstream = await fetch(fallbackUrl, {
        headers: fetchHeaders,
        signal: AbortSignal.timeout(6000),
      });
    } else if (!upstream.ok && parsed.pathname.includes('/big/')) {
      const fallbackUrl = parsed.toString().replace('/big/', '/med/');
      upstream = await fetch(fallbackUrl, {
        headers: fetchHeaders,
        signal: AbortSignal.timeout(6000),
      });
    }

    if (!upstream.ok) {
      return new NextResponse('Upstream image error', { status: upstream.status });
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return new NextResponse('Not an image', { status: 415 });
    }

    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch {
    return new NextResponse('Failed to fetch image', { status: 502 });
  }
}

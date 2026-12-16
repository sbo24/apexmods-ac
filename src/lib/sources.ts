import { classifyDownloadUrl, extractBestDownloadLink, proxyImageUrl } from './cm-protocol';
import { extractHorsepower } from './car-specs';
import { FEATURED_MODS } from './featured-mods';
import {
  CAR_BRANDS,
  matchesBrand,
  matchesDiscipline,
  toAssettoDbBrandSlug,
} from './filters';
import type { ModCategory, ModItem, ModItemCategory, ModsApiResponse, ModSort } from './types';

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function inferBrand(text: string): string | undefined {
  for (const b of CAR_BRANDS) {
    if (matchesBrand(text, b)) return b;
  }
  return undefined;
}

function inferDrivetrain(text: string): 'RWD' | 'AWD' | 'FWD' | undefined {
  if (/\b(awd|4wd|quattro|4matic|xdrive|all-wheel|integrale)\b/i.test(text)) return 'AWD';
  if (/\b(fwd|front-wheel|civic|integra|golf gti|focus st|megane rs|clio)\b/i.test(text)) return 'FWD';
  if (/\b(rwd|rear-wheel|gt3|gt4|formula|f1|f2|f3|ferrari|porsche 911|bmw m[2345]|silvia|supra)\b/i.test(text))
    return 'RWD';
  return undefined;
}

// Keywords that usually indicate fictional / arcade / meme / drag-only mods
const NON_REALISTIC_RE =
  /\b(fictional|widebody|rocket bunny|dragstrip|drag|brabus|no ?hesi|novibe|street pack|drift pack|monster|meme|anime|itasha|traffic pack|twin turbo swap)\b/i;

// ---------------------------------------------------------------------------
// 1. AssettoCorsa.club (75 curated cars + 282 curated tracks, cached 15 min)
// ---------------------------------------------------------------------------
let acClubCache: { cars: ModItem[]; tracks: ModItem[]; fetchedAt: number } | null = null;
const CLUB_CACHE_TTL_MS = 15 * 60 * 1000;

function parseAcClubPage(html: string, category: 'cars' | 'tracks'): ModItem[] {
  const startIdx = html.indexOf('<div class="items">');
  if (startIdx === -1) return [];

  const sectionHtml = html.slice(startIdx);
  const itemRegex =
    /<div class="item(?:\s+tracks)?">([\s\S]*?)<span like-id="(\d+)">(\d+)<\/span>\s*<\/div>/g;

  const mods: ModItem[] = [];
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(sectionHtml)) !== null) {
    const block = match[1];
    const likeId = match[2];
    const likes = Number(match[3]) || 0;

    const hrefMatch = block.match(/href="(mods\/(?:auto|tracks)\/[^"]+)"/);
    const imgMatch = block.match(/<img\s+src="(assets\/template\/images\/(?:auto|tracks)\/[^"]+)"/);
    const titleMatch = block.match(/<h4><a[^>]*>([^<]+)<\/a><\/h4>/);
    const versionMatch = block.match(/<p>([^<]+)<\/p>/);
    const lengthMatch = block.match(/<li>(?:Lenght|Length):\s*([^<]+)<\/li>/i);

    if (!hrefMatch || !titleMatch) continue;

    const pageUrl = `https://assettocorsa.club/${hrefMatch[1]}`;
    // Upgrade low-res menu.jpg to HD large/image1.jpg (with automatic fallback in /api/image)
    const rawImg = imgMatch
      ? `https://assettocorsa.club/${imgMatch[1].replace(/\/menu\.jpg$/i, '/large/image1.jpg')}`
      : null;
    const title = decodeHtmlEntities(titleMatch[1].trim());
    const versionText = versionMatch ? decodeHtmlEntities(versionMatch[1].trim()) : '';
    const lengthText = lengthMatch ? decodeHtmlEntities(lengthMatch[1].trim()) : '';

    const iconMatches = [...block.matchAll(/class="tag\d([a-z0-9]+)"/gi)].map((m) =>
      m[1].toUpperCase()
    );

    let drivetrain: 'RWD' | 'AWD' | 'FWD' | undefined;
    if (iconMatches.includes('4WD') || iconMatches.includes('AWD')) drivetrain = 'AWD';
    else if (iconMatches.includes('RWD')) drivetrain = 'RWD';
    else if (iconMatches.includes('FWD')) drivetrain = 'FWD';
    else if (category === 'cars') drivetrain = inferDrivetrain(title);

    const tags: string[] = ['Probado · AC Club'];
    if (lengthText) tags.push(lengthText);
    for (const ic of iconMatches.slice(0, 3)) {
      if (!tags.includes(ic)) tags.push(ic);
    }

    const isFromRD = /race\s*department/i.test(versionText);
    const description =
      category === 'cars'
        ? `Coche curado y probado en Assetto Corsa (${versionText || 'Verificado'}). Físicas y modelo 3D revisados por la comunidad (${likes.toLocaleString('es-ES')} votos positivos).`
        : `Circuito probado en Assetto Corsa${lengthText ? ` · Longitud: ${lengthText}` : ''}${versionText ? ` (${versionText})` : ''}. Validado por la comunidad (${likes.toLocaleString('es-ES')} votos positivos).`;

    mods.push({
      id: `acclub-${category}-${likeId}`,
      title,
      description,
      category,
      source: 'acclub',
      sourceName: isFromRD ? 'AC Club · OverTake' : 'AssettoCorsa.club',
      imageUrl: proxyImageUrl(rawImg),
      downloadUrl: pageUrl,
      pageUrl,
      version: versionText || undefined,
      brand: category === 'cars' ? inferBrand(title) : undefined,
      hp: category === 'cars' ? extractHorsepower(title) : undefined,
      drivetrain,
      tags,
      verified: true,
      realismTier: 'curated',
      likes,
      needsResolve: true,
      installMethod: 'cm-direct',
      hostLabel: isFromRD ? 'OverTake / Directo' : 'AC Club .7z',
    });
  }

  mods.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  return mods;
}

async function getAcClubCatalog(): Promise<{ cars: ModItem[]; tracks: ModItem[]; ok: boolean }> {
  if (acClubCache && Date.now() - acClubCache.fetchedAt < CLUB_CACHE_TTL_MS) {
    return { cars: acClubCache.cars, tracks: acClubCache.tracks, ok: true };
  }

  try {
    const [carsRes, tracksRes] = await Promise.all([
      fetch('https://assettocorsa.club/mods/auto/', {
        headers: { 'User-Agent': 'ApexMods-AC-Hub/1.0' },
        signal: AbortSignal.timeout(8000),
      }),
      fetch('https://assettocorsa.club/mods/tracks/', {
        headers: { 'User-Agent': 'ApexMods-AC-Hub/1.0' },
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    const carsHtml = carsRes.ok ? await carsRes.text() : '';
    const tracksHtml = tracksRes.ok ? await tracksRes.text() : '';

    const cars = parseAcClubPage(carsHtml, 'cars');
    const tracks = parseAcClubPage(tracksHtml, 'tracks');

    acClubCache = { cars, tracks, fetchedAt: Date.now() };
    return { cars, tracks, ok: cars.length > 0 || tracks.length > 0 };
  } catch {
    return { cars: [], tracks: [], ok: false };
  }
}

async function fetchAcClubMods(params: {
  query: string;
  category: ModCategory;
  page: number;
  perPage: number;
}): Promise<{ mods: ModItem[]; total: number; ok: boolean }> {
  const { query, category, page, perPage } = params;
  if (category === 'apps' || category === 'skins' || category === 'graphics') {
    return { mods: [], total: 0, ok: true };
  }

  const catalog = await getAcClubCatalog();
  let pool: ModItem[] = [];
  if (category === 'cars') pool = catalog.cars;
  else if (category === 'tracks') pool = catalog.tracks;
  else {
    const maxLen = Math.max(catalog.cars.length, catalog.tracks.length);
    for (let i = 0; i < maxLen; i++) {
      if (catalog.cars[i]) pool.push(catalog.cars[i]);
      if (catalog.tracks[i]) pool.push(catalog.tracks[i]);
    }
  }

  const q = query.trim().toLowerCase();
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    pool = pool.filter((m) => {
      const hay = `${m.title} ${m.description} ${m.brand || ''} ${m.tags.join(' ')}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }

  const start = (page - 1) * perPage;
  return { mods: pool.slice(start, start + perPage), total: pool.length, ok: catalog.ok };
}

// ---------------------------------------------------------------------------
// 2. AssettoHub.com (921 cars + 187 tracks via clean WordPress REST API)
// ---------------------------------------------------------------------------
interface AssettoHubItem {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt?: { rendered: string };
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
    'wp:term'?: Array<Array<{ name: string }>>;
  };
}

async function fetchAssettoHubEndpoint(params: {
  endpoint: 'cars' | 'tracks';
  query: string;
  page: number;
  perPage: number;
  realismOnly: boolean;
}): Promise<{ mods: ModItem[]; total: number; ok: boolean }> {
  const { endpoint, query, page, perPage, realismOnly } = params;
  const url = new URL(`https://www.assettohub.com/wp-json/wp/v2/${endpoint}`);
  url.searchParams.set('_embed', '1');
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('page', String(page));
  if (query.trim()) {
    url.searchParams.set('search', query.trim());
  }

  try {
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'ApexMods-AC-Hub/1.0', Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      if (res.status === 400) return { mods: [], total: 0, ok: true };
      return { mods: [], total: 0, ok: false };
    }

    const total = Number(res.headers.get('X-WP-Total') || '0');
    const items: AssettoHubItem[] = await res.json();

    let mods: ModItem[] = items.map((item) => {
      const title = stripHtml(item.title?.rendered || 'Sin título');
      const rawDesc = stripHtml(item.excerpt?.rendered || '');
      const description =
        rawDesc.length > 160
          ? `${rawDesc.slice(0, 157).trim()}...`
          : rawDesc ||
            (endpoint === 'cars'
              ? `Coche para Assetto Corsa en AssettoHub con vista previa HD y descarga compatible con Content Manager.`
              : `Circuito para Assetto Corsa en AssettoHub listo para instalar en Content Manager.`);

      const rawImg = item._embedded?.['wp:featuredmedia']?.[0]?.source_url || null;
      const wpTerms = item._embedded?.['wp:term']?.flat().map((t) => t.name).filter(Boolean) || [];

      return {
        id: `assettohub-${endpoint}-${item.id}`,
        title,
        description,
        category: endpoint,
        source: 'assettohub',
        sourceName: 'AssettoHub',
        imageUrl: proxyImageUrl(rawImg),
        downloadUrl: item.link,
        pageUrl: item.link,
        brand: endpoint === 'cars' ? inferBrand(title) : undefined,
        hp: endpoint === 'cars' ? extractHorsepower(`${title} ${description}`) : undefined,
        drivetrain: endpoint === 'cars' ? inferDrivetrain(`${title} ${description}`) : undefined,
        tags: wpTerms.length > 0 ? wpTerms.slice(0, 3) : ['AssettoHub', endpoint === 'cars' ? 'Coche' : 'Circuito'],
        date: item.date,
        verified: true,
        realismTier: 'curated',
        needsResolve: true,
        installMethod: 'cm-host',
        hostLabel: 'AssettoHub · 1-Clic',
      };
    });

    if (realismOnly) {
      mods = mods.filter((m) => !NON_REALISTIC_RE.test(`${m.title} ${m.description}`));
    }

    return { mods, total, ok: true };
  } catch {
    return { mods: [], total: 0, ok: false };
  }
}

async function fetchAssettoHubMods(params: {
  query: string;
  category: ModCategory;
  page: number;
  realismOnly: boolean;
}): Promise<{ mods: ModItem[]; total: number; ok: boolean }> {
  const { query, category, page, realismOnly } = params;
  if (category === 'apps' || category === 'skins' || category === 'graphics') {
    return { mods: [], total: 0, ok: true };
  }

  if (category === 'cars') {
    return fetchAssettoHubEndpoint({ endpoint: 'cars', query, page, perPage: 12, realismOnly });
  }
  if (category === 'tracks') {
    return fetchAssettoHubEndpoint({ endpoint: 'tracks', query, page, perPage: 12, realismOnly });
  }

  // 'all' -> fetch both cars and tracks in parallel
  const [cars, tracks] = await Promise.all([
    fetchAssettoHubEndpoint({ endpoint: 'cars', query, page, perPage: 8, realismOnly }),
    fetchAssettoHubEndpoint({ endpoint: 'tracks', query, page, perPage: 6, realismOnly }),
  ]);

  const interleaved: ModItem[] = [];
  const max = Math.max(cars.mods.length, tracks.mods.length);
  for (let i = 0; i < max; i++) {
    if (cars.mods[i]) interleaved.push(cars.mods[i]);
    if (tracks.mods[i]) interleaved.push(tracks.mods[i]);
  }
  return { mods: interleaved, total: cars.total + tracks.total, ok: cars.ok || tracks.ok };
}

// ---------------------------------------------------------------------------
// 3. Assetto-DB.com (Brand-indexed car database with real specs & photos)
// ---------------------------------------------------------------------------
async function fetchAssettoDbMods(params: {
  brand: string;
  query: string;
  category: ModCategory;
  realismOnly: boolean;
}): Promise<{ mods: ModItem[]; total: number; ok: boolean }> {
  const { brand, query, category, realismOnly } = params;
  if (category !== 'all' && category !== 'cars') {
    return { mods: [], total: 0, ok: true };
  }

  const targetUrl =
    brand && brand !== 'all'
      ? `https://assetto-db.com/cars/${encodeURIComponent(toAssettoDbBrandSlug(brand))}`
      : 'https://assetto-db.com/cars/latest';

  try {
    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) return { mods: [], total: 0, ok: false };

    const html = await res.text();
    const blockRegex =
      /<div class="col-sm-6 col-md-3 carBlock">([\s\S]*?)<\/div>\s*<\/div>\s*(?=<div class="col-sm-6|<\/div>)/g;

    const mods: ModItem[] = [];
    let match: RegExpExecArray | null;

    while ((match = blockRegex.exec(html)) !== null) {
      const block = match[1];
      const titleMatch = block.match(/<div class="carName[^"]*">\s*<span>([^<]+)<\/span>/i);
      const hrefMatch = block.match(/href="(\/car\/[^"]+)"/i);
      const imgMatch = block.match(/<div class="carImage">[\s\S]*?<img\s+src="([^"]+)"/i);
      const brandMatch = block.match(/<div class="carBrand[^"]*">[\s\S]*?title="([^"]+)"/i);

      if (!titleMatch || !hrefMatch) continue;

      const rawTitle = decodeHtmlEntities(titleMatch[1].trim());
      const detectedBrand = brandMatch ? decodeHtmlEntities(brandMatch[1].trim()) : brand !== 'all' ? brand : inferBrand(rawTitle);
      const title =
        detectedBrand && !rawTitle.toLowerCase().includes(detectedBrand.toLowerCase())
          ? `${detectedBrand} ${rawTitle}`
          : rawTitle;

      const slug = hrefMatch[1].replace(/^\/car\//, '');
      const pageUrl = `https://assetto-db.com${hrefMatch[1]}`;
      // Upgrade blurry /med/ preview to full-res /big/ preview (with fallback in /api/image)
      const upgradedImgPath = imgMatch ? imgMatch[1].replace('/med/', '/big/') : null;
      const rawImg = upgradedImgPath
        ? upgradedImgPath.startsWith('http')
          ? upgradedImgPath
          : `https://assetto-db.com${upgradedImgPath}`
        : null;

      if (realismOnly && NON_REALISTIC_RE.test(title)) continue;

      mods.push({
        id: `assettodb-${slug}`,
        title,
        description: `Ficha y mod de ${detectedBrand || 'Assetto Corsa'} en Assetto-DB con vista previa HD y descarga directa para Content Manager.`,
        category: 'cars',
        source: 'assettodb',
        sourceName: 'Assetto-DB',
        imageUrl: proxyImageUrl(rawImg),
        downloadUrl: pageUrl,
        pageUrl,
        brand: detectedBrand,
        hp: extractHorsepower(title),
        drivetrain: inferDrivetrain(title),
        tags: [detectedBrand || 'Assetto-DB', 'Base de Datos'],
        verified: true,
        realismTier: 'curated',
        needsResolve: true,
        installMethod: 'cm-host',
        hostLabel: 'Assetto-DB',
      });
    }

    let filtered = mods;
    if (query.trim()) {
      const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      filtered = filtered.filter((m) => {
        const hay = `${m.title} ${m.brand || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    return { mods: filtered.slice(0, 16), total: filtered.length, ok: true };
  } catch {
    return { mods: [], total: 0, ok: false };
  }
}

// ---------------------------------------------------------------------------
// 4. ACMods.net (WordPress REST API — Cars, Tracks, Apps, Skins)
// ---------------------------------------------------------------------------
interface WpPost {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  categories: number[];
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
    'wp:term'?: Array<Array<{ id: number; name: string; slug: string }>>;
  };
}

function mapAcModsCategory(catIds: number[]): ModItemCategory {
  if (catIds.includes(3)) return 'tracks';
  if (catIds.includes(5)) return 'apps';
  if (catIds.includes(4)) return 'skins';
  return 'cars';
}

async function fetchAcMods(params: {
  query: string;
  category: ModCategory;
  page: number;
  perPage: number;
  realismOnly: boolean;
}): Promise<{ mods: ModItem[]; total: number; ok: boolean }> {
  const { query, category, page, perPage, realismOnly } = params;
  if (category === 'graphics') return { mods: [], total: 0, ok: true };

  const categoryMap: Record<Exclude<ModCategory, 'graphics'>, string> = {
    all: '2,3,4,5',
    cars: '2',
    tracks: '3',
    skins: '4',
    apps: '5',
  };

  const url = new URL('https://acmods.net/wp-json/wp/v2/posts');
  url.searchParams.set('_embed', '1');
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('page', String(page));
  url.searchParams.set('categories', categoryMap[category]);
  if (query.trim()) url.searchParams.set('search', query.trim());

  try {
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'ApexMods-AC-Hub/1.0', Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      if (res.status === 400) return { mods: [], total: 0, ok: true };
      return { mods: [], total: 0, ok: false };
    }

    const total = Number(res.headers.get('X-WP-Total') || '0');
    const posts: WpPost[] = await res.json();

    let mods: ModItem[] = posts.map((post) => {
      const title = stripHtml(post.title?.rendered || 'Sin título');
      const rawDesc = stripHtml(post.excerpt?.rendered || post.content?.rendered || '');
      const description =
        rawDesc.length > 180
          ? `${rawDesc.slice(0, 177).trim()}...`
          : rawDesc || 'Mod para Assetto Corsa listo para instalar en Content Manager.';

      const downloadUrl = extractBestDownloadLink(post.content?.rendered || '', post.link);
      const { installMethod, hostLabel } = classifyDownloadUrl(downloadUrl);

      const featuredImg = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;
      const contentImgs = [
        ...(post.content?.rendered?.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi) || []),
      ]
        .map((m) => m[1])
        .filter((u) => !/-\d{2,3}x\d{2,3}\./.test(u));
      const allProxiedImgs = [...new Set([featuredImg, ...contentImgs].filter(Boolean) as string[])]
        .slice(0, 6)
        .map((u) => proxyImageUrl(u))
        .filter((u): u is string => Boolean(u));
      const imageUrl = allProxiedImgs[0] || null;

      const wpTerms = post._embedded?.['wp:term']?.flat() || [];
      const tags = wpTerms
        .map((t) => t.name)
        .filter((name) => name && !/^assetto corsa/i.test(name))
        .slice(0, 3);

      const cat = mapAcModsCategory(post.categories || []);

      return {
        id: `acmods-${post.id}`,
        title,
        description,
        category: cat,
        source: 'acmods',
        sourceName: 'ACMods',
        imageUrl,
        images: allProxiedImgs.length > 1 ? allProxiedImgs : undefined,
        downloadUrl,
        pageUrl: post.link,
        brand: cat === 'cars' ? inferBrand(title) : undefined,
        hp: cat === 'cars' ? extractHorsepower(`${title} ${description}`) : undefined,
        drivetrain: cat === 'cars' ? inferDrivetrain(`${title} ${description}`) : undefined,
        tags: tags.length > 0 ? tags : ['Comunidad'],
        date: post.date,
        realismTier: 'community',
        installMethod,
        hostLabel,
      };
    });

    if (realismOnly) {
      mods = mods.filter((m) => !NON_REALISTIC_RE.test(`${m.title} ${m.description}`));
    }

    return { mods, total, ok: true };
  } catch {
    return { mods: [], total: 0, ok: false };
  }
}

// ---------------------------------------------------------------------------
// 5. GitHub Repositories API (Apps, HUDs, Lua Scripts, Shaders — Direct ZIP)
// ---------------------------------------------------------------------------
interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  stargazers_count: number;
  topics?: string[];
  updated_at: string;
  owner?: { login: string };
}

async function fetchGithubAcMods(params: {
  query: string;
  category: ModCategory;
}): Promise<{ mods: ModItem[]; ok: boolean }> {
  const { query, category } = params;
  if (category === 'cars' || category === 'tracks' || category === 'skins') {
    if (!query.trim()) return { mods: [], ok: true };
  }

  let ghQuery = '"assetto corsa"';
  if (category === 'apps') ghQuery += ' app OR hud OR lua';
  else if (category === 'graphics') ghQuery += ' shader OR ppfilter OR csp OR graphics';
  else if (category === 'cars') ghQuery += ' car mod';
  else if (category === 'tracks') ghQuery += ' track mod';

  if (query.trim()) ghQuery += ` ${query.trim()}`;

  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', ghQuery);
  url.searchParams.set('sort', 'stars');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('per_page', category === 'apps' || category === 'graphics' ? '12' : '5');

  try {
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'ApexMods-AC-Hub/1.0', Accept: 'application/vnd.github+json' },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) return { mods: [], ok: false };

    const data: { items?: GithubRepo[] } = await res.json();
    const items = data.items || [];

    const mods: ModItem[] = items
      .filter((repo) => repo.stargazers_count >= 5)
      .map((repo) => {
        const zipUrl = `https://github.com/${repo.full_name}/archive/refs/heads/${repo.default_branch || 'main'}.zip`;
        const inferredCat: ModItemCategory =
          category !== 'all'
            ? category
            : /shader|filter|csp|pure|sol|rain|weather/i.test(`${repo.name} ${repo.description || ''}`)
              ? 'graphics'
              : 'apps';

        return {
          id: `gh-${repo.id}`,
          title: repo.name.replace(/[-_]+/g, ' '),
          description:
            repo.description ||
            `Repositorio open-source de Assetto Corsa (${repo.stargazers_count} ★ en GitHub).`,
          category: inferredCat,
          source: 'github',
          sourceName: `GitHub · ★${repo.stargazers_count}`,
          imageUrl: proxyImageUrl(`https://opengraph.githubassets.com/1/${repo.full_name}`),
          downloadUrl: zipUrl,
          pageUrl: repo.html_url,
          author: repo.owner?.login,
          likes: repo.stargazers_count,
          tags: (repo.topics?.slice(0, 3) || ['Open Source', 'GitHub']).concat([
            `★ ${repo.stargazers_count}`,
          ]),
          date: repo.updated_at,
          realismTier: 'curated',
          installMethod: 'cm-direct',
          hostLabel: 'GitHub ZIP',
        };
      });

    return { mods, ok: true };
  } catch {
    return { mods: [], ok: false };
  }
}

// ---------------------------------------------------------------------------
// Unified Multi-Source Aggregator with Brand / Model / Discipline / Drivetrain
// ---------------------------------------------------------------------------
export async function searchAllMods(params: {
  query: string;
  brand: string;
  model: string;
  discipline: string;
  drivetrain: string;
  minHp?: number;
  maxHp?: number;
  sort: ModSort;
  category: ModCategory;
  source: string;
  page: number;
  realismOnly: boolean;
}): Promise<ModsApiResponse> {
  const {
    query,
    brand,
    model,
    discipline,
    drivetrain,
    minHp,
    maxHp,
    sort,
    category,
    source,
    page,
    realismOnly,
  } = params;

  // Build effective search query sent to upstream APIs (combines brand + model + free text)
  const upstreamParts: string[] = [];
  if (brand && brand !== 'all') upstreamParts.push(brand === 'Mercedes-Benz' ? 'Mercedes' : brand);
  if (model.trim()) upstreamParts.push(model.trim());
  if (query.trim()) upstreamParts.push(query.trim());
  const effectiveQuery = upstreamParts.join(' ').trim();
  const hasSpecificFilter = Boolean(effectiveQuery || (brand && brand !== 'all') || model.trim());

  // 1. Featured Pro Studios (only page 1)
  const featured =
    page === 1 && (source === 'all' || source === 'featured')
      ? FEATURED_MODS.filter((mod) => category === 'all' || mod.category === category)
      : [];

  const shouldFetchAcClub = source === 'all' || source === 'acclub';
  const shouldFetchAssettoHub = source === 'all' || source === 'assettohub';
  const shouldFetchAssettoDb =
    page === 1 && (source === 'all' || source === 'assettodb') && (category === 'all' || category === 'cars');
  const shouldFetchAcMods =
    source === 'acmods' ||
    (source === 'all' && (!realismOnly || hasSpecificFilter || category === 'skins' || category === 'apps'));
  const shouldFetchGithub =
    page === 1 &&
    (source === 'all' || source === 'github') &&
    (!brand || brand === 'all');

  const [acClubRes, assettoHubRes, assettoDbRes, acModsRes, githubRes] = await Promise.all([
    shouldFetchAcClub
      ? fetchAcClubMods({ query: effectiveQuery, category, page, perPage: 12 })
      : Promise.resolve({ mods: [], total: 0, ok: true }),
    shouldFetchAssettoHub
      ? fetchAssettoHubMods({ query: effectiveQuery, category, page, realismOnly })
      : Promise.resolve({ mods: [], total: 0, ok: true }),
    shouldFetchAssettoDb
      ? fetchAssettoDbMods({
          brand,
          query: [model.trim(), query.trim()].filter(Boolean).join(' '),
          category,
          realismOnly,
        })
      : Promise.resolve({ mods: [], total: 0, ok: true }),
    shouldFetchAcMods
      ? fetchAcMods({ query: effectiveQuery, category, page, perPage: 12, realismOnly })
      : Promise.resolve({ mods: [], total: 0, ok: true }),
    shouldFetchGithub
      ? fetchGithubAcMods({ query: effectiveQuery, category })
      : Promise.resolve({ mods: [], ok: true }),
  ]);

  let combined: ModItem[] = [
    ...featured,
    ...acClubRes.mods,
    ...assettoHubRes.mods,
    ...assettoDbRes.mods,
    ...acModsRes.mods,
    ...githubRes.mods,
  ];

  // Apply precise client-requested filters across all sources
  const modelLower = model.trim().toLowerCase();
  const queryTerms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  combined = combined.filter((m) => {
    const haystack = `${m.title} ${m.description} ${m.brand || ''} ${m.tags.join(' ')} ${m.author || ''}`;
    const hayLower = haystack.toLowerCase();

    if (brand && brand !== 'all' && !matchesBrand(haystack, brand)) return false;
    if (modelLower && !hayLower.includes(modelLower)) return false;
    if (queryTerms.length > 0 && !queryTerms.every((t) => hayLower.includes(t))) return false;
    if (discipline && discipline !== 'all' && !matchesDiscipline(haystack, discipline)) return false;
    if (drivetrain && drivetrain !== 'all') {
      const dt = m.drivetrain || inferDrivetrain(haystack);
      if (dt !== drivetrain) return false;
    }
    if (minHp !== undefined || maxHp !== undefined) {
      if (m.category !== 'cars') return false;
      const hp = m.hp ?? extractHorsepower(haystack);
      if (hp === undefined) return false;
      if (minHp !== undefined && hp < minHp) return false;
      if (maxHp !== undefined && hp > maxHp) return false;
    }
    return true;
  });

  // Deduplicate by normalized title
  const seen = new Set<string>();
  let deduped = combined.filter((m) => {
    const key = m.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort results
  if (sort === 'likes') {
    deduped = [...deduped].sort((a, b) => (b.likes || 0) - (a.likes || 0));
  } else if (sort === 'hp-desc') {
    deduped = [...deduped].sort((a, b) => (b.hp || 0) - (a.hp || 0));
  } else if (sort === 'hp-asc') {
    deduped = [...deduped].sort((a, b) => (a.hp ?? 99999) - (b.hp ?? 99999));
  } else if (sort === 'newest') {
    deduped = [...deduped].sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
  } else if (sort === 'az') {
    deduped = [...deduped].sort((a, b) => a.title.localeCompare(b.title));
  }

  const hasMore =
    (shouldFetchAcClub && page * 12 < acClubRes.total) ||
    (shouldFetchAssettoHub && assettoHubRes.mods.length >= 10) ||
    (shouldFetchAcMods && acModsRes.mods.length >= 10);

  return {
    mods: deduped,
    total:
      acClubRes.total +
      assettoHubRes.total +
      assettoDbRes.total +
      acModsRes.total +
      featured.length +
      githubRes.mods.length,
    page,
    hasMore,
    sourcesStatus: {
      acclub: !shouldFetchAcClub ? 'skipped' : acClubRes.ok ? 'ok' : 'error',
      assettohub: !shouldFetchAssettoHub ? 'skipped' : assettoHubRes.ok ? 'ok' : 'error',
      assettodb: !shouldFetchAssettoDb ? 'skipped' : assettoDbRes.ok ? 'ok' : 'error',
      acmods: !shouldFetchAcMods ? 'skipped' : acModsRes.ok ? 'ok' : 'error',
      github: !shouldFetchGithub ? 'skipped' : githubRes.ok ? 'ok' : 'error',
      featured: 'ok',
    },
  };
}

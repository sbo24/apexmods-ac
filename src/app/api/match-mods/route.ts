import { NextRequest, NextResponse } from 'next/server';
import { searchAllMods } from '@/lib/sources';
import type { ModItem } from '@/lib/types';

interface MatchRequestItem {
  folderId: string;
  title: string;
  category: 'cars' | 'tracks';
  brand?: string;
}

function scoreMatch(queryTitle: string, candidate: ModItem): number {
  const qWords = queryTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 2);
  const cTitle = candidate.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ');

  if (qWords.length === 0) return 0;
  let hits = 0;
  for (const w of qWords) {
    if (cTitle.includes(w)) hits++;
  }
  const ratio = hits / qWords.length;
  // Bonus for direct/host 1-click links
  const cmBonus = candidate.installMethod !== 'page-only' ? 0.15 : 0;
  return ratio + cmBonus;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { items?: MatchRequestItem[] };
    const items = (body.items || []).slice(0, 15);

    if (items.length === 0) {
      return NextResponse.json({ matches: {} });
    }

    const matches: Record<string, ModItem | null> = {};

    // Process in parallel chunks of 4 to stay fast and polite to upstream sources
    for (let i = 0; i < items.length; i += 4) {
      const batch = items.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          // Clean up noisy version/year suffixes for better search recall
          const cleanQuery = item.title
            .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
            .replace(/\bv\d+(?:\.\d+)*\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .split(' ')
            .slice(0, 4)
            .join(' ');

          if (!cleanQuery) return { folderId: item.folderId, mod: null };

          try {
            const res = await searchAllMods({
              query: cleanQuery,
              brand: 'all',
              model: '',
              discipline: 'all',
              drivetrain: 'all',
              sort: 'relevance',
              category: item.category,
              source: 'all',
              page: 1,
              realismOnly: false,
            });

            if (res.mods.length === 0) return { folderId: item.folderId, mod: null };

            let best: ModItem | null = null;
            let bestScore = 0.45;
            for (const cand of res.mods.slice(0, 10)) {
              const s = scoreMatch(cleanQuery, cand);
              if (s > bestScore) {
                bestScore = s;
                best = cand;
              }
            }
            return { folderId: item.folderId, mod: best };
          } catch {
            return { folderId: item.folderId, mod: null };
          }
        })
      );

      for (const r of batchResults) {
        matches[r.folderId] = r.mod;
      }
    }

    return NextResponse.json({ matches });
  } catch {
    return NextResponse.json({ error: 'Error buscando enlaces para tus mods' }, { status: 500 });
  }
}

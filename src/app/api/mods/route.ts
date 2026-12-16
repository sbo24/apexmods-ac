import { NextRequest, NextResponse } from 'next/server';
import { searchAllMods } from '@/lib/sources';
import type { ModCategory, ModSort } from '@/lib/types';

const VALID_CATEGORIES: ModCategory[] = ['all', 'cars', 'tracks', 'apps', 'skins', 'graphics'];
const VALID_SORTS: ModSort[] = ['relevance', 'likes', 'hp-desc', 'hp-asc', 'newest', 'az'];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const brand = searchParams.get('brand') || 'all';
  const model = searchParams.get('model') || '';
  const discipline = searchParams.get('discipline') || 'all';
  const drivetrain = searchParams.get('drivetrain') || 'all';
  const rawMinHp = searchParams.get('minHp');
  const rawMaxHp = searchParams.get('maxHp');
  const minHp = rawMinHp && !Number.isNaN(Number(rawMinHp)) ? Number(rawMinHp) : undefined;
  const maxHp = rawMaxHp && !Number.isNaN(Number(rawMaxHp)) ? Number(rawMaxHp) : undefined;
  const rawSort = (searchParams.get('sort') || 'relevance') as ModSort;
  const sort: ModSort = VALID_SORTS.includes(rawSort) ? rawSort : 'relevance';
  const rawCategory = (searchParams.get('category') || 'all') as ModCategory;
  const category: ModCategory = VALID_CATEGORIES.includes(rawCategory) ? rawCategory : 'all';
  const source = searchParams.get('source') || 'all';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const realismOnly = searchParams.get('realism') !== 'false';

  const result = await searchAllMods({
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
  });

  return NextResponse.json(result);
}

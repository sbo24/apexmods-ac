import { NextRequest, NextResponse } from 'next/server';
import {
  deleteLibraryMod,
  hasDatabaseConfigured,
  listLibraryFromDb,
  upsertLibraryMod,
} from '@/lib/db';
import type { ModItem } from '@/lib/types';

export async function GET() {
  if (!hasDatabaseConfigured()) {
    return NextResponse.json({
      favorites: [],
      customMods: [],
      storageMode: 'local',
    });
  }

  try {
    const data = await listLibraryFromDb();
    return NextResponse.json({
      favorites: data.favorites,
      customMods: data.customMods,
      storageMode: data.connected ? 'postgres' : 'local',
    });
  } catch {
    return NextResponse.json({
      favorites: [],
      customMods: [],
      storageMode: 'local',
    });
  }
}

export async function POST(request: NextRequest) {
  if (!hasDatabaseConfigured()) {
    return NextResponse.json({ ok: false, storageMode: 'local' });
  }

  try {
    const body = (await request.json()) as { kind?: 'favorite' | 'custom'; mod?: ModItem };
    if (!body.mod?.id || (body.kind !== 'favorite' && body.kind !== 'custom')) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const ok = await upsertLibraryMod(body.kind, body.mod);
    return NextResponse.json({ ok, storageMode: 'postgres' });
  } catch {
    return NextResponse.json({ ok: false, storageMode: 'local' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!hasDatabaseConfigured()) {
    return NextResponse.json({ ok: false, storageMode: 'local' });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const kind = searchParams.get('kind') as 'favorite' | 'custom' | null;

  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  try {
    const ok = await deleteLibraryMod(id, kind || undefined);
    return NextResponse.json({ ok, storageMode: 'postgres' });
  } catch {
    return NextResponse.json({ ok: false, storageMode: 'local' }, { status: 500 });
  }
}

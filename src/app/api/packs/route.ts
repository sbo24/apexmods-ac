import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createModPack, type ModPack, type ModPackItem } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      author?: string;
      description?: string;
      items?: ModPackItem[];
    };

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: 'Debes incluir al menos un mod en el pack' },
        { status: 400 }
      );
    }

    const id = crypto.randomBytes(4).toString('hex');
    const pack: ModPack = {
      id,
      name: (body.name || 'Mi Garaje de Assetto Corsa').trim().slice(0, 80),
      author: (body.author || 'Piloto AC').trim().slice(0, 40),
      description: (body.description || '').trim().slice(0, 240),
      items: body.items.slice(0, 200),
      createdAt: new Date().toISOString(),
    };

    const { storageMode } = await createModPack(pack);
    return NextResponse.json({ pack, storageMode });
  } catch {
    return NextResponse.json({ error: 'No se pudo crear el pack de mods' }, { status: 500 });
  }
}

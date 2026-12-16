import { NextRequest, NextResponse } from 'next/server';
import { getModPackById } from '@/lib/db';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{4,32}$/.test(id)) {
    return NextResponse.json({ error: 'ID de pack no válido' }, { status: 400 });
  }

  try {
    const pack = await getModPackById(id);
    if (!pack) {
      return NextResponse.json({ error: 'Pack no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ pack });
  } catch {
    return NextResponse.json({ error: 'Error al leer el pack' }, { status: 500 });
  }
}

import { Pool } from 'pg';
import type { ModItem } from './types';

let pool: Pool | null = null;
let initialized = false;

export function hasDatabaseConfigured(): boolean {
  return Boolean(process.env.POSTGRES_URL || process.env.DATABASE_URL);
}

function getPool(): Pool | null {
  const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!connectionString) return null;

  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 5,
      ssl: connectionString.includes('localhost') ? undefined : { rejectUnauthorized: false },
    });
  }
  return pool;
}

async function ensureSchema(db: Pool): Promise<void> {
  if (initialized) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS saved_mods (
      id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('favorite', 'custom')),
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (id, kind)
    );
  `);
  initialized = true;
}

export async function listLibraryFromDb(): Promise<{
  favorites: ModItem[];
  customMods: ModItem[];
  connected: boolean;
}> {
  const db = getPool();
  if (!db) return { favorites: [], customMods: [], connected: false };

  await ensureSchema(db);
  const res = await db.query<{ kind: 'favorite' | 'custom'; payload: ModItem }>(
    `SELECT kind, payload FROM saved_mods ORDER BY created_at DESC`
  );

  const favorites: ModItem[] = [];
  const customMods: ModItem[] = [];
  for (const row of res.rows) {
    if (row.kind === 'custom') customMods.push(row.payload);
    else favorites.push(row.payload);
  }

  return { favorites, customMods, connected: true };
}

export async function upsertLibraryMod(
  kind: 'favorite' | 'custom',
  mod: ModItem
): Promise<boolean> {
  const db = getPool();
  if (!db) return false;

  await ensureSchema(db);
  await db.query(
    `INSERT INTO saved_mods (id, kind, payload)
     VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (id, kind) DO UPDATE SET payload = EXCLUDED.payload`,
    [mod.id, kind, JSON.stringify(mod)]
  );
  return true;
}

export async function deleteLibraryMod(
  id: string,
  kind?: 'favorite' | 'custom'
): Promise<boolean> {
  const db = getPool();
  if (!db) return false;

  await ensureSchema(db);
  if (kind) {
    await db.query(`DELETE FROM saved_mods WHERE id = $1 AND kind = $2`, [id, kind]);
  } else {
    await db.query(`DELETE FROM saved_mods WHERE id = $1`, [id]);
  }
  return true;
}

import { Pool } from 'pg';
import type { ModItem } from './types';

export interface ModPackItem {
  id: string;
  folderId?: string;
  title: string;
  category: 'cars' | 'tracks' | 'apps' | 'skins' | 'graphics';
  brand?: string;
  hp?: number;
  imageUrl?: string | null;
  downloadUrl?: string;
  pageUrl?: string;
  sourceName?: string;
  installMethod?: 'cm-direct' | 'cm-host' | 'page-only';
  needsResolve?: boolean;
}

export interface ModPack {
  id: string;
  name: string;
  author: string;
  description?: string;
  items: ModPackItem[];
  createdAt: string;
}

let pool: Pool | null = null;
let initialized = false;

// Ephemeral in-memory fallback when Postgres isn't connected yet
const memoryPacks = new Map<string, ModPack>();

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
  await db.query(`
    CREATE TABLE IF NOT EXISTS mod_packs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      author TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      items JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

export async function createModPack(pack: ModPack): Promise<{ storageMode: 'postgres' | 'memory' }> {
  const db = getPool();
  if (!db) {
    memoryPacks.set(pack.id, pack);
    return { storageMode: 'memory' };
  }

  await ensureSchema(db);
  await db.query(
    `INSERT INTO mod_packs (id, name, author, description, items, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      pack.id,
      pack.name,
      pack.author,
      pack.description || '',
      JSON.stringify(pack.items),
      pack.createdAt,
    ]
  );
  return { storageMode: 'postgres' };
}

export async function getModPackById(id: string): Promise<ModPack | null> {
  const db = getPool();
  if (!db) {
    return memoryPacks.get(id) || null;
  }

  await ensureSchema(db);
  const res = await db.query<{
    id: string;
    name: string;
    author: string;
    description: string;
    items: ModPackItem[];
    created_at: Date;
  }>(`SELECT id, name, author, description, items, created_at FROM mod_packs WHERE id = $1`, [id]);

  const row = res.rows[0];
  if (!row) return memoryPacks.get(id) || null;

  return {
    id: row.id,
    name: row.name,
    author: row.author,
    description: row.description,
    items: row.items,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

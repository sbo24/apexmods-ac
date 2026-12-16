import { extractHorsepower } from './car-specs';
import type { ModItem } from './types';

export interface ScannedAcMod {
  folderId: string;
  title: string;
  category: 'cars' | 'tracks';
  brand?: string;
  hp?: number;
  author?: string;
  country?: string;
  length?: string;
  isStockKunos: boolean;
  // Populated after matching against ApexMods sources or manual URL
  matchedMod?: ModItem;
  customDownloadUrl?: string;
}

// Known official Kunos stock car & track folder prefixes/names so users can filter to mods only
const KUNOS_STOCK_CARS = new Set([
  'abarth500',
  'abarth500_s1',
  'alfa_romeo_giulietta_qv',
  'alfa_romeo_giulietta_qv_le',
  'bmw_1m',
  'bmw_1m_s3',
  'bmw_m3_e30',
  'bmw_m3_e30_drift',
  'bmw_m3_e30_dtm',
  'bmw_m3_e30_gra',
  'bmw_m3_e30_s1',
  'bmw_m3_e92',
  'bmw_m3_e92_drift',
  'bmw_m3_e92_s1',
  'bmw_m3_gt2',
  'bmw_z4',
  'bmw_z4_drift',
  'bmw_z4_gt3',
  'bmw_z4_s1',
  'ferrari_312t',
  'ferrari_458',
  'ferrari_458_gt2',
  'ferrari_458_s3',
  'ferrari_599xxevo',
  'ferrari_f40',
  'ferrari_f40_s3',
  'ferrari_laferrari',
  'ktm_xbow_r',
  'lotus_2_eleven',
  'lotus_49',
  'lotus_98t',
  'lotus_elise_sc',
  'lotus_elise_sc_s1',
  'lotus_elise_sc_s2',
  'lotus_evora_gtc',
  'lotus_evora_gx',
  'lotus_evora_s',
  'lotus_evora_s_s2',
  'lotus_exige_240',
  'lotus_exige_240_s3',
  'lotus_exige_s',
  'lotus_exige_s_roadster',
  'lotus_exige_scura',
  'lotus_exige_v6_cup',
  'lotus_exos_125',
  'lotus_exos_125_s1',
  'mclaren_mp412c',
  'mclaren_mp412c_gt3',
  'mercedes_sls',
  'mercedes_sls_gt3',
  'p4-5_2011',
  'pagani_huayra',
  'pagani_zonda_r',
  'ruf_yellowbird',
  'shelby_cobra_427sc',
  'tatuusfa1',
]);

const KUNOS_STOCK_TRACKS = new Set([
  'drift',
  'drag',
  'imola',
  'magione',
  'monza',
  'monza66',
  'mugello',
  'nurburgring',
  'silverstone',
  'silverstone-international',
  'silverstone-national',
  'spa',
  'trento-bondone',
  'vallelunga',
]);

function isKunosStock(folderId: string, category: 'cars' | 'tracks'): boolean {
  const lower = folderId.toLowerCase();
  if (lower.startsWith('ks_')) return true;
  if (category === 'cars') return KUNOS_STOCK_CARS.has(lower);
  return KUNOS_STOCK_TRACKS.has(lower);
}

function safeParseAcJson(raw: string): Record<string, unknown> | null {
  try {
    // Strip UTF-8 BOM, control chars inside strings, and trailing commas common in AC mod JSONs
    const cleaned = raw
      .replace(/^\uFEFF/, '')
      .replace(/[\u0000-\u001F]+/g, ' ')
      .replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function prettifyFolderName(folderId: string): string {
  return folderId
    .replace(/^(ks_|ac_|rss_|vrc_|urd_|mnba_|srp_)/i, (m) => m.replace('_', ' ').toUpperCase())
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scans a FileList from `<input type="file" webkitdirectory />` pointed at
 * `assettocorsa`, `assettocorsa/content`, `content/cars`, or `content/tracks`.
 * Only reads tiny `ui_car.json` / `ui_track.json` files (never heavy .kn5 models).
 */
export async function scanAssettoCorsaFiles(files: FileList): Promise<ScannedAcMod[]> {
  const carUiFiles = new Map<string, File>();
  const trackUiFiles = new Map<string, File>();
  const fallbackCarFolders = new Set<string>();
  const fallbackTrackFolders = new Set<string>();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const rel = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
    const parts = rel.split('/');

    // Detect cars/<folderId>/ui/ui_car.json
    const carsIdx = parts.findIndex((p) => p.toLowerCase() === 'cars');
    if (carsIdx !== -1 && parts[carsIdx + 1]) {
      const folderId = parts[carsIdx + 1];
      fallbackCarFolders.add(folderId);
      if (parts[parts.length - 1].toLowerCase() === 'ui_car.json') {
        carUiFiles.set(folderId, file);
      }
      continue;
    }

    // Detect tracks/<folderId>/ui/(<layout>/)?ui_track.json
    const tracksIdx = parts.findIndex((p) => p.toLowerCase() === 'tracks');
    if (tracksIdx !== -1 && parts[tracksIdx + 1]) {
      const folderId = parts[tracksIdx + 1];
      fallbackTrackFolders.add(folderId);
      if (parts[parts.length - 1].toLowerCase() === 'ui_track.json' && !trackUiFiles.has(folderId)) {
        trackUiFiles.set(folderId, file);
      }
      continue;
    }

    // Also handle if the user selected a single car/track folder directly
    const last = parts[parts.length - 1].toLowerCase();
    if (last === 'ui_car.json' && parts[0]) {
      carUiFiles.set(parts[0], file);
      fallbackCarFolders.add(parts[0]);
    } else if (last === 'ui_track.json' && parts[0]) {
      trackUiFiles.set(parts[0], file);
      fallbackTrackFolders.add(parts[0]);
    }
  }

  const results: ScannedAcMod[] = [];

  for (const folderId of fallbackCarFolders) {
    const uiFile = carUiFiles.get(folderId);
    let title = prettifyFolderName(folderId);
    let brand: string | undefined;
    let hp: number | undefined;
    let author: string | undefined;

    if (uiFile) {
      try {
        const text = await uiFile.text();
        const json = safeParseAcJson(text);
        if (json) {
          if (typeof json.name === 'string' && json.name.trim()) title = json.name.trim();
          if (typeof json.brand === 'string' && json.brand.trim()) brand = json.brand.trim();
          if (typeof json.author === 'string' && json.author.trim()) author = json.author.trim();
          const specs = json.specs as Record<string, unknown> | undefined;
          const bhpStr = typeof specs?.bhp === 'string' ? specs.bhp : '';
          hp = extractHorsepower(`${bhpStr} ${title}`);
        }
      } catch {
        // keep prettified folder name
      }
    }

    if (!hp) hp = extractHorsepower(title);

    results.push({
      folderId,
      title,
      category: 'cars',
      brand,
      hp,
      author,
      isStockKunos: isKunosStock(folderId, 'cars'),
    });
  }

  for (const folderId of fallbackTrackFolders) {
    const uiFile = trackUiFiles.get(folderId);
    let title = prettifyFolderName(folderId);
    let country: string | undefined;
    let length: string | undefined;
    let author: string | undefined;

    if (uiFile) {
      try {
        const text = await uiFile.text();
        const json = safeParseAcJson(text);
        if (json) {
          if (typeof json.name === 'string' && json.name.trim()) title = json.name.trim();
          if (typeof json.country === 'string' && json.country.trim()) country = json.country.trim();
          if (typeof json.length === 'string' && json.length.trim()) length = json.length.trim();
          if (typeof json.author === 'string' && json.author.trim()) author = json.author.trim();
        }
      } catch {
        // keep prettified folder name
      }
    }

    results.push({
      folderId,
      title,
      category: 'tracks',
      country,
      length,
      author,
      isStockKunos: isKunosStock(folderId, 'tracks'),
    });
  }

  results.sort((a, b) => {
    if (a.category !== b.category) return a.category === 'cars' ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  return results;
}

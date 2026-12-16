export type ModCategory = 'all' | 'cars' | 'tracks' | 'apps' | 'skins' | 'graphics';

export type ModItemCategory = Exclude<ModCategory, 'all'>;

export type ModSource =
  | 'featured'
  | 'acclub'
  | 'assettohub'
  | 'assettodb'
  | 'acmods'
  | 'github'
  | 'custom';

export type InstallMethod = 'cm-direct' | 'cm-host' | 'page-only';

export type ModSort = 'relevance' | 'likes' | 'hp-desc' | 'hp-asc' | 'newest' | 'az';

export interface ModItem {
  id: string;
  title: string;
  description: string;
  category: ModItemCategory;
  source: ModSource;
  sourceName: string;
  imageUrl: string | null;
  images?: string[];
  downloadUrl: string;
  pageUrl: string;
  author?: string;
  version?: string;
  size?: string;
  brand?: string;
  hp?: number;
  drivetrain?: 'RWD' | 'AWD' | 'FWD';
  tags: string[];
  date?: string;
  verified?: boolean;
  realismTier?: 'pro' | 'curated' | 'community';
  likes?: number;
  needsResolve?: boolean;
  installMethod: InstallMethod;
  hostLabel?: string;
}

export interface ModsApiResponse {
  mods: ModItem[];
  total: number;
  page: number;
  hasMore: boolean;
  sourcesStatus: {
    acclub: 'ok' | 'error' | 'skipped';
    assettohub: 'ok' | 'error' | 'skipped';
    assettodb: 'ok' | 'error' | 'skipped';
    acmods: 'ok' | 'error' | 'skipped';
    github: 'ok' | 'error' | 'skipped';
    featured: 'ok';
  };
}

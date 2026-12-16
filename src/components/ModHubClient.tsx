'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Car,
  Map as MapIcon,
  Gauge,
  Palette,
  Sparkles,
  LayoutGrid,
  Heart,
  Zap,
  Plus,
  HelpCircle,
  Loader2,
  X,
  Download,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  RotateCcw,
  Flame,
  Database,
  FolderSearch,
} from 'lucide-react';
import { buildContentManagerInstallUrl } from '@/lib/cm-protocol';
import {
  CAR_BRANDS,
  DISCIPLINE_OPTIONS,
  DRIVETRAIN_OPTIONS,
  SORT_OPTIONS,
} from '@/lib/filters';
import type { ModCategory, ModItem, ModsApiResponse, ModSort } from '@/lib/types';
import { ModCard } from './ModCard';
import { QuickInstallModal } from './QuickInstallModal';
import { ModDetailModal } from './ModDetailModal';
import { SetupGuideModal } from './SetupGuideModal';
import { GarageScannerModal } from './GarageScannerModal';

type TabKey = ModCategory | 'saved';

const CATEGORY_TABS: Array<{ key: TabKey; label: string; Icon: typeof Car }> = [
  { key: 'all', label: 'Todos', Icon: LayoutGrid },
  { key: 'cars', label: 'Coches', Icon: Car },
  { key: 'tracks', label: 'Circuitos', Icon: MapIcon },
  { key: 'apps', label: 'Apps y HUD', Icon: Gauge },
  { key: 'graphics', label: 'Gráficos', Icon: Sparkles },
  { key: 'skins', label: 'Skins', Icon: Palette },
  { key: 'saved', label: 'Mis Guardados', Icon: Heart },
];

const QUICK_SEARCHES = [
  'Ferrari',
  'Porsche',
  'BMW',
  'Drift',
  'F1',
  'GT3',
  'Nürburgring',
  'Touge',
  'HUD',
];

const STORAGE_FAVORITES = 'apexmods_favorites_v1';
const STORAGE_CUSTOM = 'apexmods_custom_v1';

interface ToastState {
  mod: ModItem;
  id: number;
}

export function ModHubClient() {
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [sourceFilter, setSourceFilter] = useState<
    'all' | 'acclub' | 'assettohub' | 'assettodb' | 'featured' | 'acmods' | 'github'
  >('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [modelInput, setModelInput] = useState<string>('');
  const [debouncedModel, setDebouncedModel] = useState<string>('');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');
  const [drivetrainFilter, setDrivetrainFilter] = useState<string>('all');
  const [minHpInput, setMinHpInput] = useState<string>('');
  const [maxHpInput, setMaxHpInput] = useState<string>('');
  const [debouncedMinHp, setDebouncedMinHp] = useState<string>('');
  const [debouncedMaxHp, setDebouncedMaxHp] = useState<string>('');
  const [sortBy, setSortBy] = useState<ModSort>('relevance');
  const [storageMode, setStorageMode] = useState<'postgres' | 'local'>('local');
  const [realismOnly, setRealismOnly] = useState(true);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [sourcesStatus, setSourcesStatus] = useState<ModsApiResponse['sourcesStatus'] | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [mods, setMods] = useState<ModItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<ModItem[]>([]);
  const [customMods, setCustomMods] = useState<ModItem[]>([]);
  const [recentlyInstalled, setRecentlyInstalled] = useState<Record<string, boolean>>({});

  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isGarageOpen, setIsGarageOpen] = useState(false);
  const [installedHistory, setInstalledHistory] = useState<ModItem[]>([]);
  const [selectedMod, setSelectedMod] = useState<ModItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved favorites & custom mods from Vercel Postgres (/api/library) with localStorage fallback
  useEffect(() => {
    let active = true;
    try {
      const savedFavs = localStorage.getItem(STORAGE_FAVORITES);
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
      const savedCustom = localStorage.getItem(STORAGE_CUSTOM);
      if (savedCustom) setCustomMods(JSON.parse(savedCustom));
    } catch {
      // ignore storage parse issues
    }

    fetch('/api/library')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            favorites: ModItem[];
            customMods: ModItem[];
            storageMode: 'postgres' | 'local';
          } | null
        ) => {
          if (!active || !data) return;
          setStorageMode(data.storageMode);
          if (data.storageMode === 'postgres') {
            setFavorites(data.favorites || []);
            setCustomMods(data.customMods || []);
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Debounce search, model, and horsepower inputs
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setDebouncedModel(modelInput.trim());
      setDebouncedMinHp(minHpInput.trim());
      setDebouncedMaxHp(maxHpInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, modelInput, minHpInput, maxHpInput]);

  const fetchMods = useCallback(
    async (targetPage: number, append: boolean) => {
      if (activeTab === 'saved') {
        setLoading(false);
        return;
      }

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const params = new URLSearchParams({
          category: activeTab,
          source: sourceFilter,
          page: String(targetPage),
          realism: String(realismOnly),
          brand: brandFilter,
          discipline: disciplineFilter,
          drivetrain: drivetrainFilter,
          sort: sortBy,
        });
        if (debouncedQuery) {
          params.set('q', debouncedQuery);
        }
        if (debouncedModel) {
          params.set('model', debouncedModel);
        }
        if (debouncedMinHp) {
          params.set('minHp', debouncedMinHp);
        }
        if (debouncedMaxHp) {
          params.set('maxHp', debouncedMaxHp);
        }

        const res = await fetch(`/api/mods?${params.toString()}`);
        if (!res.ok) throw new Error('Error al consultar el catálogo de mods');
        const data: ModsApiResponse = await res.json();

        setMods((prev) => {
          if (!append) return data.mods;
          const existingIds = new Set(prev.map((m) => m.id));
          return [...prev, ...data.mods.filter((m) => !existingIds.has(m.id))];
        });
        setTotal(data.total);
        setHasMore(data.hasMore);
        setSourcesStatus(data.sourcesStatus);
        setPage(targetPage);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error inesperado al buscar mods');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      activeTab,
      sourceFilter,
      debouncedQuery,
      debouncedModel,
      debouncedMinHp,
      debouncedMaxHp,
      brandFilter,
      disciplineFilter,
      drivetrainFilter,
      sortBy,
      realismOnly,
    ]
  );

  const hasActiveFilters =
    brandFilter !== 'all' ||
    Boolean(modelInput.trim()) ||
    Boolean(minHpInput.trim()) ||
    Boolean(maxHpInput.trim()) ||
    disciplineFilter !== 'all' ||
    drivetrainFilter !== 'all' ||
    sourceFilter !== 'all' ||
    sortBy !== 'relevance' ||
    Boolean(searchInput.trim());

  function resetAllFilters() {
    setBrandFilter('all');
    setModelInput('');
    setDebouncedModel('');
    setMinHpInput('');
    setMaxHpInput('');
    setDebouncedMinHp('');
    setDebouncedMaxHp('');
    setDisciplineFilter('all');
    setDrivetrainFilter('all');
    setSourceFilter('all');
    setSortBy('relevance');
    setSearchInput('');
    setDebouncedQuery('');
  }

  useEffect(() => {
    fetchMods(1, false);
  }, [fetchMods]);

  async function handleInstallCM(mod: ModItem) {
    let targetDownloadUrl = mod.downloadUrl;
    let resolvedMethod = mod.installMethod;

    if (mod.needsResolve) {
      setResolvingId(mod.id);
      try {
        const res = await fetch(`/api/resolve-download?url=${encodeURIComponent(mod.pageUrl)}`);
        if (res.ok) {
          const data: { downloadUrl: string; installMethod: ModItem['installMethod'] } =
            await res.json();
          if (data.downloadUrl) {
            targetDownloadUrl = data.downloadUrl;
            resolvedMethod = data.installMethod;
          }
        }
      } catch {
        // fallback to pageUrl
      } finally {
        setResolvingId(null);
      }
    }

    // If the resolved link is a portal page (e.g. OverTake/RaceDepartment login-gated download),
    // open it directly in a new tab instead of sending an HTML page to Content Manager
    if (resolvedMethod === 'page-only') {
      window.open(targetDownloadUrl, '_blank', 'noopener,noreferrer');
      setRecentlyInstalled((prev) => ({ ...prev, [mod.id]: true }));
      return;
    }

    const cmUri = buildContentManagerInstallUrl(targetDownloadUrl);

    // Trigger acmanager:// URI via hidden anchor so Windows launches Content Manager
    const link = document.createElement('a');
    link.href = cmUri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    const resolvedMod: ModItem = { ...mod, downloadUrl: targetDownloadUrl };
    setRecentlyInstalled((prev) => ({ ...prev, [mod.id]: true }));
    setInstalledHistory((prev) =>
      prev.some((m) => m.id === resolvedMod.id) ? prev : [resolvedMod, ...prev]
    );
    setToast({ mod: resolvedMod, id: Date.now() });

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 6500);
  }

  function handleToggleFavorite(mod: ModItem) {
    const exists = favorites.some((f) => f.id === mod.id);
    setFavorites((prev) => {
      const next = exists ? prev.filter((f) => f.id !== mod.id) : [mod, ...prev];
      try {
        localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });

    if (storageMode === 'postgres') {
      if (exists) {
        fetch(`/api/library?id=${encodeURIComponent(mod.id)}&kind=favorite`, {
          method: 'DELETE',
        }).catch(() => {});
      } else {
        fetch('/api/library', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'favorite', mod }),
        }).catch(() => {});
      }
    }
  }

  function handleSaveCustomMod(mod: ModItem) {
    setCustomMods((prev) => {
      const next = [mod, ...prev];
      try {
        localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });

    if (storageMode === 'postgres') {
      fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'custom', mod }),
      }).catch(() => {});
    }
  }

  function handleDeleteCustomMod(modId: string) {
    setCustomMods((prev) => {
      const next = prev.filter((m) => m.id !== modId);
      try {
        localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setFavorites((prev) => {
      const next = prev.filter((m) => m.id !== modId);
      try {
        localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (storageMode === 'postgres') {
      fetch(`/api/library?id=${encodeURIComponent(modId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  }

  const favoriteIds = new Set(favorites.map((f) => f.id));

  // Combined saved mods when on the "Mis Guardados" tab
  const savedModsList: ModItem[] = (() => {
    const map = new Map<string, ModItem>();
    for (const m of customMods) map.set(m.id, m);
    for (const m of favorites) if (!map.has(m.id)) map.set(m.id, m);
    const list = Array.from(map.values());
    if (!debouncedQuery) return list;
    const q = debouncedQuery.toLowerCase();
    return list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
    );
  })();

  const displayedMods = activeTab === 'saved' ? savedModsList : mods;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              setSearchInput('');
              setDebouncedQuery('');
              setSourceFilter('all');
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-red-700 text-white shadow-lg shadow-red-900/40">
              <Zap className="h-5 w-5 fill-current" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">
                Apex<span className="text-red-500">Mods</span>
              </span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-zinc-400">
                Assetto Corsa · Content Manager 1-Click
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsGarageOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer"
            >
              <FolderSearch className="h-4 w-4 text-amber-400" />
              <span>Mi Garaje / Compartir</span>
            </button>

            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white cursor-pointer"
            >
              <HelpCircle className="h-4 w-4 text-red-400" />
              <span className="hidden md:inline">¿Cómo funciona?</span>
            </button>

            <button
              type="button"
              onClick={() => setIsQuickModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-red-950/40 transition-colors hover:bg-red-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Instalar por URL</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero + Search */}
      <section className="racing-grid-bg border-b border-zinc-800/70">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300">
              <Zap className="h-3.5 w-3.5 fill-current" />
              Instalación directa en Content Manager con un solo botón
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Todos tus mods de Assetto Corsa{' '}
              <span className="bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">
                en 1 clic
              </span>
            </h1>
            <p className="mt-3 text-sm text-zinc-400 sm:text-base">
              Busca coches, circuitos, apps y gráficos en tiempo real. Pulsa{' '}
              <strong className="text-zinc-200">Instalar en CM</strong> y Content Manager lo
              descargará e instalará automáticamente sin descomprimir nada.
            </p>

            {/* Search Input */}
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar coches, circuitos, F1, Porsche, drift, Nürburgring, HUD..."
                className="w-full rounded-2xl border border-zinc-700/80 bg-zinc-900/90 py-4 pl-12 pr-12 text-sm text-white placeholder-zinc-500 shadow-2xl outline-none backdrop-blur-md transition-all focus:border-red-500 focus:ring-2 focus:ring-red-500/20 sm:text-base"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedQuery('');
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quick Search Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs text-zinc-500">Populares:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setSearchInput(term);
                    setDebouncedQuery(term);
                    if (activeTab === 'saved') setActiveTab('all');
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    debouncedQuery.toLowerCase() === term.toLowerCase()
                      ? 'border-red-500 bg-red-600/20 text-red-300'
                      : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6">
        {/* Category Tabs & Source Filter */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_TABS.map(({ key, label, Icon }) => {
              const isActive = activeTab === key;
              const badgeCount =
                key === 'saved' ? customMods.length + favorites.filter((f) => !customMods.some((c) => c.id === f.id)).length : null;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'border-red-500 bg-red-600 text-white shadow-lg shadow-red-950/40'
                      : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {badgeCount !== null && badgeCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        isActive ? 'bg-white/20 text-white' : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab !== 'saved' && (
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setRealismOnly((prev) => !prev)}
                title="Prioriza fuentes fiables (RSS, VRC, AssettoCorsa.club, OverTake) y oculta mods ficticios o arcade"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  realismOnly
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Realismo Fiel</span>
              </button>

              <select
                value={sourceFilter}
                onChange={(e) =>
                  setSourceFilter(
                    e.target.value as
                      | 'all'
                      | 'acclub'
                      | 'assettohub'
                      | 'assettodb'
                      | 'featured'
                      | 'acmods'
                      | 'github'
                  )
                }
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 outline-none focus:border-red-500"
              >
                <option value="all">Todas las páginas (6 fuentes)</option>
                <option value="acclub">AssettoCorsa.club (Curado .7z)</option>
                <option value="assettohub">AssettoHub (920+ coches · 180+ pistas)</option>
                <option value="assettodb">Assetto-DB (Catálogo por marca)</option>
                <option value="featured">Estudios Pro (RSS / VRC / OverTake)</option>
                <option value="acmods">ACMods Comunidad</option>
                <option value="github">GitHub (Apps y ZIP directo)</option>
              </select>
            </div>
          )}
        </div>

        {/* Advanced Brand / Model / Discipline / Drivetrain / Sort Filters */}
        {activeTab !== 'saved' && (
          <div className="mt-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/55 p-3.5 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-zinc-800/70">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
                <SlidersHorizontal className="h-3.5 w-3.5 text-red-400" />
                <span>Filtros avanzados (Marca, Modelo, Disciplina y Tracción)</span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-red-500/50 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Limpiar filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {/* Brand */}
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Marca
                </label>
                <select
                  value={brandFilter}
                  onChange={(e) => {
                    setBrandFilter(e.target.value);
                    if (e.target.value !== 'all' && activeTab !== 'cars' && activeTab !== 'all') {
                      setActiveTab('cars');
                    }
                  }}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-100 outline-none focus:border-red-500"
                >
                  <option value="all">Todas las marcas</option>
                  {CAR_BRANDS.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>
              </div>

              {/* Model */}
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Modelo / Circuito
                </label>
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="Ej: 911, GT3, M4, F40, Spa..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-red-500"
                />
              </div>

              {/* Discipline / Class */}
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Disciplina / Clase
                </label>
                <select
                  value={disciplineFilter}
                  onChange={(e) => setDisciplineFilter(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-100 outline-none focus:border-red-500"
                >
                  {DISCIPLINE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Drivetrain */}
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Tracción
                </label>
                <select
                  value={drivetrainFilter}
                  onChange={(e) => setDrivetrainFilter(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-100 outline-none focus:border-red-500"
                >
                  {DRIVETRAIN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort */}
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Ordenar por
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ModSort)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-100 outline-none focus:border-red-500"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Horsepower (CV) Range Filter */}
            <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-zinc-800/70 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                <span>Potencia (CV):</span>
              </div>
              <input
                type="number"
                min={0}
                max={2500}
                step={50}
                value={minHpInput}
                onChange={(e) => {
                  setMinHpInput(e.target.value);
                  if (e.target.value && activeTab !== 'cars' && activeTab !== 'all') {
                    setActiveTab('cars');
                  }
                }}
                placeholder="Mín CV (ej: 300)"
                className="w-32 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500"
              />
              <span className="text-xs text-zinc-500">—</span>
              <input
                type="number"
                min={0}
                max={2500}
                step={50}
                value={maxHpInput}
                onChange={(e) => {
                  setMaxHpInput(e.target.value);
                  if (e.target.value && activeTab !== 'cars' && activeTab !== 'all') {
                    setActiveTab('cars');
                  }
                }}
                placeholder="Máx CV (ej: 800)"
                className="w-32 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-amber-500"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '< 300 CV', min: '', max: '300' },
                  { label: '300–600 CV', min: '300', max: '600' },
                  { label: '600+ CV', min: '600', max: '' },
                  { label: '1000+ CV', min: '1000', max: '' },
                ].map((preset) => {
                  const isSelected = minHpInput === preset.min && maxHpInput === preset.max;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setMinHpInput('');
                          setMaxHpInput('');
                        } else {
                          setMinHpInput(preset.min);
                          setMaxHpInput(preset.max);
                          if (activeTab !== 'cars' && activeTab !== 'all') setActiveTab('cars');
                        }
                      }}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {storageMode === 'postgres' && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">
                  <Database className="h-3 w-3" />
                  BD Vercel Conectada
                </span>
              )}
            </div>

            {/* Active Sources Indicator */}
            {sourcesStatus && !loading && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                <span>Páginas consultadas:</span>
                {sourcesStatus.featured === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    RSS/VRC/OverTake ✓
                  </span>
                )}
                {sourcesStatus.acclub === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    AssettoCorsa.club ✓
                  </span>
                )}
                {sourcesStatus.assettohub === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    AssettoHub ✓
                  </span>
                )}
                {sourcesStatus.assettodb === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    Assetto-DB ✓
                  </span>
                )}
                {sourcesStatus.acmods === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    ACMods ✓
                  </span>
                )}
                {sourcesStatus.github === 'ok' && (
                  <span className="rounded-md bg-zinc-950 px-2 py-0.5 text-emerald-400">
                    GitHub ✓
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Status Bar */}
        <div className="mt-5 flex items-center justify-between text-xs text-zinc-400">
          <div>
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-red-500" />
                Buscando mods en tiempo real...
              </span>
            ) : activeTab === 'saved' ? (
              <span>
                Mostrando <strong className="text-zinc-200">{displayedMods.length}</strong> mods
                guardados en tu biblioteca local
              </span>
            ) : (
              <span>
                Mostrando <strong className="text-zinc-200">{displayedMods.length}</strong>
                {total > displayedMods.length ? ` de ~${total}` : ''} mods
                {debouncedQuery ? (
                  <>
                    {' '}
                    para <strong className="text-white">«{debouncedQuery}»</strong>
                  </>
                ) : null}
              </span>
            )}
          </div>

          {activeTab !== 'saved' && !loading && (
            <button
              type="button"
              onClick={() => fetchMods(1, false)}
              className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
          )}
        </div>

        {/* Error State */}
        {error && (
          <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-950/20 p-6 text-center">
            <p className="text-sm font-semibold text-red-300">{error}</p>
            <button
              type="button"
              onClick={() => fetchMods(1, false)}
              className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/50"
              >
                <div className="aspect-[16/9] animate-pulse bg-zinc-800/70" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-800" />
                  <div className="h-3 w-full animate-pulse rounded bg-zinc-800/70" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-zinc-800/70" />
                  <div className="pt-2">
                    <div className="h-9 w-full animate-pulse rounded-xl bg-zinc-800" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : displayedMods.length === 0 ? (
          /* Empty State */
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
            <Car className="h-12 w-12 text-zinc-600" />
            <h3 className="mt-4 text-lg font-bold text-zinc-200">
              {activeTab === 'saved'
                ? 'Aún no tienes mods guardados'
                : 'No encontramos mods con esa búsqueda'}
            </h3>
            <p className="mt-1.5 max-w-md text-xs text-zinc-400">
              {activeTab === 'saved'
                ? 'Pulsa el corazón en cualquier mod para guardarlo aquí, o añade tus propios enlaces con el botón «Instalar por URL».'
                : 'Prueba con otro término (por ejemplo: Porsche, BMW, Drift, Monza) o pega directamente el enlace del mod que quieras instalar.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {activeTab !== 'saved' && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setDebouncedQuery('');
                    setActiveTab('all');
                    setSourceFilter('all');
                  }}
                  className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700 cursor-pointer"
                >
                  Ver todos los mods
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsQuickModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Instalar mod por URL
              </button>
            </div>
          </div>
        ) : (
          /* Mod Grid */
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {displayedMods.map((mod) => (
                <ModCard
                  key={mod.id}
                  mod={mod}
                  isFavorite={favoriteIds.has(mod.id)}
                  isInstalledRecently={Boolean(recentlyInstalled[mod.id])}
                  isResolving={resolvingId === mod.id}
                  onInstallCM={handleInstallCM}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenDetails={setSelectedMod}
                  onDeleteCustom={handleDeleteCustomMod}
                />
              ))}
            </div>

            {/* Load More Pagination */}
            {activeTab !== 'saved' && hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchMods(page + 1, true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-6 py-3 text-sm font-bold text-white transition-colors hover:border-red-500/60 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-red-500" />
                      Cargando más mods...
                    </>
                  ) : (
                    'Cargar más mods'
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-zinc-800/80 bg-zinc-950/90 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong className="text-zinc-300">ApexMods</strong> — Buscador e instalador 1-clic para
            Assetto Corsa Content Manager.
          </p>
          <p>
            Los mods pertenecen a sus respectivos creadores. Usa{' '}
            <code className="font-mono text-zinc-400">acmanager://install</code> para instalar
            directamente.
          </p>
        </div>
      </footer>

      {/* Modals */}
      <QuickInstallModal
        isOpen={isQuickModalOpen}
        onClose={() => setIsQuickModalOpen(false)}
        onInstallUrl={handleInstallCM}
        onSaveCustomMod={handleSaveCustomMod}
      />

      <ModDetailModal
        mod={selectedMod}
        onClose={() => setSelectedMod(null)}
        onInstallCM={handleInstallCM}
      />

      <SetupGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />

      <GarageScannerModal
        isOpen={isGarageOpen}
        onClose={() => setIsGarageOpen(false)}
        installedFromApp={[
          ...installedHistory,
          ...savedModsList.filter((s) => !installedHistory.some((h) => h.id === s.id)),
        ]}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 w-full max-w-sm rounded-2xl border border-emerald-500/40 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">Enviado a Content Manager</p>
              <p className="mt-0.5 truncate text-xs text-zinc-300">{toast.mod.title}</p>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Acepta abrir Content Manager y pulsa <strong>Install</strong> en la esquina superior
                derecha.
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <a
                  href={toast.mod.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300"
                >
                  <Download className="h-3.5 w-3.5" />
                  ¿No se abrió? Descarga directa
                </a>
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(true)}
                  className="text-xs text-zinc-400 underline hover:text-zinc-200 cursor-pointer"
                >
                  Ayuda
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-zinc-500 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

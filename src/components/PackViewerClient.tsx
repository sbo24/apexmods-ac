'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Zap,
  Car,
  Map as MapIcon,
  FolderSearch,
  CheckCircle2,
  Download,
  Search,
  Loader2,
  ArrowLeft,
  Flame,
  Copy,
  Check,
  Users,
} from 'lucide-react';
import { scanAssettoCorsaFiles } from '@/lib/ac-scanner';
import { buildContentManagerInstallUrl } from '@/lib/cm-protocol';
import type { ModPack, ModPackItem } from '@/lib/db';

export function PackViewerClient() {
  const params = useParams<{ id: string }>();
  const packId = typeof params?.id === 'string' ? params.id : '';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pack, setPack] = useState<ModPack | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [myInstalledFolders, setMyInstalledFolders] = useState<Set<string>>(new Set());
  const [myInstalledTitles, setMyInstalledTitles] = useState<Set<string>>(new Set());
  const [hasScannedOwn, setHasScannedOwn] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(false);

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [installingAll, setInstallingAll] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/packs/${encodeURIComponent(packId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Pack no encontrado'))))
      .then((data: { pack: ModPack }) => {
        if (active) setPack(data.pack);
      })
      .catch(() => {
        if (active) setError('Este pack de mods no existe o ha expirado.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [packId]);

  async function handleCompareOwnFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const scanned = await scanAssettoCorsaFiles(files);
    setMyInstalledFolders(new Set(scanned.map((s) => s.folderId.toLowerCase())));
    setMyInstalledTitles(new Set(scanned.map((s) => s.title.toLowerCase().trim())));
    setHasScannedOwn(true);
    setOnlyMissing(true);
    e.target.value = '';
  }

  function isAlreadyOwned(item: ModPackItem): boolean {
    if (!hasScannedOwn) return false;
    if (item.folderId && myInstalledFolders.has(item.folderId.toLowerCase())) return true;
    return myInstalledTitles.has(item.title.toLowerCase().trim());
  }

  async function installSingleItem(item: ModPackItem) {
    if (!item.downloadUrl) return;

    let targetUrl = item.downloadUrl;
    let method = item.installMethod || 'cm-host';

    if (item.needsResolve && item.pageUrl) {
      setResolvingId(item.id);
      try {
        const res = await fetch(`/api/resolve-download?url=${encodeURIComponent(item.pageUrl)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            downloadUrl?: string;
            installMethod?: ModPackItem['installMethod'];
          };
          if (data.downloadUrl) targetUrl = data.downloadUrl;
          if (data.installMethod) method = data.installMethod;
        }
      } catch {
        // fallback
      } finally {
        setResolvingId(null);
      }
    }

    if (method === 'page-only') {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } else {
      const a = document.createElement('a');
      a.href = buildContentManagerInstallUrl(targetUrl);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    setSentIds((prev) => ({ ...prev, [item.id]: true }));
  }

  async function handleInstallAllMissing() {
    if (!pack) return;
    const queue = pack.items.filter((item) => item.downloadUrl && !isAlreadyOwned(item));
    if (queue.length === 0) return;

    setInstallingAll(true);
    for (const item of queue) {
      await installSingleItem(item);
      await new Promise((r) => setTimeout(r, 900));
    }
    setInstallingAll(false);
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-red-500" />
        Cargando pack de mods...
      </div>
    );
  }

  if (error || !pack) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-6 text-center">
        <h1 className="text-xl font-bold text-white">{error || 'Pack no encontrado'}</h1>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a ApexMods
        </Link>
      </div>
    );
  }

  const visibleItems = pack.items.filter((item) => !onlyMissing || !isAlreadyOwned(item));
  const downloadableMissingCount = pack.items.filter(
    (item) => item.downloadUrl && !isAlreadyOwned(item)
  ).length;
  const ownedCount = pack.items.filter((item) => isAlreadyOwned(item)).length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-zinc-300 hover:text-white">
            <ArrowLeft className="h-4 w-4 text-red-500" />
            Volver al buscador ApexMods
          </Link>
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-600 cursor-pointer"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Pack Header */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300">
                <Users className="h-3.5 w-3.5" />
                Pack compartido por {pack.author}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">{pack.name}</h1>
              <p className="mt-1.5 text-xs text-zinc-400">
                {pack.items.length} mods en este pack
                {hasScannedOwn ? ` · Ya tienes ${ownedCount} · Te faltan ${pack.items.length - ownedCount}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                webkitdirectory=""
                multiple
                onChange={handleCompareOwnFolder}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-700 cursor-pointer"
              >
                <FolderSearch className="h-4 w-4 text-amber-400" />
                {hasScannedOwn ? 'Volver a comparar mi AC' : 'Comparar con mi carpeta de AC'}
              </button>

              {downloadableMissingCount > 0 && (
                <button
                  type="button"
                  disabled={installingAll}
                  onClick={handleInstallAllMissing}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-950/40 hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                >
                  {installingAll ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Enviando a Content Manager...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 fill-current" />
                      Instalar {hasScannedOwn ? 'los que me faltan' : 'todos en CM'} (
                      {downloadableMissingCount})
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {hasScannedOwn && (
            <div className="mt-4 flex items-center gap-3 border-t border-zinc-800 pt-4 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={onlyMissing}
                  onChange={(e) => setOnlyMissing(e.target.checked)}
                  className="accent-red-600"
                />
                Mostrar solo los mods que me faltan por instalar
              </label>
            </div>
          )}
        </div>

        {/* Mod Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const owned = isAlreadyOwned(item);
            const sent = Boolean(sentIds[item.id]);
            const resolving = resolvingId === item.id;

            return (
              <div
                key={item.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-zinc-900/70 ${
                  owned ? 'border-emerald-500/40 opacity-75' : 'border-zinc-800'
                }`}
              >
                <div className="relative aspect-[16/9] bg-zinc-950">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-700">
                      {item.category === 'tracks' ? (
                        <MapIcon className="h-12 w-12" />
                      ) : (
                        <Car className="h-12 w-12" />
                      )}
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-zinc-950/85 px-2.5 py-0.5 text-[11px] font-bold text-zinc-200">
                      {item.category === 'tracks' ? 'Circuito' : 'Coche'}
                    </span>
                    {owned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" />
                        Ya lo tienes
                      </span>
                    )}
                  </div>
                  {item.hp && (
                    <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/85 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                      <Flame className="h-3 w-3" />
                      {item.hp} CV
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="line-clamp-1 text-base font-bold text-white">{item.title}</h2>
                  {item.folderId && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                      carpeta: {item.folderId}
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-zinc-800/80">
                    {item.downloadUrl ? (
                      <>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => installSingleItem(item)}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer ${
                            sent
                              ? 'bg-emerald-600 hover:bg-emerald-500'
                              : 'bg-red-600 hover:bg-red-500'
                          }`}
                        >
                          {resolving ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Preparando...
                            </>
                          ) : sent ? (
                            <>
                              <Check className="h-4 w-4" />
                              Enviado a CM
                            </>
                          ) : (
                            <>
                              <Zap className="h-4 w-4 fill-current" />
                              Instalar en CM
                            </>
                          )}
                        </button>
                        <a
                          href={item.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Descarga directa"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </>
                    ) : (
                      <Link
                        href={`/?q=${encodeURIComponent(item.title)}`}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-2.5 text-xs font-bold text-zinc-100 hover:bg-zinc-700"
                      >
                        <Search className="h-4 w-4" />
                        Buscar descarga en ApexMods
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

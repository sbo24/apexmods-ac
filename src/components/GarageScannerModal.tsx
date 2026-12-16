'use client';

import { useRef, useState } from 'react';
import {
  X,
  FolderSearch,
  Share2,
  Sparkles,
  Check,
  Copy,
  Car,
  Map as MapIcon,
  Loader2,
  ExternalLink,
  CheckCircle2,
  Link2,
  Flame,
} from 'lucide-react';
import { scanAssettoCorsaFiles, type ScannedAcMod } from '@/lib/ac-scanner';
import { classifyDownloadUrl } from '@/lib/cm-protocol';
import type { ModPackItem } from '@/lib/db';
import type { ModItem } from '@/lib/types';

interface GarageScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  installedFromApp: ModItem[];
}

export function GarageScannerModal({
  isOpen,
  onClose,
  installedFromApp,
}: GarageScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scannedMods, setScannedMods] = useState<ScannedAcMod[]>([]);
  const [hideStockKunos, setHideStockKunos] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [matching, setMatching] = useState(false);
  const [creatingPack, setCreatingPack] = useState(false);

  const [packName, setPackName] = useState('Mi Garaje de Assetto Corsa');
  const [authorName, setAuthorName] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const visibleScanned = scannedMods.filter((m) => !hideStockKunos || !m.isStockKunos);

  async function handleFolderSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setScanning(true);
    setError(null);
    setShareUrl(null);
    try {
      const found = await scanAssettoCorsaFiles(files);
      setScannedMods(found);
      // Pre-select all non-stock mods (up to 40 by default)
      const modOnly = found.filter((m) => !m.isStockKunos);
      setSelectedIds(new Set(modOnly.slice(0, 40).map((m) => m.folderId)));
      if (found.length === 0) {
        setError(
          'No se encontraron carpetas de coches ni circuitos. Asegúrate de seleccionar la carpeta "content" (o "content/cars" / "content/tracks") de Assetto Corsa.'
        );
      }
    } catch {
      setError('Error leyendo la carpeta seleccionada.');
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  }

  function toggleSelect(folderId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedIds(new Set(visibleScanned.map((m) => m.folderId)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function handleAutoMatchLinks() {
    const targets = visibleScanned
      .filter((m) => selectedIds.has(m.folderId) && !m.matchedMod && !m.customDownloadUrl)
      .slice(0, 15);

    if (targets.length === 0) return;

    setMatching(true);
    setError(null);
    try {
      const res = await fetch('/api/match-mods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: targets.map((t) => ({
            folderId: t.folderId,
            title: t.title,
            category: t.category,
            brand: t.brand,
          })),
        }),
      });

      if (!res.ok) throw new Error('Error buscando enlaces');
      const data = (await res.json()) as { matches: Record<string, ModItem | null> };

      setScannedMods((prev) =>
        prev.map((m) => {
          const hit = data.matches?.[m.folderId];
          return hit ? { ...m, matchedMod: hit } : m;
        })
      );
    } catch {
      setError('No se pudieron buscar los enlaces automáticamente. Inténtalo de nuevo.');
    } finally {
      setMatching(false);
    }
  }

  function updateCustomUrl(folderId: string, url: string) {
    setScannedMods((prev) =>
      prev.map((m) => (m.folderId === folderId ? { ...m, customDownloadUrl: url } : m))
    );
  }

  async function handleCreateSharePack() {
    const items: ModPackItem[] = [];

    // 1. Add selected scanned mods from disk
    for (const m of visibleScanned) {
      if (!selectedIds.has(m.folderId)) continue;
      const customUrl = m.customDownloadUrl?.trim();
      if (customUrl) {
        const cls = classifyDownloadUrl(customUrl);
        items.push({
          id: `scan-${m.folderId}`,
          folderId: m.folderId,
          title: m.title,
          category: m.category,
          brand: m.brand,
          hp: m.hp,
          imageUrl: m.matchedMod?.imageUrl || null,
          downloadUrl: customUrl,
          pageUrl: customUrl,
          sourceName: cls.hostLabel,
          installMethod: cls.installMethod === 'page-only' ? 'cm-host' : cls.installMethod,
          needsResolve: false,
        });
      } else if (m.matchedMod) {
        items.push({
          id: m.matchedMod.id,
          folderId: m.folderId,
          title: m.title,
          category: m.category,
          brand: m.brand || m.matchedMod.brand,
          hp: m.hp || m.matchedMod.hp,
          imageUrl: m.matchedMod.imageUrl,
          downloadUrl: m.matchedMod.downloadUrl,
          pageUrl: m.matchedMod.pageUrl,
          sourceName: m.matchedMod.sourceName,
          installMethod: m.matchedMod.installMethod,
          needsResolve: m.matchedMod.needsResolve,
        });
      } else {
        items.push({
          id: `scan-${m.folderId}`,
          folderId: m.folderId,
          title: m.title,
          category: m.category,
          brand: m.brand,
          hp: m.hp,
          sourceName: 'Detectado en PC',
        });
      }
    }

    // 2. If user didn't scan a folder, allow sharing their ApexMods installed/saved mods!
    if (items.length === 0 && installedFromApp.length > 0) {
      for (const m of installedFromApp) {
        items.push({
          id: m.id,
          title: m.title,
          category: m.category,
          brand: m.brand,
          hp: m.hp,
          imageUrl: m.imageUrl,
          downloadUrl: m.downloadUrl,
          pageUrl: m.pageUrl,
          sourceName: m.sourceName,
          installMethod: m.installMethod,
          needsResolve: m.needsResolve,
        });
      }
    }

    if (items.length === 0) {
      setError('Escanea tu carpeta de Assetto Corsa o selecciona al menos un mod para compartir.');
      return;
    }

    setCreatingPack(true);
    setError(null);
    try {
      const res = await fetch('/api/packs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: packName.trim() || 'Mi Garaje de Assetto Corsa',
          author: authorName.trim() || 'Piloto AC',
          items,
        }),
      });
      if (!res.ok) throw new Error('Error al guardar el pack');
      const data = (await res.json()) as { pack: { id: string } };
      const fullUrl = `${window.location.origin}/pack/${data.pack.id}`;
      setShareUrl(fullUrl);
    } catch {
      setError('No se pudo generar el enlace compartible. Inténtalo de nuevo.');
    } finally {
      setCreatingPack(false);
    }
  }

  async function handleCopyShareUrl() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  const selectedCount = visibleScanned.filter((m) => selectedIds.has(m.folderId)).length;
  const matchedCount = visibleScanned.filter(
    (m) => selectedIds.has(m.folderId) && (m.matchedMod || m.customDownloadUrl?.trim())
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <FolderSearch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Mi Garaje · Detectar y Compartir Mods
              </h2>
              <p className="text-xs text-zinc-400">
                Lee tus mods instalados de Assetto Corsa y genera un enlace para que tus amigos se
                descarguen los mismos en 1 clic
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Folder Picker */}
          <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/70 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">
                  1. Escanea tu carpeta de Assetto Corsa
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Selecciona{' '}
                  <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">
                    ...\steamapps\common\assettocorsa\content
                  </code>{' '}
                  (o solo <code className="font-mono text-zinc-300">cars</code> /{' '}
                  <code className="font-mono text-zinc-300">tracks</code>). Todo se analiza en tu
                  navegador.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                webkitdirectory=""
                multiple
                onChange={handleFolderSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-950/40 hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Escaneando carpeta...
                  </>
                ) : (
                  <>
                    <FolderSearch className="h-4 w-4" />
                    Seleccionar carpeta de AC
                  </>
                )}
              </button>
            </div>

            {installedFromApp.length > 0 && scannedMods.length === 0 && (
              <p className="mt-3 text-xs text-emerald-400">
                También tienes <strong>{installedFromApp.length}</strong> mods en tu historial/guardados
                de ApexMods listos para compartir sin escanear nada.
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-xs text-red-300">
              {error}
            </div>
          )}

          {/* Scanned Mods List */}
          {scannedMods.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-bold text-white">
                    Detectados: {visibleScanned.length} mods
                  </span>
                  <span className="text-zinc-400">
                    ({selectedCount} seleccionados · {matchedCount} con enlace 1-clic)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-300">
                    <input
                      type="checkbox"
                      checked={hideStockKunos}
                      onChange={(e) => setHideStockKunos(e.target.checked)}
                      className="accent-red-600"
                    />
                    Ocultar contenido original de Kunos
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    Ninguno
                  </button>
                  <button
                    type="button"
                    disabled={matching || selectedCount === 0}
                    onClick={handleAutoMatchLinks}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 px-3 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50 cursor-pointer"
                  >
                    {matching ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Buscando enlaces...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Buscar enlaces 1-clic (hasta 15)
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/60 p-2.5">
                {visibleScanned.map((mod) => {
                  const isChecked = selectedIds.has(mod.folderId);
                  const hasLink = Boolean(mod.matchedMod || mod.customDownloadUrl?.trim());
                  return (
                    <div
                      key={mod.folderId}
                      className={`flex flex-col gap-2 rounded-xl border p-2.5 text-xs transition-colors sm:flex-row sm:items-center sm:justify-between ${
                        isChecked
                          ? 'border-zinc-700 bg-zinc-900/90'
                          : 'border-zinc-800/70 bg-zinc-950/50 opacity-65'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(mod.folderId)}
                          className="h-4 w-4 shrink-0 accent-red-600"
                        />
                        {mod.category === 'cars' ? (
                          <Car className="h-4 w-4 shrink-0 text-red-400" />
                        ) : (
                          <MapIcon className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-bold text-zinc-100">{mod.title}</span>
                            {mod.hp && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                <Flame className="h-2.5 w-2.5" />
                                {mod.hp} CV
                              </span>
                            )}
                          </div>
                          <span className="block truncate font-mono text-[10px] text-zinc-500">
                            carpeta: {mod.folderId}
                          </span>
                        </div>
                      </label>

                      <div className="flex items-center gap-2 sm:w-72">
                        {hasLink ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {mod.matchedMod?.sourceName || 'Enlace listo'}
                          </span>
                        ) : (
                          <div className="relative flex-1">
                            <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                            <input
                              type="url"
                              value={mod.customDownloadUrl || ''}
                              onChange={(e) => updateCustomUrl(mod.folderId, e.target.value)}
                              placeholder="O pega enlace (MEGA/ModsFire)..."
                              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1 pl-7 pr-2 text-[11px] text-zinc-200 placeholder-zinc-600 outline-none focus:border-red-500"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Share Pack Form */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">
              2. Crea el enlace para que tus amigos se descarguen los mismos mods
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                  Nombre del pack / servidor
                </label>
                <input
                  type="text"
                  value={packName}
                  onChange={(e) => setPackName(e.target.value)}
                  placeholder="Ej: Pack GT3 + Nürburgring con amigos"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                  Tu nombre / piloto (opcional)
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ej: Saúl"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-red-500"
                />
              </div>
            </div>

            {shareUrl && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5">
                <p className="text-xs font-bold text-emerald-300">
                  ¡Enlace creado! Pásaselo a tus amigos para que instalen tus mismos mods:
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="flex-1 truncate rounded-lg bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-200">
                    {shareUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                  >
                    Abrir
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/60 px-6 py-4">
          <span className="text-xs text-zinc-500">
            Tus amigos podrán comparar su carpeta y bajar solo los que les falten.
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={creatingPack || (selectedCount === 0 && installedFromApp.length === 0)}
              onClick={handleCreateSharePack}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-950/40 hover:bg-red-500 disabled:opacity-40 cursor-pointer"
            >
              {creatingPack ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generando enlace...
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  Generar enlace para amigos (
                  {selectedCount > 0 ? selectedCount : installedFromApp.length})
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

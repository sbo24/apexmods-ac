'use client';

import { useState } from 'react';
import { X, Zap, Plus, Link2, CheckCircle2, AlertCircle } from 'lucide-react';
import { classifyDownloadUrl } from '@/lib/cm-protocol';
import type { ModItem, ModItemCategory } from '@/lib/types';

interface QuickInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInstallUrl: (mod: ModItem) => void;
  onSaveCustomMod: (mod: ModItem) => void;
}

export function QuickInstallModal({
  isOpen,
  onClose,
  onInstallUrl,
  onSaveCustomMod,
}: QuickInstallModalProps) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ModItemCategory>('cars');
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  if (!isOpen) return null;

  const trimmedUrl = url.trim();
  const isValidUrl = /^https?:\/\/.+/i.test(trimmedUrl);
  const classified = isValidUrl ? classifyDownloadUrl(trimmedUrl) : null;

  function buildModObject(): ModItem {
    const cleanTitle =
      title.trim() ||
      trimmedUrl.split('/').filter(Boolean).pop()?.replace(/\.(zip|7z|rar)$/i, '') ||
      'Mod personalizado';

    const info = classifyDownloadUrl(trimmedUrl);
    return {
      id: `custom-${Date.now()}`,
      title: decodeURIComponent(cleanTitle),
      description: `Mod añadido manualmente desde ${info.hostLabel}. Listo para instalar con 1 clic en Content Manager.`,
      category,
      source: 'custom',
      sourceName: 'Mi Biblioteca',
      imageUrl: null,
      downloadUrl: trimmedUrl,
      pageUrl: trimmedUrl,
      tags: ['Personalizado', info.hostLabel],
      date: new Date().toISOString(),
      installMethod: info.installMethod === 'page-only' ? 'cm-host' : info.installMethod,
      hostLabel: info.hostLabel,
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidUrl) return;
    const mod = buildModObject();
    if (saveToLibrary) {
      onSaveCustomMod(mod);
    }
    onInstallUrl(mod);
    setUrl('');
    setTitle('');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Instalar cualquier mod por URL</h2>
              <p className="text-xs text-zinc-400">
                Pega un enlace de ModsFire, ShareMods, MEGA, Drive o .zip directo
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Enlace de descarga del mod *
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://modsfire.com/... o https://.../mi-coche.zip"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500"
            />
            {classified && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                {classified.installMethod !== 'page-only' ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Compatible con 1-clic en Content Manager ({classified.hostLabel})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Se intentará enviar a CM ({classified.hostLabel})
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Nombre del mod (opcional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Porsche 911 GT3 RS"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ModItemCategory)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-red-500"
              >
                <option value="cars">Coche</option>
                <option value="tracks">Circuito</option>
                <option value="apps">App / HUD</option>
                <option value="graphics">Gráficos / Clima</option>
                <option value="skins">Skin / Librea</option>
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={saveToLibrary}
              onChange={(e) => setSaveToLibrary(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 accent-red-600"
            />
            Guardar también este mod en mi pestaña «Mis Guardados»
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-700 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isValidUrl}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <Zap className="h-4 w-4 fill-current" />
              {saveToLibrary ? (
                <>
                  Guardar e Instalar en CM
                  <Plus className="h-3.5 w-3.5" />
                </>
              ) : (
                'Instalar en CM ahora'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

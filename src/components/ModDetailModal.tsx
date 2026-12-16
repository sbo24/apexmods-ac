'use client';

import { useEffect, useState } from 'react';
import {
  X,
  Zap,
  Download,
  ExternalLink,
  Copy,
  Check,
  Globe,
  ChevronLeft,
  ChevronRight,
  Flame,
  Scale,
  Gauge,
  Loader2,
} from 'lucide-react';
import { buildContentManagerInstallUrl } from '@/lib/cm-protocol';
import type { ModItem } from '@/lib/types';

interface ModDetailModalProps {
  mod: ModItem | null;
  onClose: () => void;
  onInstallCM: (mod: ModItem) => void;
}

interface ExtraDetails {
  images: string[];
  hp?: number;
  weight?: string;
  torque?: string;
  downloadUrl?: string;
}

export function ModDetailModal({ mod, onClose, onInstallCM }: ModDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [extra, setExtra] = useState<ExtraDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setExtra(null);
    if (!mod?.pageUrl) return;

    let cancelled = false;
    setLoadingDetails(true);
    fetch(`/api/mod-details?url=${encodeURIComponent(mod.pageUrl)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ExtraDetails | null) => {
        if (!cancelled && data) setExtra(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mod]);

  if (!mod) return null;

  const baseImages = [
    ...(mod.images || []),
    ...(mod.imageUrl ? [mod.imageUrl] : []),
  ];
  const allImages = [...new Set([...(extra?.images || []), ...baseImages])];
  const currentImg = allImages[activeIdx] || null;

  const displayHp = extra?.hp ?? mod.hp;
  const effectiveDownloadUrl = extra?.downloadUrl || mod.downloadUrl;
  const cmUri = buildContentManagerInstallUrl(effectiveDownloadUrl);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(cmUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HD Image Gallery */}
        {currentImg && (
          <div className="relative aspect-[16/9] w-full bg-zinc-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentImg}
              alt={mod.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-900 via-transparent to-black/30" />

            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-zinc-950/80 text-zinc-200 backdrop-blur-md hover:bg-zinc-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {allImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIdx((prev) => (prev - 1 + allImages.length) % allImages.length)
                  }
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950/80 text-white backdrop-blur-md hover:bg-red-600 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % allImages.length)}
                  aria-label="Foto siguiente"
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950/80 text-white backdrop-blur-md hover:bg-red-600 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="absolute bottom-3 right-4 rounded-full bg-zinc-950/85 px-3 py-1 font-mono text-xs font-semibold text-zinc-200 backdrop-blur-md">
                  {activeIdx + 1} / {allImages.length} fotos HD
                </span>
              </>
            )}

            {loadingDetails && (
              <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-zinc-950/80 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md">
                <Loader2 className="h-3 w-3 animate-spin text-red-400" />
                Buscando más fotos y ficha...
              </span>
            )}
          </div>
        )}

        {/* Thumbnail Strip when multiple photos exist */}
        {allImages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-b border-zinc-800 bg-zinc-950/80 px-5 py-2.5">
            {allImages.map((img, i) => (
              <button
                key={img}
                type="button"
                onClick={() => setActiveIdx(i)}
                className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                  i === activeIdx
                    ? 'border-red-500 ring-2 ring-red-500/30'
                    : 'border-zinc-800 opacity-65 hover:opacity-100'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img}
                  alt={`${mod.title} ${i + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="p-6">
          {!currentImg && (
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Specs & Metadata badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span className="rounded-md bg-zinc-800 px-2.5 py-1 font-semibold text-zinc-200">
              {mod.sourceName}
            </span>
            {displayHp && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono font-bold text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                {displayHp} CV
              </span>
            )}
            {extra?.weight && (
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 font-mono text-zinc-200">
                <Scale className="h-3.5 w-3.5 text-zinc-400" />
                {extra.weight}
              </span>
            )}
            {extra?.torque && (
              <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 font-mono text-zinc-200">
                <Gauge className="h-3.5 w-3.5 text-zinc-400" />
                {extra.torque}
              </span>
            )}
            {mod.drivetrain && (
              <span className="rounded-md border border-zinc-700 px-2.5 py-1 font-bold text-zinc-200">
                {mod.drivetrain}
              </span>
            )}
            {mod.hostLabel && (
              <span className="rounded-md border border-zinc-800 px-2.5 py-1 font-mono text-zinc-400">
                Host: {mod.hostLabel}
              </span>
            )}
          </div>

          <h2 className="mt-3 text-xl font-bold text-white">{mod.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">{mod.description}</p>

          {/* Protocol box */}
          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>Enlace directo Content Manager</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copiado' : 'Copiar URI'}
              </button>
            </div>
            <code className="mt-1.5 block truncate font-mono text-xs text-zinc-400">{cmUri}</code>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onInstallCM({ ...mod, downloadUrl: effectiveDownloadUrl })}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-red-500 cursor-pointer"
            >
              <Zap className="h-4 w-4 fill-current" />
              Instalar en Content Manager (1 Clic)
            </button>

            <a
              href={effectiveDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              <Download className="h-4 w-4" />
              Descarga manual
            </a>

            <a
              href={mod.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm font-medium text-zinc-300 hover:border-zinc-600 hover:text-white"
            >
              <Globe className="h-4 w-4" />
              Fuente
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import {
  Car,
  Map,
  Gauge,
  Palette,
  Sparkles,
  Download,
  ExternalLink,
  Heart,
  Zap,
  Check,
  Info,
  Trash2,
  ShieldCheck,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Flame,
} from 'lucide-react';
import type { ModItem, ModItemCategory } from '@/lib/types';

const CATEGORY_META: Record<
  ModItemCategory,
  { label: string; color: string; Icon: typeof Car }
> = {
  cars: {
    label: 'Coche',
    color: 'bg-red-500/15 text-red-300 border-red-500/30',
    Icon: Car,
  },
  tracks: {
    label: 'Circuito',
    color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Icon: Map,
  },
  apps: {
    label: 'App / HUD',
    color: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Icon: Gauge,
  },
  skins: {
    label: 'Skin',
    color: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Icon: Palette,
  },
  graphics: {
    label: 'Gráficos',
    color: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    Icon: Sparkles,
  },
};

interface ModCardProps {
  mod: ModItem;
  isFavorite: boolean;
  isInstalledRecently: boolean;
  isResolving?: boolean;
  onInstallCM: (mod: ModItem) => void;
  onToggleFavorite: (mod: ModItem) => void;
  onOpenDetails: (mod: ModItem) => void;
  onDeleteCustom?: (modId: string) => void;
}

export function ModCard({
  mod,
  isFavorite,
  isInstalledRecently,
  isResolving = false,
  onInstallCM,
  onToggleFavorite,
  onOpenDetails,
  onDeleteCustom,
}: ModCardProps) {
  const [imgError, setImgError] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);

  const meta = CATEGORY_META[mod.category] || CATEGORY_META.cars;
  const CategoryIcon = meta.Icon;

  const gallery =
    mod.images && mod.images.length > 0
      ? mod.images
      : mod.imageUrl
        ? [mod.imageUrl]
        : [];
  const currentImg = gallery[imgIndex] || mod.imageUrl;
  const hasMultipleImages = gallery.length > 1;
  const canOneClickCM = mod.installMethod !== 'page-only';

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/70 backdrop-blur-sm transition-all duration-200 hover:border-red-500/40 hover:bg-zinc-900 hover:shadow-xl hover:shadow-red-950/20">
      {/* Thumbnail */}
      <div
        onClick={() => onOpenDetails(mod)}
        className="relative aspect-[16/9] w-full cursor-pointer overflow-hidden bg-zinc-950"
      >
        {currentImg && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentImg}
            alt={mod.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-red-950/40 text-zinc-600">
            <CategoryIcon className="h-12 w-12 opacity-60" />
            <span className="mt-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
              {meta.label}
            </span>
          </div>
        )}

        {/* Inline multi-image arrows if card already has multiple images */}
        {hasMultipleImages && !imgError && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setImgIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
              }}
              aria-label="Foto anterior"
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/75 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-zinc-900 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setImgIndex((prev) => (prev + 1) % gallery.length);
              }}
              aria-label="Foto siguiente"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/75 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-zinc-900 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Gradient overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/15 to-transparent" />

        {/* Top Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${meta.color}`}
          >
            <CategoryIcon className="h-3 w-3" />
            {meta.label}
          </span>
          {mod.realismTier === 'pro' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-950/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
              <ShieldCheck className="h-3 w-3" />
              Físicas Pro
            </span>
          ) : mod.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-950/80 px-2 py-0.5 text-[11px] font-semibold text-sky-300 backdrop-blur-md">
              <ShieldCheck className="h-3 w-3" />
              Fiable · Probado
            </span>
          ) : null}
        </div>

        {/* Favorite button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(mod);
          }}
          title={isFavorite ? 'Quitar de guardados' : 'Guardar en favoritos'}
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-colors cursor-pointer ${
            isFavorite
              ? 'border-red-500/50 bg-red-600 text-white'
              : 'border-zinc-700/80 bg-zinc-950/70 text-zinc-300 hover:border-red-500/50 hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom metadata inside image */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] text-zinc-300">
          <span className="rounded-md bg-zinc-950/80 px-2 py-0.5 font-medium backdrop-blur-sm">
            {mod.sourceName}
          </span>
          <div className="flex items-center gap-1.5">
            {mod.hp && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/85 px-2 py-0.5 font-mono font-bold text-amber-300 backdrop-blur-sm">
                <Flame className="h-3 w-3" />
                {mod.hp} CV
              </span>
            )}
            {hasMultipleImages && (
              <span className="rounded-md bg-zinc-950/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 backdrop-blur-sm">
                {imgIndex + 1}/{gallery.length}
              </span>
            )}
            {mod.hostLabel && (
              <span className="hidden sm:inline rounded-md bg-zinc-950/80 px-2 py-0.5 font-mono text-zinc-400 backdrop-blur-sm">
                {mod.hostLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3
            onClick={() => onOpenDetails(mod)}
            className="line-clamp-1 cursor-pointer text-base font-bold text-zinc-100 transition-colors group-hover:text-red-400"
            title={mod.title}
          >
            {mod.title}
          </h3>
        </div>

        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-zinc-400">
          {mod.description}
        </p>

        {/* Tags */}
        {mod.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {mod.drivetrain && (
              <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-bold text-zinc-200">
                {mod.drivetrain}
              </span>
            )}
            {mod.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-zinc-800 bg-zinc-950/80 px-2 py-0.5 text-[10px] font-medium text-zinc-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="mt-4 flex items-center gap-2 pt-3 border-t border-zinc-800/80">
          {canOneClickCM ? (
            <button
              type="button"
              disabled={isResolving}
              onClick={() => onInstallCM(mod)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-70 cursor-pointer ${
                isInstalledRecently
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-red-600 text-white hover:bg-red-500 shadow-lg shadow-red-950/40'
              }`}
            >
              {isResolving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparando .7z...
                </>
              ) : isInstalledRecently ? (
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
          ) : (
            <a
              href={mod.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-100 px-3.5 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-white"
            >
              <ExternalLink className="h-4 w-4" />
              Abrir Portal Oficial
            </a>
          )}

          {/* Direct Download Fallback */}
          <a
            href={mod.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Descarga directa en el navegador (respaldo)"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
          >
            <Download className="h-4 w-4" />
          </a>

          {/* Info / Gallery Details */}
          <button
            type="button"
            onClick={() => onOpenDetails(mod)}
            title="Ver galería de fotos, potencia y enlace acmanager://"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white cursor-pointer"
          >
            <Info className="h-4 w-4" />
          </button>

          {mod.source === 'custom' && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(mod.id)}
              title="Eliminar de mi biblioteca"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 transition-colors hover:border-red-500/50 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

'use client';

import { X, Zap, Settings, CheckCircle2, Download } from 'lucide-react';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SetupGuideModal({ isOpen, onClose }: SetupGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                ¿Cómo funciona la instalación en 1 clic?
              </h2>
              <p className="text-xs text-zinc-400">
                Configuración rápida del protocolo acmanager:// en Windows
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

        <ol className="mt-5 space-y-3.5 text-sm text-zinc-300">
          <li className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-600/20 font-bold text-red-400">
              1
            </div>
            <div>
              <p className="font-semibold text-white">Abre Content Manager al menos una vez</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Al abrir Content Manager, registra automáticamente el enlace{' '}
                <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">
                  acmanager://
                </code>{' '}
                en Windows. Si no te salta al pulsar un mod, ve en CM a{' '}
                <span className="text-zinc-200">
                  Settings → Content Manager → General → «URL protocol»
                </span>{' '}
                y actívalo.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-600/20 font-bold text-red-400">
              2
            </div>
            <div>
              <p className="font-semibold text-white">Pulsa «Instalar en CM» en cualquier mod</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Tu navegador te pedirá permiso la primera vez («¿Abrir Content Manager?»). Marca
                «Recordar mi elección» para que las próximas veces sea instantáneo.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600/20 font-bold text-emerald-400">
              3
            </div>
            <div>
              <p className="font-semibold text-white">Content Manager descarga e instala el mod</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Verás aparecer el mod en el menú superior derecho de Content Manager (icono de
                descargas). Solo pulsa <strong>Install</strong> y ¡listo para correr!
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/50 px-3.5 py-2.5 text-xs text-zinc-400">
          <Download className="h-4 w-4 shrink-0 text-zinc-500" />
          <span>
            Si un servidor externo requiere un clic manual, siempre tienes el botón de{' '}
            <strong className="text-zinc-200">descarga directa</strong> al lado como respaldo.
          </span>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <a
            href="https://acstuff.club/app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 hover:text-red-300"
          >
            <Settings className="h-3.5 w-3.5" />
            ¿No tienes Content Manager? Descárgalo aquí
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-white cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

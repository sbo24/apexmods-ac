import { Suspense } from 'react';
import { PackViewerClient } from '@/components/PackViewerClient';

export default function PackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
          Cargando pack de mods...
        </div>
      }
    >
      <PackViewerClient />
    </Suspense>
  );
}

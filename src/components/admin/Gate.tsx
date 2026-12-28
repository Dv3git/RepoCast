import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getStaff, type Staff } from '@/lib/profiles';

/**
 * Control de acceso de cada página del panel: sin sesión lleva a entrar; con sesión pero
 * sin rol de administrador o auditor, enseña un aviso. Lo que hay dentro solo se calcula
 * (y solo llega al navegador) si se tiene permiso.
 */
export async function StaffGate({ path, children }: { path: string; children: (staff: Staff) => ReactNode | Promise<ReactNode> }) {
  const staff = await getStaff();
  if (!staff) redirect(`/entrar?next=${encodeURIComponent(path)}`);
  if (staff === 'forbidden') return <Forbidden />;
  return <>{await children(staff)}</>;
}

export function Forbidden() {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <p className="text-4xl" aria-hidden>
        🔒
      </p>
      <h1 className="mt-3 text-xl font-semibold">Acceso restringido</h1>
      <p className="mt-2 text-sm text-ink-300">El panel de administración es solo para el equipo de RepoCast. Tu cuenta no tiene permiso para verlo.</p>
      <Link href="/" className="focus-ring mt-6 inline-block rounded-lg border border-ink-700 px-4 py-2 text-sm hover:border-ink-600">
        Volver a la web
      </Link>
    </div>
  );
}

/** Esqueleto mientras carga una página del panel. */
export function AdminSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-ink-800" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card h-24 animate-pulse" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card h-56 animate-pulse" />
      ))}
    </div>
  );
}

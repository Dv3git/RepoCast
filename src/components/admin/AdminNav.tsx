'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const ADMIN_SECTIONS = [
  { href: '/admin', label: 'Resumen', icon: '📊' },
  { href: '/admin/episodios', label: 'Episodios', icon: '🎙️' },
  { href: '/admin/usuarios', label: 'Usuarios', icon: '👥' },
  { href: '/admin/costes', label: 'Uso y costes', icon: '💶' },
  { href: '/admin/configuracion', label: 'Configuración', icon: '⚙️' },
  { href: '/admin/auditoria', label: 'Auditoría', icon: '📜' },
  { href: '/admin/sistema', label: 'Sistema', icon: '🩺' },
] as const;

/** Enlaces del panel; `path` es null mientras no se conoce la ruta (prerenderizado). */
export function AdminNavLinks({ path }: { path: string | null }) {
  const active = (href: string) => path !== null && (href === '/admin' ? path === '/admin' : path.startsWith(href));
  return (
    <nav aria-label="Secciones del panel" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
      {ADMIN_SECTIONS.map((s) => (
        <Link
          key={s.href}
          href={s.href}
          aria-current={active(s.href) ? 'page' : undefined}
          className={`focus-ring flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
            active(s.href) ? 'bg-brand-500/15 text-white' : 'text-ink-300 hover:bg-ink-800 hover:text-white'
          }`}
        >
          <span aria-hidden>{s.icon}</span>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

export function AdminNav() {
  return <AdminNavLinks path={usePathname()} />;
}

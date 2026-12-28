import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Role } from '@/lib/profiles';
import { STATUS_LABELS, type EpisodeStatus } from '@/lib/types';

// Piezas visuales del panel de administración (componentes de servidor, sin estado).

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-400">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, description, action, children, className = '' }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-400">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const TONE = {
  neutral: 'text-ink-100',
  good: 'text-emerald-300',
  warn: 'text-amber-300',
  bad: 'text-rose-300',
  brand: 'text-brand-400',
} as const;
export type Tone = keyof typeof TONE;

export function StatCard({ label, value, hint, tone = 'neutral', href }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium tracking-wide text-ink-400 uppercase">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${TONE[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card focus-ring block p-4 transition hover:border-ink-600">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

const BADGE = {
  green: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  red: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  sky: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  brand: 'border-brand-500/40 bg-brand-500/15 text-violet-200',
  gray: 'border-ink-600 bg-ink-800 text-ink-300',
} as const;
export type BadgeColor = keyof typeof BADGE;

export function Badge({ color = 'gray', children, title }: { color?: BadgeColor; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${BADGE[color]}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: EpisodeStatus }) {
  const color: BadgeColor = status === 'ready' ? 'green' : status === 'failed' ? 'red' : 'amber';
  return <Badge color={color}>{status === 'ready' ? 'Listo' : status === 'failed' ? 'Fallido' : STATUS_LABELS[status]}</Badge>;
}

export function RoleBadge({ role }: { role: Role }) {
  if (role === 'admin') return <Badge color="brand">Administrador</Badge>;
  if (role === 'auditor') return <Badge color="sky">Auditor</Badge>;
  return <Badge>Usuario</Badge>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-ink-700 px-4 py-10 text-center text-sm text-ink-400">{children}</p>;
}

/** Tabla con cabecera fija y scroll horizontal en móvil. */
export function Table({ head, children, minWidth = 720 }: { head: ReactNode[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-ink-700 text-xs tracking-wide text-ink-400 uppercase">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-2 py-2.5 font-medium first:pl-0 last:pr-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-800">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <td className={`px-2 py-3 align-middle first:pl-0 last:pr-0 ${className}`}>{children}</td>;
}

/** Paginación con enlaces que conservan los filtros de la URL. */
export function Pagination({ page, pages, total, basePath, params }: { page: number; pages: number; total: number; basePath: string; params: Record<string, string | undefined> }) {
  if (pages <= 1) return <p className="mt-4 text-xs text-ink-400">{total} resultados</p>;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set('pagina', String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const link = 'focus-ring rounded-lg border border-ink-700 px-3 py-1.5 hover:border-ink-600';
  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between gap-3 text-sm">
      <p className="text-xs text-ink-400">
        {total} resultados · página {page} de {pages}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link className={link} href={href(page - 1)} rel="prev">
            ← Anterior
          </Link>
        ) : (
          <span className={`${link} opacity-40`}>← Anterior</span>
        )}
        {page < pages ? (
          <Link className={link} href={href(page + 1)} rel="next">
            Siguiente →
          </Link>
        ) : (
          <span className={`${link} opacity-40`}>Siguiente →</span>
        )}
      </div>
    </nav>
  );
}

/** Lista de pares etiqueta/valor para las fichas de detalle. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-ink-400">{k}</dt>
          <dd className="mt-0.5 break-words text-ink-100">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const inputClass = 'focus-ring w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm placeholder:text-ink-600';
export const buttonClass = 'focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600 disabled:cursor-not-allowed disabled:opacity-50';
export const primaryButtonClass = 'focus-ring brand-gradient rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50';
export const dangerButtonClass = 'focus-ring rounded-lg border border-rose-500/40 px-3 py-2 text-sm text-rose-200 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-50';

/** Barra de filtros: un formulario GET normal, funciona sin JavaScript. */
export function FilterBar({ action, children }: { action: string; children: ReactNode }) {
  return (
    <form action={action} method="get" className="flex flex-wrap items-end gap-2">
      {children}
      <button className={buttonClass}>Filtrar</button>
      <Link href={action} className="focus-ring rounded-lg px-2 py-2 text-sm text-ink-400 hover:text-white">
        Limpiar
      </Link>
    </form>
  );
}

export function SelectFilter({ name, label, value, options }: { name: string; label: string; value?: string; options: [string, string][] }) {
  return (
    <label className="text-xs text-ink-400">
      {label}
      <select name={name} defaultValue={value ?? ''} className={`${inputClass} mt-1 w-auto pr-8`}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ReadOnlyNotice() {
  return (
    <p className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-sm text-sky-100">
      Modo lectura: tu rol es <strong>auditor</strong>. Puedes consultarlo todo, pero los cambios están desactivados y los emails de los usuarios se muestran enmascarados.
    </p>
  );
}

import Link from 'next/link';
import type { AuditEntry } from '@/lib/admin/data';
import { AUDIT_ACTIONS } from '@/lib/audit';
import { formatDateTime } from '@/lib/format';
import { displayEmail, redactEmails } from '@/lib/privacy';
import { Badge, EmptyState, Table, Td } from './ui';

function targetHref(a: AuditEntry) {
  if (a.targetType === 'episode' && a.targetId && a.action !== 'episode.delete') return `/admin/episodios/${a.targetId}`;
  if (a.targetType === 'user' && a.targetId && a.action !== 'user.delete') return `/admin/usuarios/${a.targetId}`;
  if (a.targetType === 'settings') return '/admin/configuracion';
  return null;
}

/** Cambios de configuración guardados en details.changes, legibles. */
function Changes({ details }: { details: Record<string, unknown> }) {
  const changes = details.changes as { path: string; before: unknown; after: unknown }[] | undefined;
  if (!Array.isArray(changes) || !changes.length) return null;
  const fmt = (v: unknown) => (typeof v === 'string' ? `«${v}»` : JSON.stringify(v));
  return (
    <details className="mt-1 text-xs text-ink-400">
      <summary className="cursor-pointer hover:text-ink-300">Ver {changes.length} cambios</summary>
      <ul className="mt-1 space-y-0.5 font-mono">
        {changes.map((c) => (
          <li key={c.path} className="break-all">
            {c.path}: <span className="text-rose-300">{fmt(c.before)}</span> → <span className="text-emerald-300">{fmt(c.after)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function AuditList({ rows, canSeeEmails, compact = false }: { rows: AuditEntry[]; canSeeEmails: boolean; compact?: boolean }) {
  if (!rows.length) return <EmptyState>Sin cambios registrados.</EmptyState>;
  return (
    <Table head={compact ? ['Cuándo', 'Acción', 'Detalle', 'Quién'] : ['Cuándo', 'Acción', 'Detalle', 'Quién', '']} minWidth={compact ? 640 : 820}>
      {rows.map((a) => {
        const href = targetHref(a);
        return (
          <tr key={a.id} className="align-top">
            <Td className="text-xs whitespace-nowrap text-ink-400">{formatDateTime(a.createdAt)}</Td>
            <Td>
              <Badge color={a.action.endsWith('delete') || a.action === 'user.block' ? 'red' : a.action.startsWith('settings') ? 'brand' : 'gray'}>
                {AUDIT_ACTIONS[a.action] ?? a.action}
              </Badge>
            </Td>
            <Td className="max-w-md">
              <p className="break-words text-ink-100">{redactEmails(a.summary, canSeeEmails)}</p>
              <Changes details={a.details} />
            </Td>
            <Td className="text-xs text-ink-300">{displayEmail(a.actorEmail, canSeeEmails)}</Td>
            {!compact && (
              <Td>
                {href && (
                  <Link href={href} className="text-xs text-brand-400 hover:underline">
                    Ver →
                  </Link>
                )}
              </Td>
            )}
          </tr>
        );
      })}
    </Table>
  );
}

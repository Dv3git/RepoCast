import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { Badge, EmptyState, FilterBar, inputClass, PageHeader, Pagination, ReadOnlyNotice, RoleBadge, Section, SelectFilter, Table, Td } from '@/components/admin/ui';
import { listUsersAdmin, type UserFilters } from '@/lib/admin/data';
import { formatDate, formatRelative } from '@/lib/format';
import { displayEmail } from '@/lib/privacy';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Usuarios' };

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

async function Users({ searchParams }: { searchParams: PageProps<'/admin/usuarios'>['searchParams'] }) {
  const sp = await searchParams;
  const filters: UserFilters = {
    q: one(sp.q)?.slice(0, 100),
    role: (['user', 'auditor', 'admin'].includes(one(sp.rol) ?? '') ? one(sp.rol) : '') as UserFilters['role'],
    state: (['blocked', 'active'].includes(one(sp.estado) ?? '') ? one(sp.estado) : '') as UserFilters['state'],
    page: Number(one(sp.pagina) ?? 1) || 1,
  };
  const params = { q: filters.q, rol: filters.role, estado: filters.state };

  return (
    <StaffGate path="/admin/usuarios">
      {async (staff) => {
        const [{ rows, total, page, pages }, settings] = await Promise.all([listUsersAdmin(filters), getSettings()]);
        return (
          <div className="space-y-6">
            <PageHeader
              title="Usuarios"
              description="Cuentas registradas, su uso de hoy y sus permisos."
              actions={
                <a href="/api/admin/export?tipo=usuarios" className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                  ⬇ Exportar CSV
                </a>
              }
            />
            {!staff.canEdit && <ReadOnlyNotice />}
            <Section title="Filtros">
              <FilterBar action="/admin/usuarios">
                {staff.canEdit && (
                  <label className="min-w-48 flex-1 text-xs text-ink-400">
                    Buscar por email
                    <input name="q" defaultValue={filters.q} placeholder="nombre@ejemplo.com" className={`${inputClass} mt-1`} />
                  </label>
                )}
                <SelectFilter name="rol" label="Rol" value={filters.role} options={[['', 'Todos'], ['user', 'Usuarios'], ['auditor', 'Auditores'], ['admin', 'Administradores']]} />
                <SelectFilter name="estado" label="Estado" value={filters.state} options={[['', 'Todos'], ['active', 'Activos'], ['blocked', 'Bloqueados']]} />
              </FilterBar>
            </Section>
            <Section title={`${total} cuentas`}>
              {rows.length === 0 ? (
                <EmptyState>No hay cuentas con esos filtros.</EmptyState>
              ) : (
                <Table head={['Cuenta', 'Rol', 'Alta', 'Último acceso', 'Podcasts', 'Hoy', 'Estado']} minWidth={860}>
                  {rows.map((u) => {
                    const epLimit = u.profile.episodesPerDay ?? settings.limits.episodesPerUserPerDay;
                    const chatLimit = u.profile.chatPerDay ?? settings.limits.chatPerUserPerDay;
                    return (
                      <tr key={u.id} className="hover:bg-ink-850/60">
                        <Td className="max-w-72">
                          <Link href={`/admin/usuarios/${u.id}`} className="block truncate font-medium hover:underline">
                            {displayEmail(u.email, staff.canEdit)}
                          </Link>
                          {u.id === staff.id && <span className="text-xs text-brand-400">Tú</span>}
                        </Td>
                        <Td>
                          <RoleBadge role={u.profile.role} />
                        </Td>
                        <Td className="text-xs text-ink-300">{formatDate(u.createdAt)}</Td>
                        <Td className="text-xs text-ink-300">{u.lastSignInAt ? formatRelative(u.lastSignInAt) : 'Nunca'}</Td>
                        <Td className="tabular-nums">{u.episodes}</Td>
                        <Td className="text-xs whitespace-nowrap text-ink-300 tabular-nums">
                          <span title="Podcasts nuevos hoy / cupo">🎙 {u.episodesToday}/{epLimit}</span> · <span title="Preguntas al chat hoy / cupo">💬 {u.chatsToday}/{chatLimit}</span>
                          {(u.profile.episodesPerDay !== null || u.profile.chatPerDay !== null) && (
                            <span className="ml-1" title="Tiene un cupo propio">
                              ✱
                            </span>
                          )}
                        </Td>
                        <Td>{u.profile.blocked ? <Badge color="red">Bloqueado</Badge> : <Badge color="green">Activo</Badge>}</Td>
                      </tr>
                    );
                  })}
                </Table>
              )}
              <Pagination page={page} pages={pages} total={total} basePath="/admin/usuarios" params={params} />
            </Section>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function UsersAdminPage({ searchParams }: PageProps<'/admin/usuarios'>) {
  return (
    <Suspense fallback={<AdminSkeleton rows={1} />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { ActionButton } from '@/components/admin/controls';
import { Badge, EmptyState, FilterBar, inputClass, PageHeader, Pagination, ReadOnlyNotice, Section, SelectFilter, StatusBadge, Table, Td } from '@/components/admin/ui';
import { retryEpisodeAdmin, setEpisodeFlag } from '@/lib/admin/actions';
import { listEpisodesAdmin, type EpisodeFilters } from '@/lib/admin/data';
import { formatUsd } from '@/lib/costs';
import { formatDate, formatNumber, formatTime } from '@/lib/format';
import { displayEmail } from '@/lib/privacy';
import { LANGUAGES, STYLES } from '@/lib/types';

export const metadata: Metadata = { title: 'Episodios' };

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

async function Episodes({ searchParams }: { searchParams: PageProps<'/admin/episodios'>['searchParams'] }) {
  const sp = await searchParams;
  const filters: EpisodeFilters = {
    q: one(sp.q)?.slice(0, 100),
    status: (['ready', 'failed', 'running'].includes(one(sp.estado) ?? '') ? one(sp.estado) : '') as EpisodeFilters['status'],
    kind: (['overview', 'changes'].includes(one(sp.tipo) ?? '') ? one(sp.tipo) : '') as EpisodeFilters['kind'],
    visibility: (['hidden', 'featured'].includes(one(sp.visibilidad) ?? '') ? one(sp.visibilidad) : '') as EpisodeFilters['visibility'],
    sort: (['plays', 'cost'].includes(one(sp.orden) ?? '') ? one(sp.orden) : 'recent') as EpisodeFilters['sort'],
    page: Number(one(sp.pagina) ?? 1) || 1,
  };
  const params = { q: filters.q, estado: filters.status, tipo: filters.kind, visibilidad: filters.visibility, orden: filters.sort === 'recent' ? undefined : filters.sort };

  return (
    <StaffGate path="/admin/episodios">
      {async (staff) => {
        const { rows, total, page, pages } = await listEpisodesAdmin(filters);
        // En la exportación el filtro de tipo va como tipo_ep: «tipo» ya dice qué se exporta.
        const exportQs = new URLSearchParams(
          Object.entries({ ...params, tipo: undefined, tipo_ep: filters.kind }).filter((e): e is [string, string] => Boolean(e[1])),
        ).toString();
        return (
          <div className="space-y-6">
            <PageHeader
              title="Episodios"
              description="Todos los podcasts generados: destaca los mejores en la galería, oculta los que no deban verse y reintenta los que fallaron."
              actions={
                <a href={`/api/admin/export?tipo=episodios${exportQs ? `&${exportQs}` : ''}`} className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                  ⬇ Exportar CSV
                </a>
              }
            />
            {!staff.canEdit && <ReadOnlyNotice />}
            <Section title="Filtros">
              <FilterBar action="/admin/episodios">
                <label className="min-w-48 flex-1 text-xs text-ink-400">
                  Buscar
                  <input name="q" defaultValue={filters.q} placeholder="Repositorio, título o slug" className={`${inputClass} mt-1`} />
                </label>
                <SelectFilter name="estado" label="Estado" value={filters.status} options={[['', 'Todos'], ['ready', 'Listos'], ['running', 'En curso'], ['failed', 'Fallidos']]} />
                <SelectFilter name="tipo" label="Tipo" value={filters.kind} options={[['', 'Todos'], ['overview', 'Repositorio'], ['changes', 'Novedades']]} />
                <SelectFilter name="visibilidad" label="Visibilidad" value={filters.visibility} options={[['', 'Todas'], ['featured', 'Destacados'], ['hidden', 'Ocultos']]} />
                <SelectFilter name="orden" label="Orden" value={filters.sort} options={[['recent', 'Más recientes'], ['plays', 'Más escuchados'], ['cost', 'Más caros']]} />
              </FilterBar>
            </Section>

            <Section title={`${total} episodios`}>
              {rows.length === 0 ? (
                <EmptyState>No hay episodios con esos filtros.</EmptyState>
              ) : (
                <Table head={['Episodio', 'Estado', 'Ajustes', 'Autor', 'Escuchas', 'Coste', 'Acciones']} minWidth={980}>
                  {rows.map((e) => (
                    <tr key={e.id} className="hover:bg-ink-850/60">
                      <Td className="max-w-72">
                        <Link href={`/admin/episodios/${e.id}`} className="block truncate font-medium hover:underline">
                          {e.repo}
                        </Link>
                        <p className="truncate text-xs text-ink-400" title={e.title ?? undefined}>
                          {formatDate(e.createdAt)} · {e.kind === 'changes' ? 'Novedades' : 'Repositorio'}
                          {e.audioSeconds ? ` · ${formatTime(e.audioSeconds)}` : ''}
                        </p>
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge status={e.status} />
                          {e.featured && <Badge color="brand">★ Destacado</Badge>}
                          {e.hidden && <Badge>Oculto</Badge>}
                        </div>
                      </Td>
                      <Td className="text-xs text-ink-300">
                        {LANGUAGES[e.language]} · {STYLES[e.style].label}
                      </Td>
                      <Td className="max-w-48 truncate text-xs text-ink-300">
                        {e.ownerId ? (
                          <Link href={`/admin/usuarios/${e.ownerId}`} className="hover:underline">
                            {e.ownerEmail ? displayEmail(e.ownerEmail, staff.canEdit) : 'Cuenta borrada'}
                          </Link>
                        ) : (
                          <span className="text-ink-400">Sin autor</span>
                        )}
                      </Td>
                      <Td className="tabular-nums">{formatNumber(e.plays)}</Td>
                      <Td className="tabular-nums text-ink-300">{e.cost ? formatUsd(e.cost) : <span className="text-ink-400" title="Reutilizó un análisis o aún no ha gastado">—</span>}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1.5">
                          {e.status === 'ready' && (
                            <ActionButton canEdit={staff.canEdit} action={setEpisodeFlag.bind(null, e.id, 'featured', !e.featured)}>
                              {e.featured ? 'Quitar ★' : 'Destacar'}
                            </ActionButton>
                          )}
                          <ActionButton canEdit={staff.canEdit} action={setEpisodeFlag.bind(null, e.id, 'hidden', !e.hidden)}>
                            {e.hidden ? 'Mostrar' : 'Ocultar'}
                          </ActionButton>
                          {e.status === 'failed' && (
                            <ActionButton canEdit={staff.canEdit} action={retryEpisodeAdmin.bind(null, e.id)}>
                              Reintentar
                            </ActionButton>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </Table>
              )}
              <Pagination page={page} pages={pages} total={total} basePath="/admin/episodios" params={params} />
            </Section>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function EpisodesAdminPage({ searchParams }: PageProps<'/admin/episodios'>) {
  return (
    <Suspense fallback={<AdminSkeleton rows={1} />}>
      <Episodes searchParams={searchParams} />
    </Suspense>
  );
}

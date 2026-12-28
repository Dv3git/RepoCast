import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuditList } from '@/components/admin/AuditList';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { FilterBar, PageHeader, Pagination, Section, SelectFilter } from '@/components/admin/ui';
import { listAudit } from '@/lib/admin/data';

export const metadata: Metadata = { title: 'Auditoría' };

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

async function Audit({ searchParams }: { searchParams: PageProps<'/admin/auditoria'>['searchParams'] }) {
  const sp = await searchParams;
  const target = ['episode', 'user', 'settings'].includes(one(sp.sobre) ?? '') ? one(sp.sobre) : undefined;
  const page = Number(one(sp.pagina) ?? 1) || 1;
  return (
    <StaffGate path="/admin/auditoria">
      {async (staff) => {
        const { rows, total, pages, page: current } = await listAudit({ targetType: target, page });
        return (
          <div className="space-y-6">
            <PageHeader
              title="Auditoría"
              description="Cada cambio hecho desde el panel: quién, cuándo y qué. El registro solo admite añadir; no se puede editar ni borrar desde la aplicación."
              actions={
                <a href="/api/admin/export?tipo=auditoria" className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                  ⬇ Exportar CSV
                </a>
              }
            />
            <Section title="Filtros">
              <FilterBar action="/admin/auditoria">
                <SelectFilter name="sobre" label="Sobre" value={target} options={[['', 'Todo'], ['episode', 'Episodios'], ['user', 'Usuarios'], ['settings', 'Configuración']]} />
              </FilterBar>
            </Section>
            <Section title={`${total} entradas`}>
              <AuditList rows={rows} canSeeEmails={staff.canEdit} />
              <Pagination page={current} pages={pages} total={total} basePath="/admin/auditoria" params={{ sobre: target }} />
            </Section>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function AuditPage({ searchParams }: PageProps<'/admin/auditoria'>) {
  return (
    <Suspense fallback={<AdminSkeleton rows={1} />}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

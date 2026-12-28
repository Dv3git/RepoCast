import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { HBars } from '@/components/admin/charts';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { ActionButton, TypeToConfirm } from '@/components/admin/controls';
import { AuditList } from '@/components/admin/AuditList';
import { Badge, Facts, PageHeader, ReadOnlyNotice, Section, StatCard, StatusBadge } from '@/components/admin/ui';
import { deleteEpisodeAdmin, retryEpisodeAdmin, setEpisodeFlag } from '@/lib/admin/actions';
import { getEpisodeAdmin } from '@/lib/admin/data';
import { COST_STEPS, formatUsd, type CostStep } from '@/lib/costs';
import { formatDateTime, formatNumber, formatTime } from '@/lib/format';
import { displayEmail } from '@/lib/privacy';
import { CLAUDE_MODELS } from '@/lib/settings-schema';
import { DURATIONS, LANGUAGES, STYLES } from '@/lib/types';

export const metadata: Metadata = { title: 'Episodio' };

async function Detail({ params }: { params: PageProps<'/admin/episodios/[id]'>['params'] }) {
  const { id } = await params;
  return (
    <StaffGate path={`/admin/episodios/${id}`}>
      {async (staff) => {
        if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
        const e = await getEpisodeAdmin(id);
        if (!e) notFound();
        const steps = (Object.keys(COST_STEPS) as CostStep[]).filter((k) => k !== 'extras' && k !== 'chat');
        return (
          <div className="space-y-6">
            <Link href="/admin/episodios" className="text-sm text-ink-400 hover:text-white">
              ← Episodios
            </Link>
            <PageHeader
              title={e.repo}
              description={e.title ?? 'Sin título todavía'}
              actions={
                <>
                  {e.status === 'ready' && (
                    <Link href={`/e/${e.slug}`} className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                      Abrir episodio ↗
                    </Link>
                  )}
                  {e.status === 'ready' && (
                    <ActionButton canEdit={staff.canEdit} action={setEpisodeFlag.bind(null, e.id, 'featured', !e.featured)}>
                      {e.featured ? 'Quitar de destacados' : '★ Destacar'}
                    </ActionButton>
                  )}
                  <ActionButton canEdit={staff.canEdit} action={setEpisodeFlag.bind(null, e.id, 'hidden', !e.hidden)}>
                    {e.hidden ? 'Volver a mostrar' : 'Ocultar'}
                  </ActionButton>
                  {e.status === 'failed' && (
                    <ActionButton canEdit={staff.canEdit} variant="primary" action={retryEpisodeAdmin.bind(null, e.id)}>
                      Reintentar
                    </ActionButton>
                  )}
                </>
              }
            />
            {!staff.canEdit && <ReadOnlyNotice />}

            <div className="flex flex-wrap gap-1.5">
              <StatusBadge status={e.status} />
              {e.featured && <Badge color="brand">★ Destacado en la galería</Badge>}
              {e.hidden && <Badge>Oculto: nadie más puede abrirlo</Badge>}
            </div>

            {e.error && (
              <Section title="Error">
                <pre className="overflow-x-auto rounded-lg bg-ink-950 p-3 font-mono text-xs whitespace-pre-wrap text-rose-200">{e.error}</pre>
                <p className="mt-2 text-xs text-ink-400">Intentos en el último paso: {e.attempts}</p>
              </Section>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Coste de generación" value={formatUsd(e.cost)} hint={e.cost ? `${formatNumber(e.tokens)} tokens de Claude` : 'Reutilizó un análisis o aún no ha gastado'} />
              <StatCard label="Reproducciones" value={formatNumber(e.plays)} tone="brand" />
              <StatCard label="Chat" value={formatNumber(e.chats.count)} hint={`preguntas · ${formatUsd(e.chats.cost)}`} />
              <StatCard label="Notas de usuarios" value={formatNumber(e.notes)} hint={`${e.chapters} capítulos · ${e.turns} intervenciones`} />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section title="Ficha">
                <Facts
                  items={[
                    ['Slug', <code key="s" className="font-mono text-xs">{e.slug}</code>],
                    ['Tipo', e.kind === 'changes' ? `Novedades de ${e.baseRef} a ${e.ref}` : `Repositorio (${e.ref})`],
                    ['Commit', <code key="c" className="font-mono text-xs">{e.sha.slice(0, 12)}</code>],
                    ['Ajustes', `${LANGUAGES[e.language]} · ${DURATIONS[e.duration].label} · ${STYLES[e.style].label}`],
                    ['Duración del audio', e.audioSeconds ? formatTime(e.audioSeconds) : '—'],
                    ['Autor', e.ownerId ? <Link key="a" href={`/admin/usuarios/${e.ownerId}`} className="text-brand-400 hover:underline">{e.ownerEmail ? displayEmail(e.ownerEmail, staff.canEdit) : 'Cuenta borrada'}</Link> : 'Sin autor'],
                    ['Creado', formatDateTime(e.createdAt)],
                    ['Última actualización', formatDateTime(e.updatedAt)],
                    ['Estado detallado', e.statusDetail ?? '—'],
                    ['Modelos', [...(e.models.length ? e.models.map((m) => CLAUDE_MODELS[m as keyof typeof CLAUDE_MODELS]?.label ?? m) : e.cost ? ['Claude Haiku 5.5 (anterior al panel, no se guardaba)'] : []), ...e.ttsModels].join(' · ') || '—'],
                  ]}
                />
              </Section>
              <Section title="Coste por pasos" description={e.analysisShared > 1 ? `El análisis lo comparten ${e.analysisShared} episodios: solo lo pagó el primero.` : undefined}>
                <HBars format={(v) => formatUsd(v)} items={steps.map((k) => ({ label: COST_STEPS[k], value: e.breakdown[k] }))} />
                {e.extrasCost > 0 && <p className="mt-3 text-xs text-ink-400">Flujo y glosario del análisis: {formatUsd(e.extrasCost)} (se cuentan aparte, una vez por análisis).</p>}
              </Section>
            </div>

            <Section title="Historial en el panel">
              <AuditList rows={e.audit} canSeeEmails={staff.canEdit} compact />
            </Section>

            <Section title="Zona de peligro" description="Borrar quita el episodio, su audio y las notas de los usuarios. El análisis se conserva para otros episodios del mismo commit.">
              <TypeToConfirm
                canEdit={staff.canEdit}
                action={deleteEpisodeAdmin.bind(null, e.id)}
                expected={e.slug}
                title="Borrar episodio"
                description={<p>Vas a borrar <strong>{e.repo}</strong> para siempre. No se puede deshacer.</p>}
                buttonLabel="Borrar episodio"
                onDone="/admin/episodios"
              />
            </Section>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function EpisodeAdminPage({ params }: PageProps<'/admin/episodios/[id]'>) {
  return (
    <Suspense fallback={<AdminSkeleton rows={2} />}>
      <Detail params={params} />
    </Suspense>
  );
}

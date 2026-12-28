import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { DailyBars, HBars, Meter } from '@/components/admin/charts';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { Badge, EmptyState, PageHeader, ReadOnlyNotice, Section, StatCard, StatusBadge } from '@/components/admin/ui';
import { getDashboard, listAudit } from '@/lib/admin/data';
import { AUDIT_ACTIONS } from '@/lib/audit';
import { COST_STEPS, formatUsd, type CostStep } from '@/lib/costs';
import { formatNumber, formatRelative } from '@/lib/format';
import { displayEmail, redactEmails } from '@/lib/privacy';
import { providerErrors } from '@/lib/provider-status';
import { CLAUDE_MODELS } from '@/lib/settings-schema';
import { DURATIONS, LANGUAGES, STYLES, type Duration, type Language, type Style } from '@/lib/types';

export const metadata: Metadata = { title: 'Resumen' };

const STEP_COLORS: Record<CostStep, string> = {
  analysis: '#8b5cf6',
  script: '#ec4899',
  chapters: '#f472b6',
  extras: '#a78bfa',
  tts: '#fb923c',
  chat: '#38bdf8',
};

async function Dashboard() {
  return (
    <StaffGate path="/admin">
      {async (staff) => {
        const [d, audit] = await Promise.all([getDashboard(), listAudit({ page: 1 })]);
        const s = d.settings;
        const alerts: { tone: 'warn' | 'bad'; text: string; href: string }[] = [];
        if (!s.access.generationEnabled) alerts.push({ tone: 'warn', text: 'La creación de podcasts está en pausa.', href: '/admin/configuracion#acceso' });
        if (!s.access.registrationOpen) alerts.push({ tone: 'warn', text: 'El registro de cuentas nuevas está cerrado.', href: '/admin/configuracion#acceso' });
        if (!s.access.chatEnabled) alerts.push({ tone: 'warn', text: 'El chat está desactivado.', href: '/admin/configuracion#acceso' });
        if (d.budget.level === 'exceeded') alerts.push({ tone: 'bad', text: `Presupuesto del mes superado (${formatUsd(d.budget.spent)} de ${formatUsd(d.budget.budget)}).`, href: '/admin/costes' });
        else if (d.budget.level === 'alert') alerts.push({ tone: 'warn', text: `Se ha gastado el ${Math.round(d.budget.ratio * 100)} % del presupuesto del mes.`, href: '/admin/costes' });
        for (const e of providerErrors().filter((x) => x.blocking)) {
          alerts.push({ tone: 'bad', text: `${e.provider === 'claude' ? 'Claude' : e.provider === 'gemini' ? 'Gemini' : 'GitHub'} está fallando: ${e.message}`, href: '/admin/sistema' });
        }
        if (d.episodes.failed) alerts.push({ tone: 'warn', text: `${d.episodes.failed} episodios fallidos.`, href: '/admin/episodios?estado=failed' });

        return (
          <div className="space-y-6">
            <PageHeader title="Resumen" description={`Estado de RepoCast · modelo activo: ${CLAUDE_MODELS[s.ai.claudeModel].label}`} />
            {!staff.canEdit && <ReadOnlyNotice />}

            {alerts.length > 0 && (
              <ul className="space-y-2">
                {alerts.map((a) => (
                  <li key={a.text}>
                    <Link
                      href={a.href}
                      className={`focus-ring flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm hover:brightness-125 ${
                        a.tone === 'bad' ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                      }`}
                    >
                      <span>{a.tone === 'bad' ? '⛔' : '⚠️'} {a.text}</span>
                      <span aria-hidden>→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Usuarios" value={formatNumber(d.users.total)} hint={`${d.users.new7d} nuevos en 7 días · ${d.users.blocked} bloqueados`} href="/admin/usuarios" />
              <StatCard
                label="Episodios listos"
                value={formatNumber(d.episodes.ready)}
                tone="good"
                hint={`${d.episodes.inProgress} en curso · ${d.episodes.failed} fallidos`}
                href="/admin/episodios"
              />
              <StatCard label="Reproducciones" value={formatNumber(d.episodes.plays)} tone="brand" hint={`${d.episodes.featured} destacados · ${d.episodes.hidden} ocultos`} />
              <StatCard
                label="Hoy"
                value={`${d.episodes.today}/${d.limits.episodesGlobalPerDay}`}
                hint={`podcasts nuevos del cupo global · ${d.chatsToday} preguntas al chat`}
                tone={d.episodes.today >= d.limits.episodesGlobalPerDay ? 'bad' : 'neutral'}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <Section title="Actividad de los últimos 30 días" description="Podcasts creados por día según cómo terminaron, y preguntas al chat." className="xl:col-span-2">
                <DailyBars
                  integer
                  label="Podcasts creados por día"
                  data={d.daily}
                  series={[
                    { key: 'ready', label: 'Listos', color: '#10b981', value: (r) => r.ready },
                    { key: 'failed', label: 'Fallidos', color: '#f43f5e', value: (r) => r.failed },
                    { key: 'other', label: 'En curso', color: '#f59e0b', value: (r) => r.episodes - r.ready - r.failed },
                  ]}
                />
                <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
                  <div>
                    <p className="text-xs text-ink-400">Altas</p>
                    <p className="font-semibold tabular-nums">{d.daily.reduce((s, x) => s + x.signups, 0)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-400">Podcasts</p>
                    <p className="font-semibold tabular-nums">{d.daily.reduce((s, x) => s + x.episodes, 0)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-400">Preguntas al chat</p>
                    <p className="font-semibold tabular-nums">{d.daily.reduce((s, x) => s + x.chats, 0)}</p>
                  </div>
                </div>
              </Section>

              <Section title="Gasto del mes" description="Estimado con los tokens y segundos de audio de cada paso." action={<Link className="shrink-0 text-sm whitespace-nowrap text-brand-400 hover:underline" href="/admin/costes">Detalle →</Link>}>
                <p className="text-3xl font-semibold tabular-nums">{formatUsd(d.month.breakdown.total, 2)}</p>
                {d.budget.level !== 'none' ? (
                  <div className="mt-3 space-y-1.5">
                    <Meter ratio={d.budget.ratio} level={d.budget.level} label="Presupuesto del mes consumido" />
                    <p className="text-xs text-ink-400">
                      {Math.round(d.budget.ratio * 100)} % de {formatUsd(d.budget.budget, 2)}
                      {s.budget.hardStop ? ' · al llegar al 100 % se pausan los podcasts nuevos' : ''}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ink-400">Sin presupuesto mensual configurado.</p>
                )}
                <div className="mt-5">
                  <HBars
                    format={(v) => formatUsd(v)}
                    items={(Object.keys(COST_STEPS) as CostStep[]).map((k) => ({ label: COST_STEPS[k], value: d.month.breakdown[k] })).filter((i) => i.value > 0)}
                    color={STEP_COLORS.analysis}
                  />
                </div>
                <p className="mt-4 text-xs text-ink-400">
                  {d.month.newEpisodes} podcasts nuevos este mes · {formatUsd(d.month.avgPerEpisode)} de media cada uno
                </p>
              </Section>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-4">
              <Section title="Idioma">
                <HBars items={Object.entries(d.distribution.language).map(([k, v]) => ({ label: LANGUAGES[k as Language] ?? k, value: v }))} />
              </Section>
              <Section title="Estilo">
                <HBars color="#ec4899" items={Object.entries(d.distribution.style).map(([k, v]) => ({ label: STYLES[k as Style]?.label ?? k, value: v }))} />
              </Section>
              <Section title="Duración">
                <HBars color="#fb923c" items={Object.entries(d.distribution.duration).map(([k, v]) => ({ label: DURATIONS[k as Duration]?.label ?? k, value: v }))} />
              </Section>
              <Section title="Tipo">
                <HBars color="#38bdf8" items={Object.entries(d.distribution.kind).map(([k, v]) => ({ label: k === 'changes' ? 'Novedades' : 'Repositorio', value: v }))} />
              </Section>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <Section title="Más escuchados">
                {d.topPlayed.length ? (
                  <ol className="space-y-2.5 text-sm">
                    {d.topPlayed.map((e, i) => (
                      <li key={e.id} className="flex items-center gap-3">
                        <span className="w-4 text-ink-400 tabular-nums">{i + 1}</span>
                        <Link href={`/admin/episodios/${e.id}`} className="min-w-0 flex-1 hover:underline">
                          <span className="block truncate">{e.repo}</span>
                          <span className="block truncate text-xs text-ink-400">{e.settings}</span>
                        </Link>
                        <span className="tabular-nums text-ink-300">▶ {formatNumber(e.plays)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <EmptyState>Aún no hay reproducciones.</EmptyState>
                )}
              </Section>

              <Section title="Generándose ahora y fallos recientes">
                {d.running.length + d.failures.length === 0 ? (
                  <EmptyState>Nada en curso y ningún fallo. 🎉</EmptyState>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {[...d.running, ...d.failures.map((f) => ({ ...f, status: 'failed' as const, detail: f.error }))].map((e) => (
                      <li key={e.id} className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <Link href={`/admin/episodios/${e.id}`} className="truncate hover:underline">
                            {e.repo}
                          </Link>
                          <StatusBadge status={e.status} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-400" title={e.detail ?? undefined}>
                          {formatRelative(e.updatedAt)}
                          {e.detail ? ` · ${e.detail}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section title="Últimos cambios en el panel" action={<Link className="shrink-0 text-sm whitespace-nowrap text-brand-400 hover:underline" href="/admin/auditoria">Todo →</Link>}>
                {audit.rows.length ? (
                  <ul className="space-y-3 text-sm">
                    {audit.rows.slice(0, 6).map((a) => (
                      <li key={a.id} className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge>{AUDIT_ACTIONS[a.action] ?? a.action}</Badge>
                          <span className="text-xs text-ink-400">{formatRelative(a.createdAt)}</span>
                        </div>
                        <p className="mt-1 truncate text-ink-300" title={redactEmails(a.summary, staff.canEdit)}>
                          {redactEmails(a.summary, staff.canEdit)}
                        </p>
                        <p className="text-xs text-ink-400">por {displayEmail(a.actorEmail, staff.canEdit)}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState>Todavía no se ha cambiado nada desde el panel.</EmptyState>
                )}
              </Section>
            </div>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

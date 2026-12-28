import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { DailyBars, HBars, Meter } from '@/components/admin/charts';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { EmptyState, PageHeader, Section, StatCard, Table, Td } from '@/components/admin/ui';
import { getUsageReport } from '@/lib/admin/data';
import { budgetStatus, COST_STEPS, formatUsd, type CostBreakdown, type CostStep } from '@/lib/costs';
import { formatDate, formatNumber } from '@/lib/format';
import { CLAUDE_MODELS } from '@/lib/settings-schema';
import { getSettings } from '@/lib/settings';
import { monthSpend } from '@/lib/spend';

export const metadata: Metadata = { title: 'Uso y costes' };

const STEP_COLORS: Record<CostStep, string> = {
  analysis: '#8b5cf6',
  script: '#ec4899',
  chapters: '#f9a8d4',
  extras: '#c4b5fd',
  tts: '#fb923c',
  chat: '#38bdf8',
};

const RANGES = [7, 30, 90] as const;

async function Report({ searchParams }: { searchParams: PageProps<'/admin/costes'>['searchParams'] }) {
  const sp = await searchParams;
  const asked = Number(typeof sp.dias === 'string' ? sp.dias : 30);
  const days = (RANGES as readonly number[]).includes(asked) ? asked : 30;
  return (
    <StaffGate path="/admin/costes">
      {async () => {
        const [r, settings, month] = await Promise.all([getUsageReport(days), getSettings(), monthSpend()]);
        const budget = budgetStatus(month, settings.budget);
        const steps = Object.keys(COST_STEPS) as CostStep[];
        const tokensTotal = r.byModel.reduce((s, m) => s + m.input + m.output + m.cacheRead + m.cacheWrite, 0);
        const cacheShare = tokensTotal ? r.byModel.reduce((s, m) => s + m.cacheRead, 0) / tokensTotal : 0;
        return (
          <div className="space-y-6">
            <PageHeader
              title="Uso y costes"
              description="Gasto estimado en Claude y Gemini a partir de los tokens y segundos de audio que se guardan en cada paso, con las tarifas de Configuración."
              actions={
                <>
                  <nav aria-label="Periodo" className="flex rounded-lg border border-ink-700 p-0.5 text-sm">
                    {RANGES.map((d) => (
                      <Link key={d} href={`/admin/costes?dias=${d}`} aria-current={d === days ? 'page' : undefined} className={`focus-ring rounded-md px-3 py-1.5 ${d === days ? 'bg-ink-700 text-white' : 'text-ink-300 hover:text-white'}`}>
                        {d} días
                      </Link>
                    ))}
                  </nav>
                  <a href={`/api/admin/export?tipo=costes&dias=${days}`} className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                    ⬇ CSV
                  </a>
                </>
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label={`Gasto (${days} días)`} value={formatUsd(r.totals.total, 2)} />
              <StatCard
                label="Gasto del mes"
                value={formatUsd(month, 2)}
                tone={budget.level === 'exceeded' ? 'bad' : budget.level === 'alert' ? 'warn' : 'good'}
                hint={budget.level === 'none' ? 'Sin presupuesto' : `${Math.round(budget.ratio * 100)} % de ${formatUsd(budget.budget, 2)}`}
                href="/admin/configuracion#presupuesto"
              />
              <StatCard label="Tokens de Claude" value={formatNumber(tokensTotal)} hint={`${Math.round(cacheShare * 100)} % leídos de caché (más baratos)`} />
              <StatCard label="Audio generado" value={`${formatNumber(r.audioMinutes)} min`} hint={`${formatUsd(settings.pricing.ttsPerMinute)} por minuto`} />
            </div>

            {budget.level !== 'none' && (
              <Section title="Presupuesto mensual">
                <Meter ratio={budget.ratio} level={budget.level} label="Presupuesto consumido" />
                <p className="mt-2 text-sm text-ink-300">
                  {formatUsd(month, 2)} de {formatUsd(budget.budget, 2)}. Aviso al {settings.budget.alertPercent} %.
                  {settings.budget.hardStop ? ' Al llegar al 100 % se pausan los podcasts nuevos automáticamente.' : ' Al llegar al 100 % solo se avisa.'}
                </p>
              </Section>
            )}

            <Section title="Gasto por día" description="Repartido por pasos del pipeline.">
              <DailyBars
                label={`Gasto por día en los últimos ${days} días`}
                data={r.daily.map((d) => ({ day: d.day, ...d.breakdown }))}
                format={(v) => (v === 0 ? '0' : `${v.toFixed(v >= 1 ? 0 : 2).replace('.', ',')} $`)}
                series={steps.map((k) => ({ key: k, label: COST_STEPS[k], color: STEP_COLORS[k], value: (row: CostBreakdown) => row[k] }))}
              />
            </Section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section title="Por paso">
                <HBars format={(v) => formatUsd(v)} items={steps.map((k) => ({ label: COST_STEPS[k], value: r.totals[k] })).filter((i) => i.value > 0)} />
              </Section>
              <Section title="Por modelo">
                {r.byModel.length ? (
                  <Table head={['Modelo', 'Llamadas', 'Tokens', 'Coste']} minWidth={400}>
                    {r.byModel.map((m) => (
                      <tr key={m.model}>
                        <Td className="text-xs">{CLAUDE_MODELS[m.model as keyof typeof CLAUDE_MODELS]?.label ?? m.model}</Td>
                        <Td className="tabular-nums">{formatNumber(m.calls)}</Td>
                        <Td className="text-xs text-ink-300 tabular-nums">
                          <span className="block">{formatNumber(m.input)} de entrada</span>
                          <span className="block">{formatNumber(m.output)} de salida</span>
                          {m.cacheRead + m.cacheWrite > 0 && <span className="block">{formatNumber(m.cacheRead + m.cacheWrite)} de caché</span>}
                        </Td>
                        <Td className="tabular-nums">{formatUsd(m.cost)}</Td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <EmptyState>Sin llamadas a Claude en este periodo.</EmptyState>
                )}
              </Section>
            </div>

            <Section title="Episodios más caros del periodo">
              {r.topEpisodes.length ? (
                <Table head={['Repositorio', 'Creado', 'Coste']} minWidth={480}>
                  {r.topEpisodes.map((e) => (
                    <tr key={e.id}>
                      <Td>
                        <Link href={`/admin/episodios/${e.id}`} className="hover:underline">
                          {e.repo}
                        </Link>
                      </Td>
                      <Td className="text-xs text-ink-300">{formatDate(e.createdAt)}</Td>
                      <Td className="tabular-nums">{formatUsd(e.cost)}</Td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <EmptyState>No se ha generado nada en este periodo.</EmptyState>
              )}
            </Section>

            <p className="text-xs text-ink-400">
              Los importes son estimaciones con las tarifas actuales. La factura real está en la consola de Anthropic y en Google Cloud. Un episodio que reutiliza el análisis de otro no vuelve a pagarlo, por eso puede aparecer con coste solo de guion y voces.
            </p>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function CostsPage({ searchParams }: PageProps<'/admin/costes'>) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Report searchParams={searchParams} />
    </Suspense>
  );
}

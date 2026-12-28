import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { Badge, Facts, PageHeader, Section, Table, Td } from '@/components/admin/ui';
import { runChecks, runtimeInfo, type CheckStatus } from '@/lib/admin/health';
import { CLAUDE_MODELS } from '@/lib/settings-schema';

export const metadata: Metadata = { title: 'Sistema' };

const STATUS: Record<CheckStatus, { label: string; color: 'green' | 'amber' | 'red' }> = {
  ok: { label: 'Correcto', color: 'green' },
  warn: { label: 'Atención', color: 'amber' },
  error: { label: 'Error', color: 'red' },
};

async function System() {
  return (
    <StaffGate path="/admin/sistema">
      {async () => {
        const [checks, info] = await Promise.all([runChecks(), runtimeInfo()]);
        const errors = checks.filter((c) => c.status === 'error').length;
        return (
          <div className="space-y-6">
            <PageHeader
              title="Sistema"
              description="Comprobaciones en vivo de cada servicio del que depende RepoCast. No gastan tokens."
              actions={
                <Link href="/admin/sistema" className="focus-ring rounded-lg border border-ink-700 px-3 py-2 text-sm hover:border-ink-600">
                  ↻ Volver a comprobar
                </Link>
              }
            />
            <p className={`rounded-xl border px-4 py-3 text-sm ${errors ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'}`}>
              {errors ? `⛔ ${errors} ${errors === 1 ? 'servicio falla' : 'servicios fallan'}.` : '✅ Todos los servicios responden.'}
            </p>
            <Section title="Servicios">
              <Table head={['Servicio', 'Estado', 'Detalle', 'Tiempo']} minWidth={640}>
                {checks.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-medium">{c.name}</Td>
                    <Td>
                      <Badge color={STATUS[c.status].color}>{STATUS[c.status].label}</Badge>
                    </Td>
                    <Td className="text-sm break-words text-ink-300">{c.detail}</Td>
                    <Td className="text-xs text-ink-400 tabular-nums">{c.ms} ms</Td>
                  </tr>
                ))}
              </Table>
            </Section>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section title="Servidor">
                <Facts
                  items={[
                    ['Node.js', info.node],
                    ['Next.js', info.next],
                    ['Entorno', info.env],
                    ['En marcha desde hace', info.uptime],
                    ['Memoria del proceso', `${info.memoryMb} MB`],
                    ['Zona horaria', info.timezone],
                    ['Modelo activo', CLAUDE_MODELS[info.model as keyof typeof CLAUDE_MODELS]?.label ?? info.model],
                  ]}
                />
              </Section>
              <Section title="Variables de entorno" description="Solo se indica si están definidas; los valores nunca salen del servidor.">
                <ul className="space-y-2 text-sm">
                  {info.variables.map((v) => (
                    <li key={v.name} className="flex items-center justify-between gap-3">
                      <code className="font-mono text-xs">{v.name}</code>
                      <span className="flex items-center gap-2">
                        {v.secret && <Badge>secreta</Badge>}
                        {v.set ? <Badge color="green">definida</Badge> : <Badge color={v.name === 'GITHUB_TOKEN' || v.name === 'CLAUDE_MODEL' ? 'amber' : 'red'}>sin definir</Badge>}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function SystemPage() {
  return (
    <Suspense fallback={<AdminSkeleton rows={2} />}>
      <System />
    </Suspense>
  );
}

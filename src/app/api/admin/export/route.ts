import { NextResponse } from 'next/server';
import { getUsageReport, listAudit, listEpisodesAdmin, listUsersAdmin, type EpisodeFilters } from '@/lib/admin/data';
import { AUDIT_ACTIONS } from '@/lib/audit';
import { COST_STEPS, type CostStep } from '@/lib/costs';
import { toCsv } from '@/lib/csv';
import { AuthzError, requireStaff } from '@/lib/profiles';
import { displayEmail, redactEmails } from '@/lib/privacy';

// Exportaciones del panel en CSV. Las pueden descargar administradores y auditores;
// para estos últimos los emails salen enmascarados igual que en pantalla.

const ALL = 1_000_000;

export async function GET(request: Request) {
  let staff;
  try {
    staff = await requireStaff();
  } catch (err) {
    if (err instanceof AuthzError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
  const url = new URL(request.url);
  const tipo = url.searchParams.get('tipo');
  const see = staff.canEdit;
  const stamp = new Date().toISOString().slice(0, 10);
  let csv: string;

  if (tipo === 'episodios') {
    const p = url.searchParams;
    const filters: EpisodeFilters = {
      q: p.get('q') ?? undefined,
      status: (p.get('estado') ?? '') as EpisodeFilters['status'],
      kind: (p.get('tipo_ep') ?? '') as EpisodeFilters['kind'],
      visibility: (p.get('visibilidad') ?? '') as EpisodeFilters['visibility'],
      page: 1,
    };
    const all = [];
    for (let page = 1; ; page++) {
      const r = await listEpisodesAdmin({ ...filters, page });
      all.push(...r.rows);
      if (page >= r.pages) break;
    }
    csv = toCsv(
      ['id', 'slug', 'repositorio', 'título', 'tipo', 'idioma', 'duración', 'estilo', 'estado', 'destacado', 'oculto', 'reproducciones', 'segundos de audio', 'coste (USD)', 'autor', 'creado', 'error'],
      all.map((e) => [e.id, e.slug, e.repo, e.title, e.kind, e.language, e.duration, e.style, e.status, e.featured, e.hidden, e.plays, e.audioSeconds, Number(e.cost.toFixed(6)), e.ownerEmail ? displayEmail(e.ownerEmail, see) : '', e.createdAt, e.error]),
    );
  } else if (tipo === 'usuarios') {
    const all = [];
    for (let page = 1; ; page++) {
      const r = await listUsersAdmin({ page });
      all.push(...r.rows);
      if (page >= r.pages) break;
    }
    csv = toCsv(
      ['id', 'email', 'rol', 'bloqueado', 'motivo', 'cupo podcasts', 'cupo chat', 'podcasts', 'podcasts hoy', 'chat hoy', 'alta', 'último acceso'],
      all.map((u) => [u.id, displayEmail(u.email, see), u.profile.role, u.profile.blocked, u.profile.blockedReason, u.profile.episodesPerDay, u.profile.chatPerDay, u.episodes, u.episodesToday, u.chatsToday, u.createdAt, u.lastSignInAt]),
    );
  } else if (tipo === 'costes') {
    const days = [7, 30, 90].includes(Number(url.searchParams.get('dias'))) ? Number(url.searchParams.get('dias')) : 30;
    const r = await getUsageReport(days);
    const steps = Object.keys(COST_STEPS) as CostStep[];
    csv = toCsv(
      ['día', ...steps.map((k) => `${COST_STEPS[k]} (USD)`), 'total (USD)'],
      r.daily.map((d) => [d.day, ...steps.map((k) => Number(d.breakdown[k].toFixed(6))), Number(d.breakdown.total.toFixed(6))]),
    );
  } else if (tipo === 'auditoria') {
    const r = await listAudit({ page: 1 });
    const rows = [...r.rows];
    for (let page = 2; page <= Math.min(r.pages, ALL); page++) rows.push(...(await listAudit({ page })).rows);
    csv = toCsv(
      ['fecha', 'acción', 'sobre', 'id', 'resumen', 'quién'],
      rows.map((a) => [a.createdAt, AUDIT_ACTIONS[a.action] ?? a.action, a.targetType, a.targetId, redactEmails(a.summary, see), displayEmail(a.actorEmail, see)]),
    );
  } else {
    return NextResponse.json({ error: 'Tipo de exportación desconocido.' }, { status: 400 });
  }

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="repocast-${tipo}-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

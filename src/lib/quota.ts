import 'server-only';
import { getProfile } from '@/lib/profiles';
import { getSettings } from '@/lib/settings';
import { monthSpend } from '@/lib/spend';
import { db } from '@/lib/supabase/server';

/** Medianoche de hoy en Madrid, en ISO (los cupos se reinician a esa hora). */
export function startOfTodayMadrid(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  // "GMT+01:00" en invierno, "GMT+02:00" en verano
  const offset = get('timeZoneName').replace('GMT', '') || '+00:00';
  return new Date(`${get('year')}-${get('month')}-${get('day')}T00:00:00${offset}`).toISOString();
}

export type UsageKind = 'episode' | 'chat';

export async function countSince(kind: UsageKind, since: string, userId?: string): Promise<number> {
  let q = db().from('usage_events').select('id', { count: 'exact', head: true }).eq('kind', kind).gte('created_at', since);
  if (userId) q = q.eq('user_id', userId);
  const { count, error } = await q;
  if (error) throw new Error(`No pude consultar el cupo: ${error.message}`);
  return count ?? 0;
}

export interface QuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  /** true si el límite es uno propio de este usuario y no el general. */
  custom: boolean;
}

export async function getQuota(userId: string, kind: UsageKind): Promise<QuotaStatus> {
  const [settings, profile] = await Promise.all([getSettings(), getProfile(userId)]);
  const own = kind === 'episode' ? profile.episodesPerDay : profile.chatPerDay;
  const limit = own ?? (kind === 'episode' ? settings.limits.episodesPerUserPerDay : settings.limits.chatPerUserPerDay);
  const used = await countSince(kind, startOfTodayMadrid(), userId);
  return { used, limit, remaining: Math.max(0, limit - used), custom: own !== null };
}

/** Se ha llegado a un cupo (HTTP 429). */
export class QuotaError extends Error {}
/** La cuenta está bloqueada (HTTP 403). */
export class BlockedError extends Error {}
/** La función está pausada desde el panel o por presupuesto (HTTP 503). */
export class PausedError extends Error {}

/** ¿Están parados los podcasts nuevos? Devuelve el motivo para enseñarlo, o null. */
export async function generationPausedReason(): Promise<string | null> {
  const settings = await getSettings();
  if (!settings.access.generationEnabled) {
    return settings.access.maintenanceMessage || 'La creación de podcasts nuevos está en pausa. Los ya generados se pueden escuchar con normalidad.';
  }
  if (settings.budget.hardStop && settings.budget.monthlyUsd > 0 && (await monthSpend()) >= settings.budget.monthlyUsd) {
    return 'RepoCast ha llegado a su presupuesto de este mes y no puede crear podcasts nuevos hasta el mes que viene. Los ya generados se pueden escuchar.';
  }
  return null;
}

export async function assertQuota(userId: string, kind: UsageKind) {
  const [settings, profile] = await Promise.all([getSettings(), getProfile(userId)]);
  if (profile.blocked) {
    throw new BlockedError(`Tu cuenta está bloqueada${profile.blockedReason ? `: ${profile.blockedReason}` : '.'} Puedes seguir escuchando los podcasts públicos.`);
  }
  if (kind === 'chat' && !settings.access.chatEnabled) {
    throw new PausedError('El chat está desactivado en este momento.');
  }
  if (kind === 'episode') {
    const paused = await generationPausedReason();
    if (paused) throw new PausedError(paused);
  }

  const q = await getQuota(userId, kind);
  if (q.remaining <= 0) {
    throw new QuotaError(
      kind === 'episode'
        ? `Has usado tus ${q.limit} podcasts nuevos de hoy. Mañana tendrás más (los ya generados se pueden escuchar sin límite).`
        : `Has llegado al límite de ${q.limit} preguntas de hoy. Vuelve mañana.`,
    );
  }
  if (kind === 'episode') {
    const global = await countSince('episode', startOfTodayMadrid());
    if (global >= settings.limits.episodesGlobalPerDay) {
      throw new QuotaError('RepoCast ha llegado a su límite de podcasts nuevos por hoy. Vuelve mañana o escucha los de la galería.');
    }
  }
}

/** Apunta un uso (cuenta para el cupo). Devuelve el id del apunte. */
export async function recordUsage(userId: string, kind: UsageKind, episodeId?: string): Promise<number> {
  const { data, error } = await db()
    .from('usage_events')
    .insert({ user_id: userId, kind, episode_id: episodeId ?? null })
    .select('id')
    .single();
  if (error) throw new Error(`No pude registrar el uso: ${error.message}`);
  return data.id;
}

/** Guarda los tokens que gastó una pregunta al chat, para el informe de costes. */
export async function recordUsageMeta(eventId: number, meta: Record<string, unknown>) {
  const { error } = await db().from('usage_events').update({ meta }).eq('id', eventId);
  if (error) console.error('[usage]', error.message);
}

/** Devuelve un uso que no llegó a servir (por ejemplo, si Claude falló antes de responder). */
export async function refundUsage(eventId: number) {
  const { error } = await db().from('usage_events').delete().eq('id', eventId).is('meta', null);
  if (error) console.error('[usage]', error.message);
}

'use server';

import { refresh } from 'next/cache';
import { z } from 'zod/v4';
import { logAction } from '@/lib/audit';
import { retryEpisode } from '@/lib/pipeline';
import { AuthzError, getProfile, requireAdmin, ROLES, updateProfile, type Role } from '@/lib/profiles';
import { startOfTodayMadrid } from '@/lib/quota';
import { diffSettings } from '@/lib/settings-schema';
import { factorySettings, getSettings, saveSettings } from '@/lib/settings';
import { db } from '@/lib/supabase/server';

// Acciones del panel de administración. Cada una comprueba el rol (requireAdmin), valida
// sus datos con zod, hace el cambio y lo deja en el registro de auditoría.

export interface ActionResult {
  ok: boolean;
  message: string;
}

const Id = z.uuid();

async function run(fn: () => Promise<string>): Promise<ActionResult> {
  try {
    const message = await fn();
    refresh();
    return { ok: true, message };
  } catch (err) {
    if (err instanceof AuthzError || err instanceof RuleError) return { ok: false, message: err.message };
    if (err instanceof z.ZodError) return { ok: false, message: err.issues[0]?.message ?? 'Datos no válidos.' };
    console.error('[admin]', err);
    return { ok: false, message: 'No se pudo completar la acción. Revisa los logs del servidor.' };
  }
}

/** Errores de reglas del panel que se enseñan tal cual. */
class RuleError extends Error {}

async function episodeLabel(id: string) {
  const { data } = await db().from('episodes').select('slug, owner, repo, audio_path, status').eq('id', id).maybeSingle();
  if (!data) throw new RuleError('Ese episodio ya no existe.');
  return data;
}

// ---------- Episodios ----------

export async function setEpisodeFlag(id: string, flag: 'featured' | 'hidden', value: boolean): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    Id.parse(id);
    z.enum(['featured', 'hidden']).parse(flag);
    const ep = await episodeLabel(id);
    const { error } = await db().from('episodes').update(flag === 'featured' ? { featured: value } : { hidden: value }).eq('id', id);
    if (error) throw new Error(error.message);
    const action = flag === 'featured' ? (value ? 'episode.feature' : 'episode.unfeature') : value ? 'episode.hide' : 'episode.unhide';
    const text =
      flag === 'featured'
        ? value
          ? `Destacado ${ep.owner}/${ep.repo}`
          : `Quitado de destacados ${ep.owner}/${ep.repo}`
        : value
          ? `Ocultado ${ep.owner}/${ep.repo}`
          : `Vuelto a mostrar ${ep.owner}/${ep.repo}`;
    await logAction(actor, action, { type: 'episode', id }, text, { slug: ep.slug });
    return text;
  });
}

export async function retryEpisodeAdmin(id: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    Id.parse(id);
    const ep = await episodeLabel(id);
    if (ep.status !== 'failed') throw new RuleError('Solo se pueden reintentar los episodios que han fallado.');
    await retryEpisode(id);
    await logAction(actor, 'episode.retry', { type: 'episode', id }, `Reintentado ${ep.owner}/${ep.repo}`, { slug: ep.slug });
    return 'Reintento en marcha: el episodio seguirá generándose cuando alguien abra su página.';
  });
}

export async function deleteEpisodeAdmin(id: string, confirmSlug: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    Id.parse(id);
    const ep = await episodeLabel(id);
    if (confirmSlug.trim() !== ep.slug) throw new RuleError(`Para borrar, escribe exactamente «${ep.slug}».`);
    if (ep.audio_path) {
      const { error } = await db().storage.from('podcasts').remove([ep.audio_path]);
      if (error) console.error('[admin] no pude borrar el audio:', error.message);
    }
    const { error } = await db().from('episodes').delete().eq('id', id);
    if (error) throw new Error(error.message);
    // Las notas se borran en cascada; el análisis se conserva porque lo pueden usar otros episodios.
    await logAction(actor, 'episode.delete', { type: 'episode', id }, `Borrado ${ep.owner}/${ep.repo}`, { slug: ep.slug, audio: ep.audio_path });
    return `Borrado ${ep.owner}/${ep.repo}.`;
  });
}

// ---------- Usuarios ----------

async function targetUser(id: string) {
  Id.parse(id);
  const { data, error } = await db().auth.admin.getUserById(id);
  if (error || !data.user) throw new RuleError('Ese usuario ya no existe.');
  return { id, email: data.user.email ?? id };
}

async function adminCount() {
  const { count } = await db().from('profiles').select('user_id', { count: 'exact', head: true }).eq('role', 'admin').eq('blocked', false);
  return count ?? 0;
}

export async function setUserRole(id: string, role: Role): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    z.enum(['user', 'auditor', 'admin']).parse(role);
    const before = await getProfile(id);
    if (before.role === role) return 'Ese ya era su rol.';
    if (id === actor.id) throw new RuleError('No puedes cambiar tu propio rol (pídeselo a otro administrador).');
    if (before.role === 'admin' && (await adminCount()) <= 1) throw new RuleError('Tiene que quedar al menos un administrador.');
    await updateProfile(id, { role });
    const text = `${user.email}: ${ROLES[before.role].label} → ${ROLES[role].label}`;
    await logAction(actor, 'user.role', { type: 'user', id }, text, { before: before.role, after: role });
    return text;
  });
}

export async function setUserBlocked(id: string, blocked: boolean, reason: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    const why = z.string().trim().max(300).parse(reason ?? '');
    if (id === actor.id) throw new RuleError('No puedes bloquear tu propia cuenta.');
    const before = await getProfile(id);
    if (blocked && before.role === 'admin' && (await adminCount()) <= 1) throw new RuleError('No puedes bloquear al último administrador.');
    await updateProfile(id, { blocked, blocked_reason: blocked ? why || null : null, blocked_at: blocked ? new Date().toISOString() : null });
    // Además se bloquea el inicio de sesión en Supabase Auth (la sesión abierta caduca en menos de una hora,
    // y mientras tanto la aplicación ya le niega crear podcasts o usar el chat).
    const { error } = await db().auth.admin.updateUserById(id, { ban_duration: blocked ? '876000h' : 'none' });
    if (error) console.error('[admin] ban:', error.message);
    const text = blocked ? `Bloqueado ${user.email}` : `Desbloqueado ${user.email}`;
    await logAction(actor, blocked ? 'user.block' : 'user.unblock', { type: 'user', id }, text, blocked ? { reason: why } : {});
    return text;
  });
}

const QuotaValue = z.union([z.null(), z.number().int().min(0).max(1000)]);

export async function setUserQuota(id: string, episodesPerDay: number | null, chatPerDay: number | null): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    const ep = QuotaValue.parse(episodesPerDay);
    const chat = z.union([z.null(), z.number().int().min(0).max(10_000)]).parse(chatPerDay);
    const before = await getProfile(id);
    await updateProfile(id, { episodes_per_day: ep, chat_per_day: chat });
    const fmt = (v: number | null) => (v === null ? 'general' : String(v));
    const text = `Cupo de ${user.email}: ${fmt(ep)} podcasts y ${fmt(chat)} preguntas al día`;
    await logAction(actor, 'user.quota', { type: 'user', id }, text, {
      before: { episodesPerDay: before.episodesPerDay, chatPerDay: before.chatPerDay },
      after: { episodesPerDay: ep, chatPerDay: chat },
    });
    return text;
  });
}

export async function setUserNote(id: string, note: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    const text = z.string().trim().max(1000, 'La nota no puede pasar de 1000 caracteres.').parse(note ?? '');
    await updateProfile(id, { note: text || null });
    await logAction(actor, 'user.note', { type: 'user', id }, `Nota interna de ${user.email} actualizada`);
    return 'Nota guardada.';
  });
}

export async function resetUserUsageToday(id: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    // El coste del chat se conserva: solo se libera el cupo borrando los apuntes de hoy sin tokens
    // y quitando el usuario a los que sí los tienen, para que el informe de costes siga cuadrando.
    const today = startOfTodayMadrid();
    const { data } = await db().from('usage_events').select('id, meta').eq('user_id', id).gte('created_at', today);
    const rows = data ?? [];
    const plain = rows.filter((r) => !r.meta).map((r) => r.id);
    if (plain.length) await db().from('usage_events').delete().in('id', plain);
    const withCost = rows.filter((r) => r.meta).map((r) => r.id);
    if (withCost.length) {
      // Se mueven al día anterior: no cuentan para el cupo de hoy, pero su coste sigue en el informe.
      await db().from('usage_events').update({ created_at: new Date(new Date(today).getTime() - 1000).toISOString() }).in('id', withCost);
    }
    const text = `Cupo de hoy reiniciado para ${user.email} (${rows.length} usos)`;
    await logAction(actor, 'user.reset-usage', { type: 'user', id }, text, { events: rows.length });
    return text;
  });
}

export async function deleteUserAdmin(id: string, confirmEmail: string): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const user = await targetUser(id);
    if (id === actor.id) throw new RuleError('No puedes borrar tu propia cuenta desde aquí.');
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) throw new RuleError(`Para borrar, escribe exactamente «${user.email}».`);
    const profile = await getProfile(id);
    if (profile.role === 'admin' && (await adminCount()) <= 1) throw new RuleError('No puedes borrar al último administrador.');
    const { count } = await db().from('episodes').select('id', { count: 'exact', head: true }).eq('user_id', id);
    const { error } = await db().auth.admin.deleteUser(id);
    if (error) throw new Error(error.message);
    // Sus episodios se quedan (sin autor) porque son públicos y otros los escuchan; sus notas y su perfil se borran.
    await logAction(actor, 'user.delete', { type: 'user', id }, `Borrada la cuenta ${user.email}`, { episodesKept: count ?? 0 });
    return `Cuenta ${user.email} borrada. Sus ${count ?? 0} episodios se conservan sin autor.`;
  });
}

// ---------- Configuración ----------

export async function saveSettingsAction(next: unknown): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const before = await getSettings();
    const after = await saveSettings(next, actor.id);
    const changes = diffSettings(before, after);
    if (!changes.length) return 'No había cambios que guardar.';
    await logAction(
      actor,
      'settings.update',
      { type: 'settings', id: 'app' },
      `${changes.length} ${changes.length === 1 ? 'cambio' : 'cambios'}: ${changes
        .slice(0, 4)
        .map((c) => c.path)
        .join(', ')}${changes.length > 4 ? '…' : ''}`,
      { changes },
    );
    return `Configuración guardada (${changes.length} ${changes.length === 1 ? 'cambio' : 'cambios'}).`;
  });
}

export async function resetSettingsAction(): Promise<ActionResult> {
  return run(async () => {
    const actor = await requireAdmin();
    const before = await getSettings();
    const after = await saveSettings(factorySettings(), actor.id);
    const changes = diffSettings(before, after);
    await logAction(actor, 'settings.update', { type: 'settings', id: 'app' }, `Configuración restablecida a los valores de fábrica (${changes.length} cambios)`, { changes, reset: true });
    return 'Configuración restablecida a los valores de fábrica.';
  });
}

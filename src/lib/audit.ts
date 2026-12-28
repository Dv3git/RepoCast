import 'server-only';
import { db } from '@/lib/supabase/server';

export type AuditTarget = 'episode' | 'user' | 'settings' | 'system';

export interface AuditActor {
  id: string;
  email: string;
}

/**
 * Deja constancia de una acción del panel. Nunca hace fallar la acción: si no se puede
 * escribir el registro, se avisa en los logs del servidor.
 */
export async function logAction(
  actor: AuditActor,
  action: string,
  target: { type: AuditTarget; id?: string | null },
  summary: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await db().from('audit_log').insert({
    actor_id: actor.id,
    actor_email: actor.email,
    action,
    target_type: target.type,
    target_id: target.id ?? null,
    summary,
    details,
  });
  if (error) console.error('[audit]', action, error.message);
}

/** Nombres legibles de las acciones, para la tabla de auditoría. */
export const AUDIT_ACTIONS: Record<string, string> = {
  'settings.update': 'Configuración',
  'episode.feature': 'Destacar episodio',
  'episode.unfeature': 'Quitar de destacados',
  'episode.hide': 'Ocultar episodio',
  'episode.unhide': 'Mostrar episodio',
  'episode.retry': 'Reintentar episodio',
  'episode.delete': 'Borrar episodio',
  'user.role': 'Cambiar rol',
  'user.block': 'Bloquear usuario',
  'user.unblock': 'Desbloquear usuario',
  'user.quota': 'Cupo personalizado',
  'user.note': 'Nota interna',
  'user.delete': 'Borrar usuario',
  'user.reset-usage': 'Reiniciar cupo de hoy',
  'system.check': 'Comprobación del sistema',
};

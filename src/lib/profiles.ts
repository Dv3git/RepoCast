import 'server-only';
import { db, getCurrentUser, type CurrentUser } from '@/lib/supabase/server';

export const ROLES = {
  user: { label: 'Usuario', description: 'Crea y escucha podcasts dentro de su cupo.' },
  auditor: { label: 'Auditor', description: 'Ve el panel de administración en modo lectura, con los emails enmascarados.' },
  admin: { label: 'Administrador', description: 'Acceso completo al panel: usuarios, episodios y configuración.' },
} as const;
export type Role = keyof typeof ROLES;

export interface Profile {
  userId: string;
  role: Role;
  blocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  episodesPerDay: number | null;
  chatPerDay: number | null;
  note: string | null;
}

export function defaultProfile(userId: string): Profile {
  return { userId, role: 'user', blocked: false, blockedReason: null, blockedAt: null, episodesPerDay: null, chatPerDay: null, note: null };
}

type ProfileRow = {
  user_id: string;
  role: string;
  blocked: boolean;
  blocked_reason: string | null;
  blocked_at: string | null;
  episodes_per_day: number | null;
  chat_per_day: number | null;
  note: string | null;
};

export function toProfile(row: ProfileRow): Profile {
  return {
    userId: row.user_id,
    role: (row.role in ROLES ? row.role : 'user') as Role,
    blocked: row.blocked,
    blockedReason: row.blocked_reason,
    blockedAt: row.blocked_at,
    episodesPerDay: row.episodes_per_day,
    chatPerDay: row.chat_per_day,
    note: row.note,
  };
}

/** Perfil de un usuario (o el de por defecto si no tiene fila). */
export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await db().from('profiles').select('*').eq('user_id', userId).maybeSingle();
  if (error) {
    console.error('[profiles]', error.message);
    return defaultProfile(userId);
  }
  return data ? toProfile(data) : defaultProfile(userId);
}

export async function getProfiles(userIds: string[]): Promise<Map<string, Profile>> {
  const map = new Map<string, Profile>();
  if (!userIds.length) return map;
  const { data } = await db().from('profiles').select('*').in('user_id', userIds);
  for (const row of data ?? []) map.set(row.user_id, toProfile(row));
  return map;
}

export async function updateProfile(userId: string, patch: Partial<Omit<ProfileRow, 'user_id'>>) {
  const { error } = await db().from('profiles').upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  if (error) throw new Error(`No pude guardar el perfil: ${error.message}`);
}

export interface Staff extends CurrentUser {
  role: 'admin' | 'auditor';
  /** Solo el administrador cambia cosas; el auditor solo mira. */
  canEdit: boolean;
}

export function isStaffRole(role: Role): role is 'admin' | 'auditor' {
  return role === 'admin' || role === 'auditor';
}

/**
 * Quién está mirando el panel: null si no hay sesión, 'forbidden' si la hay pero no tiene
 * permiso, o los datos del administrador o auditor.
 */
export async function getStaff(): Promise<Staff | 'forbidden' | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const profile = await getProfile(user.id);
  if (profile.blocked || !isStaffRole(profile.role)) return 'forbidden';
  return { ...user, role: profile.role, canEdit: profile.role === 'admin' };
}

export class AuthzError extends Error {}

/** Para las acciones que cambian algo: solo administradores. */
export async function requireAdmin(): Promise<Staff> {
  const staff = await getStaff();
  if (!staff || staff === 'forbidden' || !staff.canEdit) {
    throw new AuthzError(staff && staff !== 'forbidden' ? 'Tu rol es de solo lectura: no puedes hacer cambios.' : 'No tienes permiso para hacer esto.');
  }
  return staff;
}

/** Para consultar (exportaciones, comprobaciones): administradores y auditores. */
export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff();
  if (!staff || staff === 'forbidden') throw new AuthzError('No tienes permiso para ver esto.');
  return staff;
}

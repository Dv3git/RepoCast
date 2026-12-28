import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { env } from '@/lib/env';
import { providerErrors, type Provider } from '@/lib/provider-status';
import { getSettings } from '@/lib/settings';
import { db } from '@/lib/supabase/server';

// Comprobaciones del estado del sistema para el panel. Ninguna gasta tokens: usan
// endpoints de consulta (lista de modelos, límites de GitHub, etc.).

export type CheckStatus = 'ok' | 'warn' | 'error';

export interface Check {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
  ms: number;
}

const TIMEOUT_MS = 6000;

async function timed(id: string, name: string, fn: () => Promise<{ status: CheckStatus; detail: string }>): Promise<Check> {
  const t0 = performance.now();
  try {
    const result = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`sin respuesta en ${TIMEOUT_MS / 1000} s`)), TIMEOUT_MS)),
    ]);
    return { id, name, ...result, ms: Math.round(performance.now() - t0) };
  } catch (err) {
    return { id, name, status: 'error', detail: err instanceof Error ? err.message : String(err), ms: Math.round(performance.now() - t0) };
  }
}

/** Si hubo un error real hace poco, pesa más que la comprobación gratuita. */
function withRecentError(provider: Provider, ok: { status: CheckStatus; detail: string }): { status: CheckStatus; detail: string } {
  const recent = providerErrors().find((e) => e.provider === provider);
  if (!recent) return ok;
  const when = new Date(recent.at).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return { status: recent.blocking ? 'error' : 'warn', detail: `Último error real (${when}): ${recent.message}` };
}

export async function runChecks(): Promise<Check[]> {
  const settings = await getSettings();
  return Promise.all([
    timed('db', 'Base de datos (Supabase Postgres)', async () => {
      const { count, error } = await db().from('episodes').select('id', { count: 'exact', head: true });
      if (error) return { status: 'error', detail: error.message };
      return { status: 'ok', detail: `${count ?? 0} episodios` };
    }),
    timed('schema', 'Migraciones del panel (004_admin.sql)', async () => {
      const results = await Promise.all(
        (['profiles', 'app_settings', 'audit_log'] as const).map(async (t) => ({ t, error: (await db().from(t).select('*', { head: true, count: 'exact' })).error })),
      );
      const missing = results.filter((r) => r.error).map((r) => r.t);
      return missing.length ? { status: 'error', detail: `Faltan tablas: ${missing.join(', ')}. Ejecuta npm run db:migrate.` } : { status: 'ok', detail: 'profiles, app_settings y audit_log' };
    }),
    timed('storage', 'Almacenamiento de audios', async () => {
      const { data, error } = await db().storage.getBucket('podcasts');
      if (error) return { status: 'error', detail: error.message };
      return { status: 'ok', detail: `bucket «${data.name}» ${data.public ? 'público' : 'privado'}` };
    }),
    timed('auth', 'Autenticación (Supabase Auth)', async () => {
      const { error } = await db().auth.admin.listUsers({ page: 1, perPage: 1 });
      return error ? { status: 'error', detail: error.message } : { status: 'ok', detail: 'API de administración disponible' };
    }),
    timed('claude', 'Claude (Anthropic)', async () => {
      const client = new Anthropic({ apiKey: env.anthropicKey, maxRetries: 0, timeout: TIMEOUT_MS });
      const model = await client.models.retrieve(settings.ai.claudeModel);
      return withRecentError('claude', { status: 'ok', detail: `clave válida · modelo activo ${model.display_name ?? model.id}` });
    }),
    timed('gemini', 'Gemini (voces)', async () => {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=50', {
        headers: { 'x-goog-api-key': env.geminiKey },
        cache: 'no-store',
      });
      if (!res.ok) return { status: 'error', detail: `HTTP ${res.status}` };
      const body = (await res.json()) as { models?: { name: string }[] };
      const tts = (body.models ?? []).filter((m) => /tts/i.test(m.name)).length;
      return withRecentError('gemini', { status: 'ok', detail: `clave válida${tts ? ` · ${tts} modelos de voz visibles` : ''}` });
    }),
    timed('github', 'GitHub API', async () => {
      const res = await fetch('https://api.github.com/rate_limit', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'RepoCast', ...(env.githubToken ? { Authorization: `Bearer ${env.githubToken}` } : {}) },
        cache: 'no-store',
      });
      if (!res.ok) return { status: 'error', detail: `HTTP ${res.status}` };
      const core = ((await res.json()) as { resources: { core: { limit: number; remaining: number; reset: number } } }).resources.core;
      const reset = new Date(core.reset * 1000).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' });
      const status: CheckStatus = core.remaining < core.limit * 0.1 ? 'warn' : 'ok';
      return { status, detail: `${core.remaining}/${core.limit} peticiones disponibles${env.githubToken ? '' : ' (sin token)'} · se renueva a las ${reset}` };
    }),
  ]);
}

export interface RuntimeInfo {
  node: string;
  next: string;
  env: string;
  uptime: string;
  memoryMb: number;
  timezone: string;
  model: string;
  variables: { name: string; set: boolean; secret: boolean }[];
}

function uptime(seconds: number) {
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return [d && `${d} d`, h && `${h} h`, `${m} min`].filter(Boolean).join(' ');
}

const VARIABLES: [string, boolean][] = [
  ['ANTHROPIC_API_KEY', true],
  ['GEMINI_API_KEY', true],
  ['GITHUB_TOKEN', true],
  ['NEXT_PUBLIC_SUPABASE_URL', false],
  ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', false],
  ['SUPABASE_SECRET_KEY', true],
  ['NEXT_PUBLIC_SITE_URL', false],
  ['CLAUDE_MODEL', false],
];

/** Datos del proceso. Las variables de entorno solo dicen si están puestas, nunca su valor. */
export async function runtimeInfo(): Promise<RuntimeInfo> {
  const { ai } = await getSettings();
  return {
    node: process.version,
    next: (await import('next/package.json')).version,
    env: process.env.NODE_ENV ?? 'development',
    uptime: uptime(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    model: ai.claudeModel,
    variables: VARIABLES.map(([name, secret]) => ({ name, set: Boolean(process.env[name]), secret })),
  };
}

import 'server-only';
import { env } from '@/lib/env';
import { isClaudeModel, parseSettings, settingsSchema, type AppSettings } from '@/lib/settings-schema';
import { db } from '@/lib/supabase/server';

// La configuración se lee en casi cada petición (cupos, modelo, aviso...). Se guarda en
// memoria unos segundos para no ir a la base de datos cada vez; al guardar desde el panel
// se invalida al momento. Con varias instancias, las demás tardarían como mucho TTL_MS.
const TTL_MS = 15_000;
// En globalThis porque Next carga este módulo por separado para las rutas de API, las páginas y
// las acciones: así, al guardar desde el panel, todas ven el cambio al instante.
type Cache = { value: AppSettings; at: number } | null;
const store = globalThis as typeof globalThis & { __repocastSettings?: { cache: Cache; inflight: Promise<AppSettings> | null } };
const state = (store.__repocastSettings ??= { cache: null, inflight: null });

function defaultModel() {
  return isClaudeModel(env.claudeModel) ? env.claudeModel : 'claude-haiku-5-5';
}

/** Configuración de fábrica: los cupos iniciales salen de las variables de entorno. */
export function factorySettings(): AppSettings {
  return parseSettings(
    {
      limits: {
        episodesPerUserPerDay: Number(process.env.LIMIT_EPISODES_PER_DAY || 3),
        chatPerUserPerDay: Number(process.env.LIMIT_CHAT_PER_DAY || 30),
        episodesGlobalPerDay: Number(process.env.LIMIT_EPISODES_GLOBAL_PER_DAY || 60),
      },
    },
    defaultModel(),
  );
}

async function load(): Promise<AppSettings> {
  const { data, error } = await db().from('app_settings').select('value').eq('key', 'app').maybeSingle();
  if (error) {
    // Si la tabla aún no existe (migración sin aplicar) o la base de datos falla, la app sigue con lo de fábrica.
    console.error('[settings]', error.message);
    return factorySettings();
  }
  if (!data) return factorySettings();
  return parseSettings({ ...factorySettings(), ...(data.value as object) }, defaultModel());
}

export async function getSettings(): Promise<AppSettings> {
  if (state.cache && Date.now() - state.cache.at < TTL_MS) return state.cache.value;
  state.inflight ??= load()
    .then((value) => {
      state.cache = { value, at: Date.now() };
      return value;
    })
    .finally(() => {
      state.inflight = null;
    });
  return state.inflight;
}

export interface SettingsMeta {
  updatedAt: string | null;
  updatedBy: string | null;
}

export async function getSettingsMeta(): Promise<SettingsMeta> {
  const { data } = await db().from('app_settings').select('updated_at, updated_by').eq('key', 'app').maybeSingle();
  return { updatedAt: data?.updated_at ?? null, updatedBy: data?.updated_by ?? null };
}

/** Valida y guarda la configuración completa. Devuelve la versión guardada. */
export async function saveSettings(next: unknown, actorId: string): Promise<AppSettings> {
  const value = settingsSchema(defaultModel()).parse(next);
  const { error } = await db()
    .from('app_settings')
    .upsert({ key: 'app', value, updated_at: new Date().toISOString(), updated_by: actorId }, { onConflict: 'key' });
  if (error) throw new Error(`No pude guardar la configuración: ${error.message}`);
  state.cache = { value: parseSettings(value, defaultModel()), at: Date.now() };
  return state.cache.value;
}

/** Modelo de Claude activo. */
export async function activeModel(): Promise<string> {
  return (await getSettings()).ai.claudeModel;
}

import { z } from 'zod/v4';

// Configuración de la aplicación editable desde el panel de administración.
// Se guarda como un documento JSON en app_settings ('app'). Este esquema la valida y
// rellena con los valores por defecto lo que falte, así que un documento viejo o
// incompleto nunca rompe la aplicación.

/** Modelos de Claude que se pueden elegir desde el panel. */
export const CLAUDE_MODELS = {
  'claude-haiku-5-5': { label: 'Claude Haiku 5.5', hint: 'Rápido y muy barato. Recomendado.' },
  'claude-sonnet-5-6': { label: 'Claude Sonnet 5.6', hint: 'Análisis más fino, unas 20 veces más caro.' },
  'claude-opus-5-6': { label: 'Claude Opus 5.6', hint: 'La máxima calidad, unas 40 veces más caro.' },
} as const;
export type ClaudeModel = keyof typeof CLAUDE_MODELS;
export const CLAUDE_MODEL_IDS = Object.keys(CLAUDE_MODELS) as [ClaudeModel, ...ClaudeModel[]];

const Rate = z.number().min(0).max(1000);
const ModelPrice = z.object({
  input: Rate,
  output: Rate,
  cacheRead: Rate,
  cacheWrite: Rate,
  /** Prompts más largos que `threshold` tokens se cobran a estas tarifas (Haiku 5.5). */
  longContext: z.object({ threshold: z.number().int().min(1000), input: Rate, output: Rate }).optional(),
});
export type ModelPrice = z.infer<typeof ModelPrice>;

/**
 * Tarifas en dólares por millón de tokens (tabla de precios de Anthropic, diciembre de 2026).
 * Se pueden corregir desde el panel si cambian.
 */
export const DEFAULT_PRICES: Record<string, ModelPrice> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, longContext: { threshold: 100_000, input: 0.5, output: 2.5 } },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  // Modelos con los que se generaron episodios antiguos.
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
};

const DURATION_IDS = ['short', 'normal', 'long'] as const;
const STYLE_IDS = ['divulgativo', 'tecnico', 'humor'] as const;
const LANGUAGE_IDS = ['es', 'en'] as const;

export function settingsSchema(defaultModel: ClaudeModel = 'claude-haiku-5-5') {
  return z.object({
    access: z
      .object({
        registrationOpen: z.boolean().default(true),
        generationEnabled: z.boolean().default(true),
        chatEnabled: z.boolean().default(true),
        maintenanceMessage: z.string().trim().max(300).default(''),
      })
      .prefault({}),
    banner: z
      .object({
        enabled: z.boolean().default(false),
        tone: z.enum(['info', 'warning', 'success']).default('info'),
        text: z.string().trim().max(240).default(''),
      })
      .prefault({}),
    limits: z
      .object({
        episodesPerUserPerDay: z.number().int().min(0).max(1000).default(3),
        chatPerUserPerDay: z.number().int().min(0).max(10_000).default(30),
        episodesGlobalPerDay: z.number().int().min(0).max(100_000).default(60),
      })
      .prefault({}),
    ai: z
      .object({
        claudeModel: z.enum(CLAUDE_MODEL_IDS).default(defaultModel),
      })
      .prefault({}),
    options: z
      .object({
        durations: z.array(z.enum(DURATION_IDS)).min(1, 'Deja al menos una duración.').default([...DURATION_IDS]),
        styles: z.array(z.enum(STYLE_IDS)).min(1, 'Deja al menos un estilo.').default([...STYLE_IDS]),
        languages: z.array(z.enum(LANGUAGE_IDS)).min(1, 'Deja al menos un idioma.').default([...LANGUAGE_IDS]),
        changesEnabled: z.boolean().default(true),
      })
      .prefault({}),
    budget: z
      .object({
        /** 0 = sin presupuesto. */
        monthlyUsd: z.number().min(0).max(100_000).default(20),
        alertPercent: z.number().int().min(1).max(100).default(80),
        /** Al llegar al presupuesto se pausan los podcasts nuevos (el chat y la escucha siguen). */
        hardStop: z.boolean().default(true),
      })
      .prefault({}),
    pricing: z
      .object({
        models: z.record(z.string(), ModelPrice).default(DEFAULT_PRICES),
        /** Dólares por minuto de audio generado con Gemini TTS (~25 tokens de audio por segundo). */
        ttsPerMinute: Rate.default(0.015),
      })
      .prefault({}),
  });
}

export type AppSettings = z.infer<ReturnType<typeof settingsSchema>>;

/** Valida un documento guardado; si algo no encaja, se queda con los valores por defecto. */
export function parseSettings(raw: unknown, defaultModel?: ClaudeModel): AppSettings {
  const schema = settingsSchema(defaultModel);
  const parsed = schema.safeParse(raw ?? {});
  if (parsed.success) return withDefaultPrices(parsed.data);
  return withDefaultPrices(schema.parse({}));
}

/** Los modelos nuevos que no tengan tarifa guardada usan la de fábrica. */
function withDefaultPrices(s: AppSettings): AppSettings {
  return { ...s, pricing: { ...s.pricing, models: { ...DEFAULT_PRICES, ...s.pricing.models } } };
}

export function isClaudeModel(value: string): value is ClaudeModel {
  return value in CLAUDE_MODELS;
}

/** Diferencias entre dos configuraciones, como rutas "bloque.campo", para la auditoría. */
export function diffSettings(before: AppSettings, after: AppSettings): { path: string; before: unknown; after: unknown }[] {
  const out: { path: string; before: unknown; after: unknown }[] = [];
  const walk = (a: unknown, b: unknown, path: string) => {
    const isObj = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
    if (isObj(a) && isObj(b)) {
      const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
      for (const k of [...keys].sort()) walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k);
      return;
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path, before: a, after: b });
  };
  walk(before, after, '');
  return out;
}

import type { AppSettings, ModelPrice } from '@/lib/settings-schema';

// Cálculo del coste en dólares a partir de los tokens que devuelve Claude y de los segundos
// de audio de Gemini. Código puro: las tarifas vienen de la configuración.

export interface TokenCounts {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  /** Modelo que se usó; los episodios antiguos no lo guardaban. */
  model?: string;
}

export type Pricing = AppSettings['pricing'];

/** Modelo con el que se generó todo lo anterior a guardar el modelo en cada paso. */
export const LEGACY_MODEL = 'claude-haiku-5-5';

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Lee unos tokens de un JSON guardado (tolerante con campos ausentes o raros). */
export function readTokens(raw: unknown): TokenCounts | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const t: TokenCounts = { input: num(r.input), output: num(r.output), cacheRead: num(r.cacheRead), cacheWrite: num(r.cacheWrite) };
  if (typeof r.model === 'string') t.model = r.model;
  return t.input + t.output + t.cacheRead + t.cacheWrite > 0 ? t : null;
}

function priceFor(model: string | undefined, pricing: Pricing): ModelPrice {
  return pricing.models[model ?? LEGACY_MODEL] ?? pricing.models[LEGACY_MODEL] ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
}

/** Coste en dólares de una llamada a Claude. */
export function tokenCost(t: TokenCounts | null, pricing: Pricing): number {
  if (!t) return 0;
  const p = priceFor(t.model, pricing);
  const prompt = t.input + t.cacheRead + t.cacheWrite;
  const long = p.longContext && prompt > p.longContext.threshold ? p.longContext : null;
  // En contexto largo, la entrada (incluida la caché) y la salida suben en la misma proporción.
  const inFactor = long && p.input > 0 ? long.input / p.input : 1;
  const outRate = long ? long.output : p.output;
  return ((t.input * p.input + t.cacheRead * p.cacheRead + t.cacheWrite * p.cacheWrite) * inFactor + t.output * outRate) / 1_000_000;
}

/** Coste en dólares de generar `seconds` segundos de audio. */
export function ttsCost(seconds: number, pricing: Pricing): number {
  return (num(seconds) / 60) * pricing.ttsPerMinute;
}

export const COST_STEPS = {
  analysis: 'Análisis',
  script: 'Guion',
  chapters: 'Capítulos',
  extras: 'Flujo y glosario',
  tts: 'Voces',
  chat: 'Chat',
} as const;
export type CostStep = keyof typeof COST_STEPS;
export type CostBreakdown = Record<CostStep, number> & { total: number };

export function emptyBreakdown(): CostBreakdown {
  return { analysis: 0, script: 0, chapters: 0, extras: 0, tts: 0, chat: 0, total: 0 };
}

export function addBreakdown(a: CostBreakdown, b: Partial<CostBreakdown>): CostBreakdown {
  const out = { ...a };
  for (const k of Object.keys(COST_STEPS) as CostStep[]) out[k] += b[k] ?? 0;
  out.total = (Object.keys(COST_STEPS) as CostStep[]).reduce((s, k) => s + out[k], 0);
  return out;
}

/** Coste de un episodio por pasos, a partir de su columna `usage`. */
export function episodeCost(usage: unknown, pricing: Pricing): CostBreakdown {
  const u = (usage && typeof usage === 'object' ? usage : {}) as Record<string, unknown>;
  const tts = (u.tts && typeof u.tts === 'object' ? u.tts : {}) as Record<string, unknown>;
  return addBreakdown(emptyBreakdown(), {
    analysis: tokenCost(readTokens(u.analysis), pricing),
    script: tokenCost(readTokens(u.script), pricing),
    chapters: tokenCost(readTokens(u.chapters), pricing),
    tts: ttsCost(num(tts.seconds), pricing),
  });
}

/** Tokens totales (entrada + salida + caché) que figuran en la columna `usage` de un episodio. */
export function episodeTokens(usage: unknown): number {
  const u = (usage && typeof usage === 'object' ? usage : {}) as Record<string, unknown>;
  return ['analysis', 'script', 'chapters']
    .map((k) => readTokens(u[k]))
    .reduce((s, t) => s + (t ? t.input + t.output + t.cacheRead + t.cacheWrite : 0), 0);
}

export function formatUsd(value: number, digits?: number): string {
  const d = digits ?? (value !== 0 && Math.abs(value) < 0.1 ? 4 : 2);
  // Separadores a mano: Intl usa espacios especiales y no agrupa los miles de 4 cifras en es-ES.
  const [int, dec] = Math.abs(value).toFixed(d).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${value < 0 ? '-' : ''}${grouped}${dec ? `,${dec}` : ''} $`;
}

export interface BudgetStatus {
  spent: number;
  budget: number;
  /** 0-1 (o más si se ha pasado). 0 cuando no hay presupuesto. */
  ratio: number;
  level: 'ok' | 'alert' | 'exceeded' | 'none';
}

export function budgetStatus(spent: number, budget: AppSettings['budget']): BudgetStatus {
  if (budget.monthlyUsd <= 0) return { spent, budget: 0, ratio: 0, level: 'none' };
  const ratio = spent / budget.monthlyUsd;
  const level = ratio >= 1 ? 'exceeded' : ratio * 100 >= budget.alertPercent ? 'alert' : 'ok';
  return { spent, budget: budget.monthlyUsd, ratio, level };
}

import 'server-only';
import { addBreakdown, emptyBreakdown, episodeCost, readTokens, tokenCost, type CostBreakdown, type Pricing } from '@/lib/costs';
import { getSettings } from '@/lib/settings';
import { db } from '@/lib/supabase/server';

// Gasto estimado en las APIs (Claude y Gemini) desde una fecha, a partir de los tokens y
// segundos de audio que se guardan en cada paso. Sirve para el presupuesto mensual y para
// los informes del panel.

const PAGE = 1000;

async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export interface SpendRow {
  at: string;
  breakdown: CostBreakdown;
}

/** Todos los apuntes de gasto (episodios, extras y chat) desde `since`. */
export async function spendRows(since: string, pricing: Pricing): Promise<SpendRow[]> {
  const [episodes, analyses, chats] = await Promise.all([
    all<{ created_at: string; usage: unknown }>((a, b) =>
      db().from('episodes').select('created_at, usage').gte('created_at', since).order('created_at').range(a, b),
    ),
    all<{ created_at: string; usage: unknown }>((a, b) =>
      db().from('analyses').select('created_at, usage').gte('created_at', since).order('created_at').range(a, b),
    ),
    all<{ created_at: string; meta: unknown }>((a, b) =>
      db().from('usage_events').select('created_at, meta').eq('kind', 'chat').gte('created_at', since).order('created_at').range(a, b),
    ),
  ]);
  return [
    ...episodes.map((e) => ({ at: e.created_at, breakdown: episodeCost(e.usage, pricing) })),
    ...analyses.map((a) => {
      const extras = (a.usage as Record<string, unknown> | null)?.extras;
      return { at: a.created_at, breakdown: addBreakdown(emptyBreakdown(), { extras: tokenCost(readTokens(extras), pricing) }) };
    }),
    ...chats.map((c) => ({ at: c.created_at, breakdown: addBreakdown(emptyBreakdown(), { chat: tokenCost(readTokens(c.meta), pricing) }) })),
  ].filter((r) => r.breakdown.total > 0);
}

export function sumRows(rows: SpendRow[]): CostBreakdown {
  return rows.reduce((acc, r) => addBreakdown(acc, r.breakdown), emptyBreakdown());
}

/** Primer día del mes en curso a medianoche de Madrid, en ISO. */
export function startOfMonthMadrid(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', timeZoneName: 'longOffset' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  // El desfase del día 1 puede ser distinto del de hoy (cambio de hora): se calcula con el del día 1.
  const firstGuess = new Date(`${get('year')}-${get('month')}-01T12:00:00Z`);
  const offset =
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', timeZoneName: 'longOffset' })
      .formatToParts(firstGuess)
      .find((p) => p.type === 'timeZoneName')
      ?.value.replace('GMT', '') || '+00:00';
  return new Date(`${get('year')}-${get('month')}-01T00:00:00${offset}`).toISOString();
}

// El presupuesto se comprueba al crear cada podcast: se guarda un minuto para no recalcular.
const store = globalThis as typeof globalThis & { __repocastMonthSpend?: { value: number; at: number; month: string } };

/** Gasto estimado del mes en curso, en dólares. */
export async function monthSpend(): Promise<number> {
  const month = startOfMonthMadrid();
  const monthCache = store.__repocastMonthSpend;
  if (monthCache && monthCache.month === month && Date.now() - monthCache.at < 60_000) return monthCache.value;
  const { pricing } = await getSettings();
  const value = sumRows(await spendRows(month, pricing)).total;
  store.__repocastMonthSpend = { value, at: Date.now(), month };
  return value;
}

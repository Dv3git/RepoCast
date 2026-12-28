import { describe, expect, it } from 'vitest';
import { addBreakdown, budgetStatus, emptyBreakdown, episodeCost, episodeTokens, formatUsd, readTokens, tokenCost, ttsCost } from '@/lib/costs';
import { parseSettings } from '@/lib/settings-schema';

const pricing = parseSettings({}).pricing;

describe('tokenCost', () => {
  it('Haiku 5.5: 0,10 $ por millón de entrada y 0,50 $ de salida', () => {
    expect(tokenCost({ input: 100_000, output: 0, cacheRead: 0, cacheWrite: 0, model: 'claude-haiku-5-5' }, pricing)).toBeCloseTo(0.01);
    expect(tokenCost({ input: 0, output: 100_000, cacheRead: 0, cacheWrite: 0, model: 'claude-haiku-5-5' }, pricing)).toBeCloseTo(0.05);
  });

  it('un análisis típico (85.000 de entrada y 3.000 de salida) cuesta en torno a un céntimo', () => {
    const c = tokenCost({ input: 85_000, output: 3_000, cacheRead: 0, cacheWrite: 0 }, pricing);
    expect(c).toBeCloseTo(0.0085 + 0.0015, 6);
  });

  it('la caché se cobra a su propia tarifa', () => {
    const c = tokenCost({ input: 0, output: 0, cacheRead: 1_000_000, cacheWrite: 1_000_000, model: 'claude-opus-5-6' }, pricing);
    expect(c).toBeCloseTo(0.2 + 5);
  });

  it('Haiku por encima de 100.000 tokens de prompt pasa a la tarifa de contexto largo', () => {
    const c = tokenCost({ input: 200_000, output: 1_000, cacheRead: 0, cacheWrite: 0, model: 'claude-haiku-5-5' }, pricing);
    expect(c).toBeCloseTo((200_000 * 0.5 + 1_000 * 2.5) / 1_000_000);
  });

  it('sin modelo guardado (episodios antiguos) usa Haiku 5.5', () => {
    const t = { input: 50_000, output: 0, cacheRead: 0, cacheWrite: 0 };
    expect(tokenCost(t, pricing)).toBeCloseTo(0.005);
  });

  it('sin tokens, cero', () => {
    expect(tokenCost(null, pricing)).toBe(0);
  });
});

describe('readTokens', () => {
  it('ignora valores raros y negativos', () => {
    expect(readTokens({ input: '5', output: -3, cacheRead: 10, model: 7 })).toEqual({ input: 0, output: 0, cacheRead: 10, cacheWrite: 0 });
    expect(readTokens({})).toBeNull();
    expect(readTokens('x')).toBeNull();
  });
});

describe('episodeCost', () => {
  it('suma los pasos del episodio y las voces', () => {
    const usage = {
      analysis: { input: 85_000, output: 3_000, cacheRead: 0, cacheWrite: 0 },
      script: { input: 6_000, output: 2_500, cacheRead: 0, cacheWrite: 0, model: 'claude-haiku-5-5' },
      tts: { models: ['x'], seconds: 180 },
    };
    const c = episodeCost(usage, pricing);
    expect(c.analysis).toBeCloseTo(0.01);
    expect(c.script).toBeCloseTo(0.00185);
    expect(c.tts).toBeCloseTo(0.045);
    expect(c.chapters).toBe(0);
    expect(c.total).toBeCloseTo(c.analysis + c.script + c.tts);
    expect(episodeTokens(usage)).toBe(96_500);
  });

  it('un episodio sin uso (por ejemplo, reutilizado) cuesta cero', () => {
    expect(episodeCost({}, pricing).total).toBe(0);
    expect(episodeCost(null, pricing).total).toBe(0);
  });
});

describe('ttsCost y addBreakdown', () => {
  it('un minuto de audio cuesta lo que diga la tarifa', () => {
    expect(ttsCost(60, pricing)).toBeCloseTo(0.015);
  });

  it('addBreakdown recalcula el total', () => {
    const b = addBreakdown(addBreakdown(emptyBreakdown(), { chat: 0.5 }), { tts: 1 });
    expect(b.total).toBeCloseTo(1.5);
  });
});

describe('budgetStatus', () => {
  const budget = { monthlyUsd: 10, alertPercent: 80, hardStop: true };
  it('avisa al pasar el porcentaje y marca cuando se supera', () => {
    expect(budgetStatus(5, budget).level).toBe('ok');
    expect(budgetStatus(8, budget).level).toBe('alert');
    expect(budgetStatus(10, budget).level).toBe('exceeded');
  });
  it('sin presupuesto no hay nivel', () => {
    expect(budgetStatus(99, { ...budget, monthlyUsd: 0 }).level).toBe('none');
  });
});

describe('formatUsd', () => {
  it('muestra más decimales para importes pequeños', () => {
    expect(formatUsd(0.0123)).toBe('0,0123 $');
    expect(formatUsd(12.5)).toBe('12,50 $');
    expect(formatUsd(1234.5)).toBe('1.234,50 $');
    expect(formatUsd(0)).toBe('0,00 $');
  });
});

import { describe, expect, it } from 'vitest';
import { displayEmail, maskEmail, redactEmails } from '@/lib/privacy';
import { DEFAULT_PRICES, diffSettings, parseSettings, settingsSchema } from '@/lib/settings-schema';

describe('parseSettings', () => {
  it('sin documento guardado, devuelve los valores por defecto', () => {
    const s = parseSettings(null);
    expect(s.access).toEqual({ registrationOpen: true, generationEnabled: true, chatEnabled: true, maintenanceMessage: '' });
    expect(s.limits).toEqual({ episodesPerUserPerDay: 3, chatPerUserPerDay: 30, episodesGlobalPerDay: 60 });
    expect(s.ai.claudeModel).toBe('claude-haiku-5-5');
    expect(s.options.durations).toEqual(['short', 'normal', 'long']);
    expect(s.pricing.models['claude-haiku-5-5']).toEqual(DEFAULT_PRICES['claude-haiku-5-5']);
  });

  it('completa un documento parcial con lo que falta', () => {
    const s = parseSettings({ limits: { episodesPerUserPerDay: 10 }, banner: { enabled: true, text: 'Hola' } });
    expect(s.limits.episodesPerUserPerDay).toBe(10);
    expect(s.limits.chatPerUserPerDay).toBe(30);
    expect(s.banner).toEqual({ enabled: true, tone: 'info', text: 'Hola' });
    expect(s.access.registrationOpen).toBe(true);
  });

  it('un documento con valores imposibles no rompe nada: vuelve a los de fábrica', () => {
    const s = parseSettings({ limits: { episodesPerUserPerDay: -5 } });
    expect(s.limits.episodesPerUserPerDay).toBe(3);
  });

  it('usa el modelo por defecto que se le pasa (CLAUDE_MODEL)', () => {
    expect(parseSettings({}, 'claude-opus-5-6').ai.claudeModel).toBe('claude-opus-5-6');
  });

  it('las tarifas guardadas se mezclan con las de fábrica', () => {
    const s = parseSettings({ pricing: { models: { 'claude-haiku-5-5': { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 } } } });
    expect(s.pricing.models['claude-haiku-5-5'].input).toBe(1);
    expect(s.pricing.models['claude-opus-5-6']).toEqual(DEFAULT_PRICES['claude-opus-5-6']);
  });
});

describe('settingsSchema', () => {
  it('rechaza dejar sin opciones a los usuarios', () => {
    const r = settingsSchema().safeParse({ options: { durations: [] } });
    expect(r.success).toBe(false);
  });

  it('rechaza un modelo que no está en la lista', () => {
    expect(settingsSchema().safeParse({ ai: { claudeModel: 'gpt-5' } }).success).toBe(false);
  });

  it('recorta los espacios del aviso', () => {
    const r = settingsSchema().parse({ banner: { text: '  Mantenimiento esta tarde  ' } });
    expect(r.banner.text).toBe('Mantenimiento esta tarde');
  });
});

describe('diffSettings', () => {
  it('lista solo lo que ha cambiado, con su ruta', () => {
    const a = parseSettings({});
    const b = parseSettings({ limits: { episodesPerUserPerDay: 5 }, access: { registrationOpen: false } });
    expect(diffSettings(a, b)).toEqual([
      { path: 'access.registrationOpen', before: true, after: false },
      { path: 'limits.episodesPerUserPerDay', before: 3, after: 5 },
    ]);
  });

  it('sin cambios, lista vacía', () => {
    expect(diffSettings(parseSettings({}), parseSettings({}))).toEqual([]);
  });
});

describe('maskEmail', () => {
  it('deja ver solo el principio del usuario y del dominio', () => {
    expect(maskEmail('francisco@gmail.com')).toBe('fr•••••••@g••••.com');
    expect(maskEmail('ab@x.es')).toBe('a•@x•.es');
  });
  it('no revienta con entradas raras', () => {
    expect(maskEmail('sin-arroba')).toBe('•••');
  });
  it('las cuentas del proyecto se ven siempre; las demás solo con permiso', () => {
    expect(displayEmail('demo@repocast.app', false)).toBe('demo@repocast.app');
    expect(displayEmail('ana@gmail.com', false)).toBe('an•@g••••.com');
    expect(displayEmail('ana@gmail.com', true)).toBe('ana@gmail.com');
  });
});

describe('redactEmails', () => {
  it('enmascara los emails dentro de un texto, salvo los del proyecto', () => {
    expect(redactEmails('Bloqueado ana@gmail.com por demo@repocast.app', false)).toBe('Bloqueado an•@g••••.com por demo@repocast.app');
    expect(redactEmails('Bloqueado ana@gmail.com', true)).toBe('Bloqueado ana@gmail.com');
  });
});

import { describe, expect, it } from 'vitest';
import { formatNumber, formatRelative, lastDays, madridDay } from '@/lib/format';

describe('fechas en hora de Madrid', () => {
  it('madridDay usa el día de Madrid, no el de UTC', () => {
    expect(madridDay('2026-12-27T23:30:00Z')).toBe('2026-12-28');
    expect(madridDay('2026-07-14T21:59:00Z')).toBe('2026-07-14');
  });

  it('lastDays devuelve n días consecutivos terminando hoy', () => {
    expect(lastDays(3, new Date('2026-03-01T08:00:00Z'))).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  });
});

describe('formatRelative y formatNumber', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  it('escribe el tiempo pasado de forma natural', () => {
    expect(formatRelative('2026-12-28T11:59:30Z', now)).toBe('hace un momento');
    expect(formatRelative('2026-12-28T11:15:00Z', now)).toBe('hace 45 min');
    expect(formatRelative('2026-12-28T07:00:00Z', now)).toBe('hace 5 h');
    expect(formatRelative('2026-12-27T10:00:00Z', now)).toBe('hace 1 día');
  });

  it('agrupa los miles con punto', () => {
    expect(formatNumber(1234567)).toBe('1.234.567');
    expect(formatNumber(999)).toBe('999');
  });
});

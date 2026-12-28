import { describe, expect, it } from 'vitest';
import { startOfTodayMadrid } from '@/lib/quota';
import { startOfMonthMadrid } from '@/lib/spend';

describe('startOfTodayMadrid', () => {
  it('en invierno, medianoche de Madrid son las 23:00 UTC del día anterior', () => {
    expect(startOfTodayMadrid(new Date('2026-01-15T10:00:00Z'))).toBe('2026-01-14T23:00:00.000Z');
  });

  it('en verano, son las 22:00 UTC del día anterior', () => {
    expect(startOfTodayMadrid(new Date('2026-07-15T10:00:00Z'))).toBe('2026-07-14T22:00:00.000Z');
  });

  it('justo después de medianoche en Madrid ya cuenta como el día nuevo', () => {
    // 23:30 UTC del 15 de enero = 00:30 del 16 en Madrid
    expect(startOfTodayMadrid(new Date('2026-01-15T23:30:00Z'))).toBe('2026-01-15T23:00:00.000Z');
  });
});

describe('startOfMonthMadrid', () => {
  it('en invierno, el día 1 a medianoche de Madrid', () => {
    expect(startOfMonthMadrid(new Date('2026-12-28T10:00:00Z'))).toBe('2026-11-30T23:00:00.000Z');
  });

  it('usa el desfase del día 1 aunque hoy tenga otro (cambio de hora en marzo)', () => {
    // 30 de marzo (verano, +02:00), pero el 1 de marzo era invierno (+01:00)
    expect(startOfMonthMadrid(new Date('2026-03-30T10:00:00Z'))).toBe('2026-02-28T23:00:00.000Z');
  });

  it('en verano, las 22:00 UTC del último día del mes anterior', () => {
    expect(startOfMonthMadrid(new Date('2026-07-15T10:00:00Z'))).toBe('2026-06-30T22:00:00.000Z');
  });
});

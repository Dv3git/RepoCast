import { describe, expect, it } from 'vitest';
import { toCsv } from '@/lib/csv';

describe('toCsv', () => {
  it('usa «;», coma decimal, BOM y CRLF', () => {
    expect(toCsv(['a', 'b'], [[1.5, 'x']])).toBe('\uFEFFa;b\r\n1,5;x\r\n');
  });

  it('entrecomilla lo que lleva separadores, comillas o saltos de línea', () => {
    expect(toCsv(['t'], [['hola; "mundo"\nadiós']])).toBe('\uFEFFt\r\n"hola; ""mundo""\nadiós"\r\n');
  });

  it('neutraliza fórmulas (inyección de CSV)', () => {
    expect(toCsv(['t'], [['=HYPERLINK("x")']])).toBe('\uFEFFt\r\n"\'=HYPERLINK(""x"")"\r\n');
  });

  it('vacíos, booleanos y números negativos', () => {
    expect(toCsv(['a', 'b', 'c'], [[null, true, -2]])).toBe('\uFEFFa;b;c\r\n;sí;-2\r\n');
  });
});

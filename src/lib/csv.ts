/**
 * CSV pensado para abrirse con Excel en español: separador «;», decimales con coma,
 * BOM para que reconozca UTF-8 y saltos de línea CRLF.
 */
export function toCsv(head: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: string | number | boolean | null | undefined) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'number' ? String(v).replace('.', ',') : typeof v === 'boolean' ? (v ? 'sí' : 'no') : v;
    // Evita que Excel interprete el contenido como fórmula (inyección de CSV).
    const safe = /^[=+\-@\t\r]/.test(s) && typeof v === 'string' ? `'${s}` : s;
    return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}

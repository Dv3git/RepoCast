// Gráficas del panel en SVG, sin librerías. Son componentes de servidor: el HTML llega
// ya dibujado. Cada una lleva su tabla de datos para lectores de pantalla.

export interface Series {
  key: string;
  label: string;
  color: string;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const shortDay = (day: string) => {
  const [, m, d] = day.split('-');
  return `${Number(d)}/${Number(m)}`;
};

/** Barras apiladas por día. */
export function DailyBars<T extends { day: string }>({
  data,
  series,
  format = (v) => String(v),
  label,
  height = 180,
  integer = false,
}: {
  data: T[];
  series: (Series & { value: (row: T) => number })[];
  format?: (v: number) => string;
  label: string;
  height?: number;
  /** Recuentos: el eje solo marca números enteros. */
  integer?: boolean;
}) {
  const W = 720;
  const H = height;
  const PAD = { l: 44, r: 8, t: 10, b: 24 };
  const totals = data.map((d) => series.reduce((s, x) => s + x.value(d), 0));
  const raw = niceMax(Math.max(0, ...totals));
  const max = integer ? Math.max(2, Math.ceil(raw / 2) * 2) : raw;
  const bw = (W - PAD.l - PAD.r) / Math.max(1, data.length);
  const y = (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const labelEvery = Math.ceil(data.length / 8);

  return (
    <figure>
      <div className="mb-2 flex flex-wrap gap-3 text-xs text-ink-300" aria-hidden>
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#232336" strokeDasharray={t === 0 ? undefined : '3 4'} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#8a8aa6">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          let acc = 0;
          const x = PAD.l + i * bw + bw * 0.15;
          const w = Math.max(1, bw * 0.7);
          return (
            <g key={d.day}>
              <title>{`${shortDay(d.day)}: ${series.map((s) => `${s.label} ${format(s.value(d))}`).join(' · ')}`}</title>
              {series.map((s) => {
                const v = s.value(d);
                if (v <= 0) return null;
                const top = y(acc + v);
                const h = y(acc) - top;
                acc += v;
                return <rect key={s.key} x={x} y={top} width={w} height={Math.max(h, 1)} rx={2} fill={s.color} />;
              })}
              {i % labelEvery === 0 && (
                <text x={x + w / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#8a8aa6">
                  {shortDay(d.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="mt-1 text-xs text-ink-400">
        <summary className="cursor-pointer hover:text-ink-300">Ver los datos</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-1 pr-3 font-medium">Día</th>
                {series.map((s) => (
                  <th key={s.key} className="py-1 pr-3 font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day} className="border-t border-ink-800">
                  <td className="py-1 pr-3">{d.day}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 pr-3 tabular-nums">
                      {format(s.value(d))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Lista de barras horizontales (reparto por categoría). */
export function HBars({ items, format = (v) => String(v), color = '#8b5cf6' }: { items: { label: string; value: number }[]; format?: (v: number) => string; color?: string }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!total) return <p className="text-sm text-ink-400">Sin datos todavía.</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate text-ink-300">{i.label}</span>
            <span className="shrink-0 tabular-nums">
              {format(i.value)} <span className="text-xs text-ink-400">({Math.round((i.value / total) * 100)} %)</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-800" aria-hidden>
            <div className="h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Medidor del presupuesto mensual. */
export function Meter({ ratio, level, label }: { ratio: number; level: 'ok' | 'alert' | 'exceeded' | 'none'; label: string }) {
  const color = level === 'exceeded' ? '#f43f5e' : level === 'alert' ? '#f59e0b' : '#10b981';
  const pct = Math.min(100, Math.round(ratio * 100));
  return (
    <div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-ink-800"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

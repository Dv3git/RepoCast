export function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatStars(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace('.0', '')}k` : String(n);
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }).format(new Date(iso));
}

/** "hace 5 min", "hace 3 h", "hace 2 días"… */
export function formatRelative(iso: string, now = new Date()) {
  const s = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86_400);
  if (d < 30) return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
  return formatDate(iso);
}

export function formatNumber(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Día (AAAA-MM-DD) en hora de Madrid de una fecha ISO. */
export function madridDay(iso: string | Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

/** Los últimos `n` días (AAAA-MM-DD, hora de Madrid), del más antiguo a hoy. */
export function lastDays(n: number, now = new Date()) {
  const today = madridDay(now);
  const base = new Date(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => madridDay(new Date(base.getTime() - (n - 1 - i) * 86_400_000)));
}

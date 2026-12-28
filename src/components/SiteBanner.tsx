import { connection } from 'next/server';
import { getSettings } from '@/lib/settings';

const TONES = {
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-100',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-100',
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100',
} as const;

/** Aviso para todos los visitantes, configurable desde el panel de administración. */
export async function SiteBanner() {
  // La configuración se lee en cada petición (puede cambiar en cualquier momento).
  await connection();
  const { banner } = await getSettings();
  if (!banner.enabled || !banner.text) return null;
  return (
    <div role="status" className={`border-b px-4 py-2.5 text-center text-sm ${TONES[banner.tone]}`}>
      {banner.text}
    </div>
  );
}

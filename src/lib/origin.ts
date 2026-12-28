/**
 * Origen público de la web (https://dominio). Detrás de un proxy o en Docker, `request.url`
 * apunta a la dirección interna del servidor (http://localhost:3000), que no sirve para
 * enlaces que verá el usuario. Se usa NEXT_PUBLIC_SITE_URL y, si no está, la cabecera Host.
 */
export function publicOrigin(request: Request, siteUrl = process.env.NEXT_PUBLIC_SITE_URL): string {
  if (siteUrl) return new URL(siteUrl).origin;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return new URL(request.url).origin;
  const proto = request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.replace(':', '');
  return `${proto}://${host}`;
}

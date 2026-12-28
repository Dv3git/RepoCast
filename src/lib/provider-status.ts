import 'server-only';

// Último error real de cada proveedor externo (Claude, Gemini, GitHub), en memoria.
// Las comprobaciones del panel no gastan tokens, así que no pueden saber si, por ejemplo,
// la cuenta de Anthropic se ha quedado sin saldo: eso solo se ve al hacer una llamada de verdad.
// Se reinicia con el proceso; los fallos de los episodios ya quedan en la base de datos.

export type Provider = 'claude' | 'gemini' | 'github';

export interface ProviderError {
  provider: Provider;
  message: string;
  at: string;
  /** Errores que no se arreglan solos (saldo, clave, permisos). */
  blocking: boolean;
}

// En globalThis porque Next carga este módulo por separado para las rutas de API y para las
// páginas: así ambos ven el mismo registro dentro del proceso.
const store = globalThis as typeof globalThis & { __repocastProviderErrors?: Map<Provider, ProviderError> };
const last = (store.__repocastProviderErrors ??= new Map<Provider, ProviderError>());

const BLOCKING = /credit balance|billing|insufficient|quota|api[ _-]?key|unauthori[sz]ed|permission|forbidden|401|403/i;

function short(message: string) {
  // Del JSON de error de la API, solo el mensaje legible.
  const inner = message.match(/"message":"([^"]+)"/)?.[1];
  return (inner ?? message).slice(0, 300);
}

export function recordProviderError(provider: Provider, err: unknown) {
  const message = short(err instanceof Error ? err.message : String(err));
  last.set(provider, { provider, message, at: new Date().toISOString(), blocking: BLOCKING.test(message) });
}

/** Una llamada que sale bien borra el error anterior de ese proveedor. */
export function recordProviderOk(provider: Provider) {
  last.delete(provider);
}

/** Errores de las últimas 24 horas. */
export function providerErrors(): ProviderError[] {
  const since = Date.now() - 86_400_000;
  return [...last.values()].filter((e) => new Date(e.at).getTime() >= since);
}

/** ¿A qué proveedor culpar de un error del pipeline? */
export function providerOf(err: unknown): Provider | null {
  const text = `${err instanceof Error ? `${err.constructor.name} ${err.message}` : String(err)}`;
  if (/anthropic|claude|credit balance|invalid_request_error|overloaded_error|BadRequestError|APIError/i.test(text)) return 'claude';
  if (/gemini|googleapis|TtsQuotaError|voz|voces/i.test(text)) return 'gemini';
  if (/GitHubError|github/i.test(text)) return 'github';
  return null;
}

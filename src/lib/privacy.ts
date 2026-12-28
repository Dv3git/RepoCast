/**
 * Enmascara un email para quien solo puede consultar el panel (rol auditor):
 * "francisco.campos@gmail.com" → "fr•••••••••••@g••••.com".
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '•••';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : '';
  const keep = local.length <= 2 ? 1 : 2;
  return `${local.slice(0, keep)}${'•'.repeat(Math.max(1, local.length - keep))}@${host.slice(0, 1)}${'•'.repeat(Math.max(1, host.length - 1))}${tld}`;
}

/** Los emails de las cuentas del propio proyecto (demo, administración) se enseñan siempre. */
export function isProjectAccount(email: string) {
  return /@repocast\.app$/i.test(email);
}

export function displayEmail(email: string, canSeeEmails: boolean) {
  return canSeeEmails || isProjectAccount(email) ? email : maskEmail(email);
}

/** Enmascara los emails que aparezcan dentro de un texto libre (resúmenes de auditoría). */
export function redactEmails(text: string, canSeeEmails: boolean) {
  if (canSeeEmails) return text;
  return text.replace(/[^\s@:()«»"',]+@[^\s@:()«»"',]+\.[a-z]{2,}/gi, (m) => displayEmail(m, false));
}

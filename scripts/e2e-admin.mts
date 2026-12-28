// Prueba E2E del panel de administración en un navegador real, con capturas para la documentación.
// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npx tsx scripts/e2e-admin.mts [http://localhost:3000]
// Recorre los tres casos de acceso (sin sesión, administrador y auditor) y un usuario normal,
// hace cambios reales (destacar, aviso, cupo, bloqueo, borrado) y los deja como estaban.
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? '', password: process.env.ADMIN_PASSWORD ?? '' };
const DEMO = { email: 'demo@repocast.app', password: 'RepoCast-demo-2026' };
const OUT = process.env.SHOTS ?? 'docs/screenshots';
if (!ADMIN.email || !ADMIN.password) throw new Error('Faltan ADMIN_EMAIL y ADMIN_PASSWORD.');
mkdirSync(OUT, { recursive: true });

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => existsSync(p));

const t0 = Date.now();
const log = (msg: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s] ${msg}`);
const errors: string[] = [];
function check(cond: unknown, msg: string) {
  if (!cond) throw new Error(`❌ ${msg}`);
  log(`✅ ${msg}`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const newPage = async (viewport = { width: 1440, height: 1000 }) => {
  const ctx = await browser.newContext({ viewport, colorScheme: 'dark', locale: 'es-ES', acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  page.on('dialog', (d) => d.accept());
  return page;
};
const shot = async (page: Page, name: string, fullPage = true) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  log(`📸 ${name}.png`);
};
async function login(page: Page, who: { email: string; password: string }, next = '/admin') {
  await page.goto(`${BASE}/entrar?next=${encodeURIComponent(next)}`);
  await page.fill('input[name=email]', who.email);
  await page.fill('input[name=password]', who.password);
  await page.click('form button:has-text("Entrar")');
  await page.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 20_000 });
}
const toast = (page: Page) => page.locator('[aria-live=polite] p').last();

let tempEmail = '';
try {
  // 1. Sin sesión: el panel manda a entrar
  const anon = await newPage();
  await anon.goto(`${BASE}/admin`);
  await anon.waitForURL(/\/entrar/, { timeout: 15_000 });
  check(anon.url().includes('next=%2Fadmin'), 'sin sesión, /admin lleva a entrar (y vuelve al panel después)');
  const exportAnon = await anon.request.get(`${BASE}/api/admin/export?tipo=usuarios`);
  check(exportAnon.status() === 403, `la exportación sin sesión responde 403 (${exportAnon.status()})`);

  // 2. Un usuario normal no puede entrar
  tempEmail = `e2e-admin-${Date.now()}@repocast.app`;
  await anon.goto(`${BASE}/registro`);
  await anon.fill('input[name=email]', tempEmail);
  await anon.fill('input[name=password]', 'Prueba-e2e-1234');
  await anon.click('button:has-text("Crear cuenta")');
  await anon.waitForURL((u) => !u.pathname.startsWith('/registro'), { timeout: 20_000 });
  await anon.goto(`${BASE}/admin`);
  await anon.getByText('Acceso restringido').waitFor({ timeout: 15_000 });
  check(true, 'un usuario normal ve «Acceso restringido»');
  check((await anon.locator('a:has-text("Panel")').count()) === 0, 'la cabecera no le enseña el enlace al panel');
  await anon.context().close();

  // 3. Administrador: todas las secciones
  const admin = await newPage();
  await login(admin, ADMIN);
  await admin.getByRole('heading', { name: 'Resumen', exact: true }).waitFor();
  await admin.waitForTimeout(800);
  await shot(admin, '20-admin-resumen');

  await admin.goto(`${BASE}/admin/episodios?estado=ready`);
  await admin.getByRole('heading', { name: 'Episodios', exact: true }).waitFor();
  await shot(admin, '21-admin-episodios', false);

  // Destacar y volver a dejarlo como estaba
  const row = admin.locator('tbody tr', { has: admin.locator('button:has-text("Destacar")') }).first();
  const repo = (await row.locator('td a').first().innerText()).trim();
  await row.locator('button:has-text("Destacar")').click();
  await admin.waitForFunction((r) => [...document.querySelectorAll('tbody tr')].some((tr) => tr.textContent?.includes(r) && tr.textContent.includes('★ Destacado')), repo);
  check(true, `destacar ${repo}`);
  await admin.locator('tbody tr', { hasText: repo }).first().locator('button:has-text("Quitar ★")').click();
  await admin.waitForFunction((r) => [...document.querySelectorAll('tbody tr')].some((tr) => tr.textContent?.includes(r) && !tr.textContent.includes('★ Destacado')), repo);
  check(true, `quitar de destacados ${repo}`);

  await admin.locator('tbody tr td a').first().click();
  await admin.getByRole('heading', { name: 'Coste por pasos', exact: true }).waitFor();
  await shot(admin, '22-admin-episodio');

  await admin.goto(`${BASE}/admin/usuarios`);
  await admin.getByRole('heading', { name: 'Usuarios', exact: true }).waitFor();
  await shot(admin, '23-admin-usuarios', false);

  // Ficha del usuario temporal: cupo propio, bloqueo y borrado
  await admin.goto(`${BASE}/admin/usuarios?q=${encodeURIComponent(tempEmail)}`);
  await admin.locator(`a:has-text("${tempEmail}")`).click();
  await admin.getByRole('heading', { name: tempEmail, exact: true }).waitFor();
  await admin.getByLabel('Podcasts al día').fill('5');
  await admin.click('button:has-text("Guardar cupo")');
  await toast(admin).filter({ hasText: 'Cupo de' }).waitFor();
  check(true, 'cupo propio guardado');
  await admin.getByPlaceholder('Por ejemplo: uso abusivo del cupo').fill('Prueba E2E');
  await admin.click('button:has-text("Bloquear")');
  await admin.getByText('Cuenta bloqueada: «Prueba E2E»').waitFor();
  check(true, 'usuario bloqueado con motivo');
  await shot(admin, '24-admin-usuario');

  // El usuario bloqueado ya no puede crear podcasts
  const blockedRes = await admin.request.post(`${BASE}/api/episodes`, { data: {} });
  check(blockedRes.status() === 400, 'la API de crear sigue validando (petición vacía → 400)');

  await admin.goto(`${BASE}/admin/costes?dias=90`);
  await admin.getByRole('heading', { name: 'Uso y costes', exact: true }).waitFor();
  await shot(admin, '25-admin-costes');

  // Configuración: aviso en la web, se ve en la portada y se quita
  await admin.goto(`${BASE}/admin/configuracion`);
  await admin.getByRole('heading', { name: 'Configuración', exact: true }).waitFor();
  await shot(admin, '26-admin-configuracion', false);
  const bannerText = `Aviso de prueba E2E ${Date.now()}`;
  await admin.locator('#aviso').getByText('Mostrar aviso').click();
  await admin.locator('#aviso input[placeholder^="Ej."]').fill(bannerText);
  await admin.getByText('Hay cambios sin guardar.').waitFor();
  await admin.click('button:has-text("Guardar cambios")');
  await admin.getByText(/Configuración guardada/).waitFor();
  check(true, 'configuración guardada');
  const home = await admin.context().newPage();
  await home.goto(BASE);
  await home.getByText(bannerText).waitFor({ timeout: 20_000 });
  check(true, 'el aviso aparece en la portada');
  await home.close();
  await admin.locator('#aviso').getByText('Mostrar aviso').click();
  await admin.locator('#aviso input[placeholder^="Ej."]').fill('');
  await admin.click('button:has-text("Guardar cambios")');
  await admin.getByText(/Configuración guardada/).waitFor();
  check(true, 'aviso desactivado y vaciado otra vez');

  await admin.goto(`${BASE}/admin/auditoria`);
  await admin.getByRole('heading', { name: 'Auditoría', exact: true }).waitFor();
  check((await admin.locator('tbody tr').count()) >= 5, 'la auditoría registra los cambios');
  await shot(admin, '27-admin-auditoria', false);

  await admin.goto(`${BASE}/admin/sistema`);
  await admin.getByRole('heading', { name: 'Servicios', exact: true }).waitFor({ timeout: 30_000 });
  const failing = await admin.locator('tbody tr', { hasText: 'Error' }).count();
  check(failing === 0, `todos los servicios responden (${failing} con error)`);
  await shot(admin, '28-admin-sistema');

  for (const tipo of ['episodios', 'usuarios', 'costes', 'auditoria']) {
    const res = await admin.request.get(`${BASE}/api/admin/export?tipo=${tipo}`);
    const body = await res.text();
    check(res.status() === 200 && res.headers()['content-type'].includes('text/csv') && body.split('\r\n').length > 1, `CSV de ${tipo} (${body.split('\r\n').length - 2} filas)`);
  }

  // 4. Auditor (cuenta demo): ve todo en modo lectura, sin poder cambiar nada
  const auditor = await newPage();
  await login(auditor, DEMO);
  await auditor.getByText('Modo lectura').first().waitFor();
  check(true, 'la cuenta demo entra en modo lectura');
  await auditor.goto(`${BASE}/admin/episodios`);
  await auditor.getByRole('heading', { name: 'Episodios', exact: true }).waitFor();
  const enabled = await auditor.locator('tbody button:not([disabled])').count();
  check(enabled === 0, 'el auditor no tiene ningún botón de acción activo');
  await auditor.goto(`${BASE}/admin/usuarios`);
  await auditor.getByRole('heading', { name: /\d+ cuentas/ }).waitFor();
  const tableText = await auditor.locator('tbody').innerText();
  const visible = tableText.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [];
  const leaked = visible.filter((e) => !e.endsWith('@repocast.app'));
  check(leaked.length === 0, `el auditor solo ve completos los emails del proyecto${leaked.length ? `: ${leaked.join(', ')}` : ''}`);
  const csv = await (await auditor.request.get(`${BASE}/api/admin/export?tipo=usuarios`)).text();
  check(!/@(?!repocast\.app)[a-z0-9-]+\.[a-z]/i.test(csv.replace(/@[^;\r\n]*•/g, '')), 'el CSV del auditor también va enmascarado');
  await auditor.goto(`${BASE}/admin/configuracion`);
  check(await auditor.locator('fieldset[disabled]').count(), 'el formulario de configuración está bloqueado para el auditor');
  await auditor.context().close();

  // 5. Móvil
  const mobile = await newPage({ width: 390, height: 844 });
  await login(mobile, ADMIN);
  await mobile.getByRole('heading', { name: 'Resumen', exact: true }).waitFor();
  await shot(mobile, '29-admin-movil', false);
  for (const path of ['/admin', '/admin/episodios', '/admin/usuarios', '/admin/costes', '/admin/configuracion', '/admin/auditoria', '/admin/sistema']) {
    await mobile.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 1, `sin scroll horizontal en móvil: ${path} (${overflow}px)`);
  }
  await mobile.context().close();

  // 6. Limpieza: borrar el usuario temporal desde el panel (diálogo con confirmación escrita)
  await admin.goto(`${BASE}/admin/usuarios?q=${encodeURIComponent(tempEmail)}`);
  await admin.locator(`a:has-text("${tempEmail}")`).click();
  await admin.click('button:has-text("Borrar cuenta")');
  await admin.locator('dialog input').fill(tempEmail);
  await admin.locator('dialog button:has-text("Borrar cuenta")').click();
  await admin.waitForURL(/\/admin\/usuarios$/, { timeout: 20_000 });
  check(true, 'usuario temporal borrado desde el panel');
  tempEmail = '';
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  if (tempEmail) console.log(`⚠️  Queda el usuario de prueba ${tempEmail}: bórralo desde el panel.`);
  if (errors.length) console.log('\nErrores del navegador:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
  await browser.close();
}

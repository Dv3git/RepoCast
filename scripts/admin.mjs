// Gestiona los roles del panel de administración desde la terminal.
// El primer administrador se crea aquí (después, desde el propio panel).
//
//   npm run admin -- crear <email>            crea la cuenta (si no existe) como administrador e imprime su contraseña
//   npm run admin -- rol <email> <rol>        rol: user | auditor | admin
//   npm run admin -- lista                    cuentas con rol de administración
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const [command, email, role] = process.argv.slice(2);
const ROLES = ['user', 'auditor', 'admin'];

async function findUser(address) {
  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => u.email?.toLowerCase() === address.toLowerCase()) ?? null;
}

async function setRole(userId, value) {
  const { error } = await supabase.from('profiles').upsert({ user_id: userId, role: value }, { onConflict: 'user_id' });
  if (error) throw new Error(`${error.message} (¿has ejecutado npm run db:migrate?)`);
}

if (command === 'crear' && email) {
  let user = await findUser(email);
  if (!user) {
    // Contraseña aleatoria legible: 4 grupos de 5 caracteres.
    const password = randomBytes(15).toString('base64url').slice(0, 20).replace(/(.{5})(?!$)/g, '$1-');
    const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    user = data.user;
    console.log(`✅ Cuenta creada: ${email}\n   Contraseña: ${password}\n   Guárdala: no se vuelve a mostrar.`);
  } else {
    console.log(`ℹ️  La cuenta ${email} ya existía (su contraseña no cambia).`);
  }
  await setRole(user.id, 'admin');
  console.log(`✅ ${email} es administrador. Entra en /admin.`);
} else if (command === 'rol' && email && ROLES.includes(role)) {
  const user = await findUser(email);
  if (!user) throw new Error(`No existe la cuenta ${email}.`);
  await setRole(user.id, role);
  console.log(`✅ ${email} → ${role}`);
} else if (command === 'lista') {
  const { data, error } = await supabase.from('profiles').select('user_id, role, blocked').neq('role', 'user');
  if (error) throw error;
  const { data: users } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  for (const p of data) console.log(`${p.role.padEnd(8)} ${users.users.find((u) => u.id === p.user_id)?.email ?? p.user_id}${p.blocked ? ' (bloqueado)' : ''}`);
  if (!data.length) console.log('Nadie tiene rol de administración todavía. Usa: npm run admin -- crear <email>');
} else {
  console.log('Uso:\n  npm run admin -- crear <email>\n  npm run admin -- rol <email> <user|auditor|admin>\n  npm run admin -- lista');
  process.exitCode = 1;
}

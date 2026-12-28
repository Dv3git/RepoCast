import { createAuthClient } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  // Redirección relativa: detrás del proxy, request.url apunta a la dirección interna del contenedor.
  return new Response(null, { status: 303, headers: { Location: '/' } });
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { getSettings } from '@/lib/settings';
import { AuthForm } from '../AuthForm';

export const metadata: Metadata = { title: 'Crear cuenta' };

async function Form({ searchParams }: { searchParams: PageProps<'/registro'>['searchParams'] }) {
  const { next } = await searchParams;
  // La configuración puede cambiar en cualquier momento: se lee en cada petición.
  await connection();
  const settings = await getSettings();
  if (!settings.access.registrationOpen) {
    return (
      <div className="card w-full max-w-md p-8 text-center">
        <h1 className="text-2xl font-semibold">Registro cerrado</h1>
        <p className="mt-3 text-ink-300">Ahora mismo no se pueden crear cuentas nuevas. Puedes escuchar todos los podcasts de la galería o entrar con la cuenta demo.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/explorar" className="focus-ring rounded-xl border border-ink-700 px-4 py-2.5 text-sm hover:border-ink-600">
            Ver la galería
          </Link>
          <Link href="/entrar" className="focus-ring brand-gradient rounded-xl px-4 py-2.5 text-sm font-medium text-white">
            Entrar
          </Link>
        </div>
      </div>
    );
  }
  return <AuthForm mode="register" next={typeof next === 'string' ? next : '/nuevo'} />;
}

export default function RegisterPage({ searchParams }: PageProps<'/registro'>) {
  return (
    <div className="flex justify-center px-4 py-16">
      <Suspense fallback={<div className="card h-96 w-full max-w-md animate-pulse" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

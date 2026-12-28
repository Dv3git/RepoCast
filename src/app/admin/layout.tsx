import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminNav, AdminNavLinks } from '@/components/admin/AdminNav';
import { Toaster } from '@/components/admin/controls';
import { RoleBadge } from '@/components/admin/ui';
import { Logo } from '@/components/Logo';
import { getStaff } from '@/lib/profiles';

export const metadata: Metadata = {
  title: { default: 'Panel de administración', template: '%s · Panel · RepoCast' },
  robots: { index: false, follow: false },
};

async function WhoAmI() {
  const staff = await getStaff();
  if (!staff || staff === 'forbidden') return null;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden truncate text-ink-400 sm:inline">{staff.email}</span>
      <RoleBadge role={staff.role} />
    </div>
  );
}

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-800/80 bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="focus-ring rounded-lg" aria-label="Panel de administración de RepoCast">
              <Logo />
            </Link>
            <span className="hidden rounded-md border border-ink-700 px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-ink-300 uppercase sm:inline">Panel</span>
          </div>
          <div className="flex items-center gap-3">
            <Suspense fallback={null}>
              <WhoAmI />
            </Suspense>
            <Link href="/" className="focus-ring rounded-lg px-2 py-1.5 text-sm whitespace-nowrap text-ink-400 hover:text-white">
              <span className="hidden sm:inline">Ir a la web</span>
              <span className="sm:hidden">Web</span> ↗
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[200px_1fr]">
        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <Suspense fallback={<AdminNavLinks path={null} />}>
            <AdminNav />
          </Suspense>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}

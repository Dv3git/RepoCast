import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AuditList } from '@/components/admin/AuditList';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { ActionButton, BlockControl, NoteForm, QuotaForm, RoleSelect, TypeToConfirm } from '@/components/admin/controls';
import { EmptyState, Facts, PageHeader, ReadOnlyNotice, RoleBadge, Section, StatCard, StatusBadge, Table, Td, Badge } from '@/components/admin/ui';
import { deleteUserAdmin, resetUserUsageToday, setUserBlocked, setUserNote, setUserQuota, setUserRole } from '@/lib/admin/actions';
import { getUserAdmin } from '@/lib/admin/data';
import { formatUsd } from '@/lib/costs';
import { formatDate, formatDateTime, formatRelative } from '@/lib/format';
import { ROLES } from '@/lib/profiles';
import { displayEmail } from '@/lib/privacy';
import { getSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Usuario' };

async function Detail({ params }: { params: PageProps<'/admin/usuarios/[id]'>['params'] }) {
  const { id } = await params;
  return (
    <StaffGate path={`/admin/usuarios/${id}`}>
      {async (staff) => {
        if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
        const [u, settings] = await Promise.all([getUserAdmin(id), getSettings()]);
        if (!u) notFound();
        const self = u.id === staff.id;
        const email = displayEmail(u.email, staff.canEdit);
        const epLimit = u.profile.episodesPerDay ?? settings.limits.episodesPerUserPerDay;
        const chatLimit = u.profile.chatPerDay ?? settings.limits.chatPerUserPerDay;
        return (
          <div className="space-y-6">
            <Link href="/admin/usuarios" className="text-sm text-ink-400 hover:text-white">
              ← Usuarios
            </Link>
            <PageHeader title={email} description={<span className="inline-flex items-center gap-2">
              <RoleBadge role={u.profile.role} /> {u.profile.blocked ? <Badge color="red">Bloqueado</Badge> : <Badge color="green">Activo</Badge>}
              {self && <span className="text-brand-400">Es tu cuenta</span>}
            </span>} />
            {!staff.canEdit && <ReadOnlyNotice />}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Podcasts" value={u.episodes} hint="creados en total" />
              <StatCard label="Hoy" value={`${u.episodesToday}/${epLimit}`} hint={`podcasts · ${u.chatsToday}/${chatLimit} preguntas`} tone={u.episodesToday >= epLimit ? 'warn' : 'neutral'} />
              <StatCard label="Chat (30 días)" value={u.chats30d} hint="preguntas" />
              <StatCard label="Gasto (30 días)" value={formatUsd(u.cost30d)} hint="podcasts y chat" />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section title="Cuenta">
                <Facts
                  items={[
                    ['Email', email],
                    ['Id', <code key="id" className="font-mono text-xs break-all">{u.id}</code>],
                    ['Alta', formatDateTime(u.createdAt)],
                    ['Último acceso', u.lastSignInAt ? `${formatDateTime(u.lastSignInAt)} (${formatRelative(u.lastSignInAt)})` : 'Nunca'],
                    ['Rol', ROLES[u.profile.role].description],
                    ['Bloqueo', u.profile.blocked ? `Desde ${u.profile.blockedAt ? formatDate(u.profile.blockedAt) : '—'}${u.profile.blockedReason ? `: ${u.profile.blockedReason}` : ''}` : 'No'],
                  ]}
                />
              </Section>
              <Section title="Permisos">
                <div className="space-y-5">
                  <RoleSelect
                    canEdit={staff.canEdit}
                    current={u.profile.role}
                    action={setUserRole.bind(null, u.id)}
                    disabledReason={self ? 'No puedes cambiar tu propio rol.' : undefined}
                  />
                  <div className="border-t border-ink-800 pt-4">
                    <p className="mb-2 text-sm font-medium">Bloqueo</p>
                    <BlockControl
                      canEdit={staff.canEdit}
                      blocked={u.profile.blocked}
                      reason={u.profile.blockedReason}
                      action={setUserBlocked.bind(null, u.id)}
                      disabledReason={self ? 'No puedes bloquear tu propia cuenta.' : undefined}
                    />
                  </div>
                </div>
              </Section>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section title="Cupo diario" description={`Vacío = el general (${settings.limits.episodesPerUserPerDay} podcasts y ${settings.limits.chatPerUserPerDay} preguntas).`}>
                <QuotaForm
                  canEdit={staff.canEdit}
                  action={setUserQuota.bind(null, u.id)}
                  episodes={u.profile.episodesPerDay}
                  chat={u.profile.chatPerDay}
                  defaults={{ episodes: settings.limits.episodesPerUserPerDay, chat: settings.limits.chatPerUserPerDay }}
                />
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink-800 pt-4">
                  <p className="text-sm text-ink-300">Liberar el cupo de hoy (los costes ya gastados se conservan en los informes).</p>
                  <ActionButton canEdit={staff.canEdit} action={resetUserUsageToday.bind(null, u.id)} confirm="¿Reiniciar el cupo de hoy de este usuario?">
                    Reiniciar hoy
                  </ActionButton>
                </div>
              </Section>
              <Section title="Nota interna">
                <NoteForm canEdit={staff.canEdit} action={setUserNote.bind(null, u.id)} note={staff.canEdit ? u.profile.note : u.profile.note ? '(nota oculta en modo lectura)' : null} />
              </Section>
            </div>

            <Section title={`Podcasts (${u.episodes})`}>
              {u.recentEpisodes.length ? (
                <Table head={['Repositorio', 'Estado', 'Creado', 'Coste']} minWidth={560}>
                  {u.recentEpisodes.map((e) => (
                    <tr key={e.id}>
                      <Td>
                        <Link href={`/admin/episodios/${e.id}`} className="hover:underline">
                          {e.repo}
                        </Link>
                      </Td>
                      <Td>
                        <StatusBadge status={e.status} />
                      </Td>
                      <Td className="text-xs text-ink-300">{formatDateTime(e.createdAt)}</Td>
                      <Td className="tabular-nums text-ink-300">{e.cost ? formatUsd(e.cost) : '—'}</Td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <EmptyState>No ha creado ningún podcast.</EmptyState>
              )}
            </Section>

            <Section title="Historial en el panel">
              <AuditList rows={u.audit} canSeeEmails={staff.canEdit} compact />
            </Section>

            {!self && (
              <Section title="Zona de peligro" description="Borra la cuenta, su perfil, sus notas y su historial de uso. Sus podcasts se conservan sin autor, porque son públicos y otros los escuchan.">
                <TypeToConfirm
                  canEdit={staff.canEdit}
                  action={deleteUserAdmin.bind(null, u.id)}
                  expected={staff.canEdit ? u.email : '—'}
                  title="Borrar cuenta"
                  description={<p>Vas a borrar la cuenta <strong>{email}</strong>. No se puede deshacer.</p>}
                  buttonLabel="Borrar cuenta"
                  onDone="/admin/usuarios"
                />
              </Section>
            )}
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function UserAdminPage({ params }: PageProps<'/admin/usuarios/[id]'>) {
  return (
    <Suspense fallback={<AdminSkeleton rows={2} />}>
      <Detail params={params} />
    </Suspense>
  );
}

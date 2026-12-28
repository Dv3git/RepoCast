import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminSkeleton, StaffGate } from '@/components/admin/Gate';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { PageHeader, ReadOnlyNotice } from '@/components/admin/ui';
import { resetSettingsAction, saveSettingsAction } from '@/lib/admin/actions';
import { getAuthUser } from '@/lib/admin/data';
import { formatDateTime } from '@/lib/format';
import { displayEmail } from '@/lib/privacy';
import { getSettings, getSettingsMeta } from '@/lib/settings';

export const metadata: Metadata = { title: 'Configuración' };

async function Settings() {
  return (
    <StaffGate path="/admin/configuracion">
      {async (staff) => {
        const [settings, meta] = await Promise.all([getSettings(), getSettingsMeta()]);
        const by = meta.updatedBy ? await getAuthUser(meta.updatedBy) : null;
        return (
          <div className="space-y-6">
            <PageHeader
              title="Configuración"
              description={
                meta.updatedAt
                  ? `Último cambio: ${formatDateTime(meta.updatedAt)}${by ? ` por ${displayEmail(by.email, staff.canEdit)}` : ''}. Los cambios se aplican al momento y quedan en la auditoría.`
                  : 'Todavía con los valores de fábrica. Los cambios se aplican al momento y quedan en la auditoría.'
              }
            />
            {!staff.canEdit && <ReadOnlyNotice />}
            <SettingsForm initial={settings} canEdit={staff.canEdit} save={saveSettingsAction} reset={resetSettingsAction} />
          </div>
        );
      }}
    </StaffGate>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Settings />
    </Suspense>
  );
}

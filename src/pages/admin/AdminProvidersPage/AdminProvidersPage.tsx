import { AdminPendingBusinesses } from '@/components/AdminPendingBusinesses';
import { AdminProvidersManager } from '@/components/AdminProvidersManager';
import { AdminShell } from '@/components/AdminShell';
import { PageHeader } from '@/components/PageHeader';

export default function AdminProvidersPage() {
  return (
    <AdminShell>
      <PageHeader
        title="Providers"
        subtitle="Approve new businesses before customers can see them. Block a provider (or one business) if payments are late or customers complain, or turn Cash on Delivery off for a business."
      />
      <AdminPendingBusinesses />
      <AdminProvidersManager />
    </AdminShell>
  );
}

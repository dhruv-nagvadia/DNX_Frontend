import { CheckCircle2, Clock, Mail, MapPin, Phone, Store, XCircle } from 'lucide-react';

import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { FormDialog } from '@/components/FormDialog';
import { Pill } from '@/components/Pill';
import { Skeleton } from '@/components/Skeleton';
import { AdminPendingBusiness } from '@/redux/api/admin/types';
import { useAdminPendingBusinesses } from './useAdminPendingBusinesses';
// Generic field/label/form styling shared across provider/admin forms.
import formStyles from '@/components/ServicesManager/ServicesManager.module.css';
import styles from './AdminPendingBusinesses.module.css';

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const place = (b: AdminPendingBusiness) =>
  [b.addressLine, b.city, b.state, b.postalCode].filter(Boolean).join(', ');

/**
 * New businesses wait here. Customers can't see a business until an admin approves it;
 * rejecting sends it back to the owner with the reason, and they can fix it and resubmit.
 */
export function AdminPendingBusinesses() {
  const p = useAdminPendingBusinesses();
  // Nothing waiting: stay out of the way instead of showing an empty box on every visit.
  if (!p.isLoading && p.businesses.length === 0 && !p.error) return null;

  return (
    <section className={styles.card} aria-label="Businesses waiting for approval">
      <header className={styles.head}>
        <h2 className={styles.title}>
          <Clock size={18} aria-hidden="true" />
          Waiting for approval
          {!p.isLoading && <span className={styles.count}>{p.businesses.length}</span>}
        </h2>
        <p className={styles.hint}>Customers can't see a business until you approve it.</p>
      </header>

      {p.error && !p.rejecting && <AlertBanner tone="error">{p.error}</AlertBanner>}

      {p.isLoading ? (
        <div className={styles.list} aria-busy="true" aria-label="Loading businesses">
          {[0, 1].map((i) => (
            <Skeleton key={i} height={120} radius="var(--m-radius-box)" />
          ))}
        </div>
      ) : (
        <ul className={styles.list}>
          {p.businesses.map((b) => (
            <li key={b.id} className={styles.item}>
              {b.images[0] ? (
                <img className={styles.photo} src={b.images[0]} alt="" loading="lazy" />
              ) : (
                <span className={styles.photoEmpty} aria-hidden="true">
                  <Store size={26} strokeWidth={1.6} />
                </span>
              )}

              <div className={styles.body}>
                <div className={styles.nameRow}>
                  <h3 className={styles.name}>{b.businessName}</h3>
                  <Pill tone="yellow">Submitted {dateFmt.format(new Date(b.createdAt))}</Pill>
                </div>
                <p className={styles.category}>
                  {[b.category?.name, b.subcategory?.name].filter(Boolean).join(' › ') || 'No category'}
                </p>
                {b.description && <p className={styles.description}>{b.description}</p>}

                <ul className={styles.facts}>
                  <li>
                    <MapPin size={14} aria-hidden="true" />
                    {place(b) || 'No address'}
                  </li>
                  <li>
                    <Phone size={14} aria-hidden="true" />
                    {b.phone ?? 'No phone'}
                  </li>
                  <li>
                    <Mail size={14} aria-hidden="true" />
                    {b.user.fullName} · {b.user.email}
                  </li>
                </ul>

                <div className={styles.chips}>
                  <Pill tone={b.hoursSet ? 'green' : 'orange'}>
                    {b.hoursSet ? 'Opening hours set' : 'No opening hours yet'}
                  </Pill>
                  <Pill tone="grey">
                    {b.serviceCount} service{b.serviceCount === 1 ? '' : 's'}
                  </Pill>
                </div>
              </div>

              <div className={styles.actions}>
                <Button
                  iconLeft={<CheckCircle2 size={16} aria-hidden="true" />}
                  loading={p.busy === b.id}
                  loadingText="Approving…"
                  disabled={p.busy !== null}
                  onClick={() => void p.approveBusiness(b)}
                >
                  Approve
                </Button>
                <Button
                  variant="danger"
                  iconLeft={<XCircle size={16} aria-hidden="true" />}
                  disabled={p.busy !== null}
                  onClick={() => p.openReject(b)}
                >
                  Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <FormDialog
        open={!!p.rejecting}
        size="sm"
        tone="danger"
        title={`Send “${p.rejecting?.businessName ?? ''}” back?`}
        onClose={p.closeReject}
        onSubmit={(e) => {
          e.preventDefault();
          void p.confirmReject();
        }}
        error={p.error}
        submitLabel="Send back to owner"
        submitting={p.busy === 'dialog'}
        submittingLabel="Sending…"
        initialFocus="firstField"
      >
        <p className={styles.warn}>
          The owner is notified with your reason, and can fix it and submit again. It stays hidden from customers
          meanwhile.
        </p>
        <div className={formStyles.field}>
          <label className={formStyles.label} htmlFor="rejectReason">
            What should they fix? <span className={formStyles.optional}>(required — the owner will read this)</span>
          </label>
          <textarea
            id="rejectReason"
            className={formStyles.textarea}
            placeholder="e.g. Please add a clear photo of your shop and a correct phone number."
            value={p.reason}
            onChange={(e) => p.setReason(e.target.value)}
            maxLength={300}
          />
        </div>
      </FormDialog>
    </section>
  );
}

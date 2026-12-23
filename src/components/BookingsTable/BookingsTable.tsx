import { ReactNode } from 'react';
import { Phone } from 'lucide-react';

import { Badge } from '@/components/Badge';
import { BadgeTone } from '@/components/Badge/types';
import { BookingStatus, DashboardBooking, ProviderBooking } from '@/redux/api/provider/types';

import styles from './BookingsTable.module.css';

const dateFmt = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

function money(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
      maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
    }).format(minor / 100);
  } catch {
    return `${Math.round(minor / 100)}`;
  }
}

const STATUS: Record<BookingStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  CONFIRMED: { label: 'Confirmed', tone: 'accent' },
  IN_PROGRESS: { label: 'In progress', tone: 'brand' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  NO_SHOW: { label: 'No-show', tone: 'neutral' },
};

/** Real payment state (Razorpay), including method (online / cash / partial). */
function payment(b: ProviderBooking): { label: string; tone: BadgeTone } {
  const cash = b.paymentMethod === 'CASH';
  switch (b.paymentStatus) {
    case 'PAID':
      return { label: cash ? 'Paid (cash)' : 'Paid', tone: 'success' };
    case 'PARTIAL':
      return { label: 'Part-paid', tone: 'accent' };
    case 'REFUNDED':
      return { label: 'Refunded', tone: 'neutral' };
    case 'FAILED':
      return { label: 'Failed', tone: 'warning' };
    default:
      return { label: cash ? 'Cash' : 'Pending', tone: 'warning' };
  }
}

interface BookingsTableProps {
  bookings: ProviderBooking[];
  /** Trailing badge column: status, payment state, or both stacked. */
  variant?: 'status' | 'payment' | 'both';
  /** Optional actions column (e.g. confirm/complete/cancel buttons). */
  renderActions?: (booking: ProviderBooking) => ReactNode;
  /** Shows a Business column — for cross-business lists (e.g. the global
   * Bookings & Orders page) where rows aren't already scoped to one business. */
  showBusiness?: boolean;
}

/** Shared table used by the Bookings tab and the Overview appointments panel. */
export function BookingsTable({
  bookings,
  variant = 'status',
  renderActions,
  showBusiness,
}: BookingsTableProps) {
  const trailingLabel =
    variant === 'payment' ? 'Payment' : variant === 'both' ? 'Status & payment' : 'Status';
  const rowClass = [
    styles.row,
    renderActions ? styles.withActions : '',
    showBusiness ? styles.withBusiness : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.table}>
      <div className={`${rowClass} ${styles.head}`} aria-hidden="true">
        <span>When</span>
        <span>Customer</span>
        {showBusiness && <span>Business</span>}
        <span>Contact</span>
        <span className={styles.colService}>Service</span>
        <span className={`${styles.right} ${styles.colAmount}`}>Amount</span>
        <span className={styles.right}>{trailingLabel}</span>
        {renderActions && <span className={styles.right}>Actions</span>}
      </div>

      {bookings.map((b) => {
        const start = new Date(b.startTime);
        const statusBadge = STATUS[b.status];
        const payBadge = payment(b);
        const badge = variant === 'payment' ? payBadge : statusBadge;
        const businessName = (b as DashboardBooking).provider?.businessName;
        return (
          <div className={rowClass} key={b.id}>
            <span className={styles.when} data-label="When">
              <span className={styles.day}>{dateFmt.format(start)}</span>
              <span className={styles.time}>{timeFmt.format(start)}</span>
            </span>
            <span className={styles.customer} data-label="Customer">
              {b.user.fullName}
            </span>
            {showBusiness && (
              <span className={styles.business} data-label="Business">
                {businessName}
              </span>
            )}
            <span className={styles.contact} data-label="Contact">
              {b.user.phone ? (
                <a className={styles.phone} href={`tel:${b.user.phone}`}>
                  <Phone size={13} aria-hidden="true" />
                  {b.user.phone}
                </a>
              ) : (
                <span className={styles.muted}>—</span>
              )}
            </span>
            <span className={`${styles.service} ${styles.colService}`} data-label="Service">
              {b.service.name}
            </span>
            <span className={`${styles.amount} ${styles.right} ${styles.colAmount}`} data-label="Amount">
              {money(b.amountMinor, b.currency)}
            </span>
            <span className={`${styles.trailing} ${styles.right}`} data-label={trailingLabel}>
              {variant === 'both' ? (
                <span className={styles.stack}>
                  <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                  <Badge tone={payBadge.tone}>{payBadge.label}</Badge>
                </span>
              ) : (
                <Badge tone={badge.tone}>{badge.label}</Badge>
              )}
            </span>
            {renderActions && (
              <span className={`${styles.actions} ${styles.right}`} data-label="Actions">
                {renderActions(b)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

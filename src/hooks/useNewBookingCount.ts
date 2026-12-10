import { useGetAllMyBookingsQuery } from '@/redux/api/provider/providerApi';

const POLL_MS = 30_000;

/**
 * How many bookings are waiting for the provider to confirm (status PENDING and
 * not already over). Shares the all-bookings query with the dashboard/bookings
 * pages (RTK dedupes it) and re-checks every 30s, so a new booking shows up in
 * the sidebar badge without a refresh. Confirming/declining one invalidates
 * that query, which drops the badge straight away.
 */
export function useNewBookingCount(): number {
  const { data } = useGetAllMyBookingsQuery(undefined, {
    pollingInterval: POLL_MS,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });
  const now = Date.now();
  return (data ?? []).filter((b) => b.status === 'PENDING' && new Date(b.endTime).getTime() > now)
    .length;
}

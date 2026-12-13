import { useState } from 'react';
import {
  useApproveBusinessMutation,
  useGetPendingBusinessesQuery,
  useRejectBusinessMutation,
} from '@/redux/api/admin/adminApi';
import { AdminPendingBusiness } from '@/redux/api/admin/types';
import { apiErrorMessage } from '@/utils/apiError';

/** The queue of new businesses waiting for an admin: approve straight away, or reject with a reason. */
export function useAdminPendingBusinesses() {
  const { data, isLoading } = useGetPendingBusinessesQuery(undefined, { refetchOnMountOrArgChange: true });
  const [approve] = useApproveBusinessMutation();
  const [reject] = useRejectBusinessMutation();

  // The business being rejected (its dialog is open) and the reason typed so far.
  const [rejecting, setRejecting] = useState<AdminPendingBusiness | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Which business is mid-request, so only its buttons show progress.
  const [busy, setBusy] = useState<string | null>(null);

  const approveBusiness = async (business: AdminPendingBusiness) => {
    setBusy(business.id);
    setError(null);
    try {
      await approve(business.id).unwrap();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not approve this business. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const openReject = (business: AdminPendingBusiness) => {
    setRejecting(business);
    setReason('');
    setError(null);
  };

  const confirmReject = async () => {
    if (!rejecting) return;
    const text = reason.trim();
    if (text.length < 5) {
      setError('Tell the owner what to fix (at least 5 characters).');
      return;
    }
    setBusy('dialog');
    setError(null);
    try {
      await reject({ businessId: rejecting.id, reason: text }).unwrap();
      setRejecting(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send this business back. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  return {
    businesses: data ?? [],
    isLoading,
    error,
    busy,
    rejecting,
    reason,
    setReason,
    approveBusiness,
    openReject,
    closeReject: () => setRejecting(null),
    confirmReject,
  };
}

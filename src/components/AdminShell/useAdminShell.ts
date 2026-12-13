import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { useGetPendingBusinessesQuery } from '@/redux/api/admin/adminApi';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { clearCurrentUser } from '@/redux/slices/userSlice';
import { resetAllApiCaches } from '@/redux/resetApiCaches';
import { tokenStorage } from '@/utils/tokenStorage';

/** Account + logout for the admin shell sidebar. */
export function useAdminShell() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.user.currentUser);
  // New businesses waiting for approval — shown as a badge on the Providers menu item.
  const { data: pending } = useGetPendingBusinessesQuery(undefined, { pollingInterval: 60_000 });
  const pendingBusinesses = pending?.length ?? 0;

  const logout = useCallback(() => {
    tokenStorage.clear();
    dispatch(clearCurrentUser());
    resetAllApiCaches(dispatch);
    navigate('/admin/login', { replace: true });
  }, [dispatch, navigate]);

  return { user, logout, pendingBusinesses };
}

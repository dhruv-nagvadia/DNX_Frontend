import { useCallback, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  useDeleteBusinessMutation,
  useGetMyBusinessQuery,
  useResubmitBusinessMutation,
  useSetBusinessImagesMutation,
  useUploadBusinessImagesMutation,
} from '@/redux/api/provider/providerApi';
import { useConfirm } from '@/components/ConfirmDialog';
import { apiErrorMessage } from '@/utils/apiError';
import { isRasterImage, IMAGE_REJECT_MSG } from '@/utils/imageValidation';
import { shrinkImage } from '@/utils/shrinkImage';

export type BusinessTab =
  | 'overview'
  | 'services'
  | 'products'
  | 'stock'
  | 'coupons'
  | 'bookings'
  | 'photos'
  | 'hours'
  | 'calendar';

/** Most photos a business can have (the server enforces the same cap). */
export const MAX_BUSINESS_IMAGES = 12;

/** Loads one owned business and exposes image-upload + navigation actions. */
export function useBusinessDetail() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const location = useLocation();
  const { id = '' } = useParams<{ id: string }>();

  const { data: business, isLoading, error } = useGetMyBusinessQuery(id, { skip: !id });
  const [uploadImages, { isLoading: uploading }] = useUploadBusinessImagesMutation();
  const [setImages, { isLoading: savingImages }] = useSetBusinessImagesMutation();
  const [deleteBusiness, { isLoading: deleting }] = useDeleteBusinessMutation();
  const [resubmitBusiness, { isLoading: resubmitting }] = useResubmitBusinessMutation();
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  // Allow deep-linking to a specific tab (e.g. dashboard → an order opens Orders).
  const initialTab = (location.state as { tab?: BusinessTab } | null)?.tab ?? 'overview';
  const [activeTab, setActiveTab] = useState<BusinessTab>(initialTab);
  // A specific booking to open on the Bookings tab (dashboard → "Needs your attention").
  const focusBookingId = (location.state as { bookingId?: string } | null)?.bookingId;

  const notFound = !!error && (error as { status?: number }).status === 404;
  // Any other load failure (e.g. server down / not restarted after a schema change).
  const loadFailed = !!error && !notFound;

  const addImages = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0 || !id) return;
      const files = Array.from(fileList).filter(isRasterImage);
      if (files.length !== fileList.length) {
        await confirm({
          title: 'Unsupported image',
          message: IMAGE_REJECT_MSG,
          confirmText: 'OK',
          tone: 'warning',
          hideCancel: true,
        });
      }
      if (files.length === 0) return;
      // Same 12-photo cap the server enforces — say so before uploading anything.
      const room = MAX_BUSINESS_IMAGES - (business?.images.length ?? 0);
      if (files.length > room) {
        await confirm({
          title: 'Too many photos',
          message:
            room > 0
              ? `You can add ${room} more photo${room === 1 ? '' : 's'} (up to ${MAX_BUSINESS_IMAGES} in total).`
              : `This business already has the maximum of ${MAX_BUSINESS_IMAGES} photos. Remove one to add another.`,
          confirmText: 'OK',
          tone: 'warning',
          hideCancel: true,
        });
        return;
      }
      try {
        // The server accepts at most 8 files per request — upload in batches.
        for (let i = 0; i < files.length; i += 8) {
          const fd = new FormData();
          const batch = await Promise.all(files.slice(i, i + 8).map(shrinkImage));
          batch.forEach((file) => fd.append('images', file));
          await uploadImages({ id, formData: fd }).unwrap();
        }
      } catch {
        // surfaced via mutation state; keep UI resilient
      }
    },
    [id, uploadImages, business, confirm],
  );

  // Move a photo to the front so it becomes the cover.
  const setCover = useCallback(
    async (url: string) => {
      if (!id || !business) return;
      const images = [url, ...business.images.filter((u) => u !== url)];
      try {
        await setImages({ id, images }).unwrap();
      } catch {
        // surfaced via mutation state
      }
    },
    [id, business, setImages],
  );

  // Save a new photo order (first = cover) — drag-to-reorder in the gallery.
  const reorderImages = useCallback(
    async (images: string[]) => {
      if (!id || !business) return;
      try {
        await setImages({ id, images }).unwrap();
      } catch {
        // surfaced via mutation state
      }
    },
    [id, business, setImages],
  );

  // Drop a photo from the gallery.
  const removeImage = useCallback(
    async (url: string) => {
      if (!id || !business) return;
      const images = business.images.filter((u) => u !== url);
      try {
        await setImages({ id, images }).unwrap();
      } catch {
        // surfaced via mutation state
      }
    },
    [id, business, setImages],
  );

  // Permanently delete this business, then return to the list.
  const remove = useCallback(async () => {
    if (!id) return;
    try {
      await deleteBusiness(id).unwrap();
      navigate('/businesses', { replace: true });
    } catch {
      // surfaced via mutation state
    }
  }, [id, deleteBusiness, navigate]);

  /** After a rejection: the owner has fixed what was asked and sends the business back for review. */
  const resubmit = useCallback(async () => {
    if (!id) return;
    setResubmitError(null);
    try {
      await resubmitBusiness(id).unwrap();
    } catch (err) {
      setResubmitError(apiErrorMessage(err, 'Could not resubmit. Please try again.'));
    }
  }, [id, resubmitBusiness]);

  return {
    business,
    focusBookingId,
    isLoading,
    notFound,
    loadFailed,
    uploading,
    savingImages,
    deleting,
    activeTab,
    setActiveTab,
    addImages,
    setCover,
    removeImage,
    reorderImages,
    remove,
    resubmit,
    resubmitting,
    resubmitError,
    goToEdit: () => navigate(`/businesses/${id}/edit`),
    goToReviews: () => navigate(`/businesses/${id}/reviews`),
  };
}

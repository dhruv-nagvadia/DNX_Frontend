import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useGetCategoriesQuery } from '@/redux/api/category/categoryApi';
import {
  useCreateProviderMutation,
  useGetMyBusinessQuery,
  useUpdateBusinessMutation,
  useUploadBusinessImagesMutation,
} from '@/redux/api/provider/providerApi';

import { isRasterImage, IMAGE_REJECT_MSG } from '@/utils/imageValidation';
import { lookupPincode, reverseGeocode, type PlaceResult } from '@/utils/geoLookup';
import type { Provider } from '@/redux/api/provider/types';
import { BusinessForm, BusinessFormErrors, BusinessStepId, PickedImage } from './types';
import { STEP_FIELDS, validateBusiness } from './validation';
import { shrinkImage } from '@/utils/shrinkImage';

const PIN_RE = /^\d{6}$/;

const EMPTY: BusinessForm = {
  type: 'SERVICE',
  categoryId: '',
  subcategoryId: '',
  businessName: '',
  phone: '',
  email: '',
  description: '',
  addressLine: '',
  city: '',
  state: '',
  postalCode: '',
  latitude: '',
  longitude: '',
  depositPercent: '',
  codEnabled: true,
  partialPayEnabled: true,
};

// Matches the backend's per-business cap; one upload request takes at most 8
// files, so a larger pick is sent in batches.
const MAX_IMAGES = 12;
const UPLOAD_BATCH = 8;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** A new step starts at the top of the page. */
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
}

// Photos are added while creating; an existing business manages them on its detail page.
const CREATE_STEPS: BusinessStepId[] = ['type', 'details', 'payments', 'photos', 'location'];
const EDIT_STEPS: BusinessStepId[] = ['type', 'details', 'payments', 'location'];

/** Shared create/edit logic. Edit mode is active when a route :id is present. */
export function useBusinessForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;

  const { data: allCategories = [], isLoading: categoriesLoading } = useGetCategoriesQuery();
  const { data: existing, isLoading: loadingExisting } = useGetMyBusinessQuery(id as string, {
    skip: !isEdit,
  });

  const [createProvider, { isLoading: creating }] = useCreateProviderMutation();
  const [updateBusiness, { isLoading: updating }] = useUpdateBusinessMutation();
  const [uploadImages, { isLoading: uploading }] = useUploadBusinessImagesMutation();

  const [form, setForm] = useState<BusinessForm>(EMPTY);
  const [images, setImages] = useState<PickedImage[]>([]);
  const stepIds = isEdit ? EDIT_STEPS : CREATE_STEPS;
  const [step, setStep] = useState(0);
  // The furthest step reached — when creating, you can go back to these but not skip ahead.
  const [furthest, setFurthest] = useState(0);
  const [errors, setErrors] = useState<BusinessFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [resolvingPincode, setResolvingPincode] = useState(false);
  // Only auto-fill city/state from a typed PIN — never on the initial edit-mode
  // hydration, so we don't clobber a business's already-saved city/state.
  const pincodeEditedByUser = useRef(false);
  // Set by the edit-mode "Save now" shortcut so it saves from any step.
  const saveNowRef = useRef(false);
  // City/state as resolved from the typed PIN (null = no successful lookup).
  const [pinLookup, setPinLookup] = useState<{ city: string; state: string } | null>(null);
  const [pinLookupFailed, setPinLookupFailed] = useState(false);
  // Which of city/state currently hold an auto-filled value (cleared once edited by hand).
  const [autoFilled, setAutoFilled] = useState({ city: false, state: false });
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Create only: the business just created — switches the page to its "done" screen.
  const [created, setCreated] = useState<Provider | null>(null);
  const [photoUploadFailed, setPhotoUploadFailed] = useState(false);

  // Prefill when editing.
  useEffect(() => {
    if (existing) {
      setForm({
        type: existing.type ?? 'SERVICE',
        categoryId: existing.category.id,
        subcategoryId: existing.subcategory?.id ?? '',
        businessName: existing.businessName,
        phone: existing.phone,
        email: existing.email ?? '',
        description: existing.description ?? '',
        addressLine: existing.addressLine ?? '',
        city: existing.city ?? '',
        state: existing.state ?? '',
        postalCode: existing.postalCode ?? '',
        latitude: existing.latitude != null ? String(existing.latitude) : '',
        longitude: existing.longitude != null ? String(existing.longitude) : '',
        depositPercent: existing.depositPercent ? String(existing.depositPercent) : '',
        codEnabled: existing.codEnabled ?? true,
        partialPayEnabled: existing.partialPayEnabled ?? true,
      });
    }
  }, [existing]);

  // Revoke object URLs on unmount.
  useEffect(() => {
    return () => images.forEach((img) => URL.revokeObjectURL(img.preview));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switching mode clears the category (service and store categories differ).
  const selectType = useCallback((type: 'SERVICE' | 'STORE') => {
    setForm((prev) =>
      prev.type === type ? prev : { ...prev, type, categoryId: '', subcategoryId: '' },
    );
  }, []);

  const selectCategory = useCallback((categoryId: string) => {
    // Changing the category clears the previously selected business type.
    setForm((prev) => ({ ...prev, categoryId, subcategoryId: '' }));
    setErrors((prev) => ({ ...prev, categoryId: undefined }));
  }, []);

  const selectSubcategory = useCallback((subcategoryId: string) => {
    setForm((prev) => ({ ...prev, subcategoryId }));
    setErrors((prev) => ({ ...prev, subcategoryId: undefined }));
  }, []);

  // Only show categories that match the chosen mode (service vs store).
  const categories = allCategories.filter((c) => (c.type ?? 'SERVICE') === form.type);

  // Business types available for the currently selected category.
  const subcategories = allCategories.find((c) => c.id === form.categoryId)?.subcategories ?? [];

  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'postalCode') {
      pincodeEditedByUser.current = true;
      setPinLookup(null);
      setPinLookupFailed(false);
    }
    if (name === 'city' || name === 'state') setAutoFilled((prev) => ({ ...prev, [name]: false }));
    setForm((prev) => ({ ...prev, [name]: value }));
    // A message about a field goes away as soon as it's edited, not only on the next submit.
    setErrors((prev) => (prev[name as keyof BusinessForm] ? { ...prev, [name]: undefined } : prev));
  }, []);

  const toggleCodEnabled = useCallback(() => {
    setForm((prev) => ({ ...prev, codEnabled: !prev.codEnabled }));
  }, []);

  const togglePartialPayEnabled = useCallback(() => {
    setForm((prev) => ({ ...prev, partialPayEnabled: !prev.partialPayEnabled }));
  }, []);

  // Debounced PIN → city/state autofill (India Post), only for pincodes the
  // provider actually typed — the resolved city/state can still be edited.
  useEffect(() => {
    if (!pincodeEditedByUser.current) return;
    const pincode = form.postalCode.trim();
    if (!PIN_RE.test(pincode)) {
      setResolvingPincode(false);
      return;
    }
    let cancelled = false;
    setResolvingPincode(true);
    const timer = setTimeout(async () => {
      const result = await lookupPincode(pincode);
      if (!cancelled) {
        if (result) {
          setForm((prev) => ({ ...prev, city: result.city, state: result.state }));
          setPinLookup({ city: result.city, state: result.state });
          setAutoFilled({ city: !!result.city, state: !!result.state });
        } else {
          setPinLookupFailed(true);
        }
        setResolvingPincode(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.postalCode]);

  const addImages = useCallback(
    (fileList: FileList | File[] | null) => {
      if (!fileList) return;
      const all = Array.from(fileList);
      if (all.length === 0) return;
      const raster = all.filter(isRasterImage);
      const sized = raster.filter((f) => f.size <= MAX_IMAGE_BYTES);
      const room = MAX_IMAGES - images.length;
      const accepted = sized.slice(0, Math.max(room, 0));

      const problems: string[] = [];
      if (raster.length !== all.length) problems.push(IMAGE_REJECT_MSG);
      if (sized.length !== raster.length) problems.push('Each photo must be 10 MB or smaller.');
      if (sized.length > accepted.length) {
        problems.push(
          room > 0
            ? `You can add up to ${MAX_IMAGES} photos — only the first ${room} were added.`
            : `You can add up to ${MAX_IMAGES} photos. Remove one to add another.`,
        );
      }
      setPhotoError(problems.length ? problems.join(' ') : null);
      if (accepted.length === 0) return;

      const incoming = accepted.map((file) => ({ file, preview: URL.createObjectURL(file) }));
      setImages((prev) => [...prev, ...incoming].slice(0, MAX_IMAGES));
    },
    [images.length],
  );

  // The map is the source of truth for where the business is: choosing a spot (search result, map
  // click, dragged pin or current location) saves its coordinates and fills the address, PIN, city
  // and state, which stay editable afterwards.
  const [resolvingPlace, setResolvingPlace] = useState(false);
  const placeRequest = useRef(0);

  const applyPlace = useCallback(async (lat: number, lng: number, place?: PlaceResult) => {
    const latitude = String(Math.round(lat * 1e6) / 1e6);
    const longitude = String(Math.round(lng * 1e6) / 1e6);
    setForm((prev) => ({ ...prev, latitude, longitude }));
    setLocationError(null);
    // The address now comes from the map, not from a typed PIN.
    pincodeEditedByUser.current = false;
    setPinLookup(null);
    setPinLookupFailed(false);

    const request = ++placeRequest.current;
    // Read the address off the pinned spot — that gives the real town, state and PIN — and use
    // whatever the search result carried only where the lookup comes back empty.
    setResolvingPlace(true);
    // A Google place already came with its exact address, so skip the second lookup for it.
    const alreadyExact = !!place?.verified && !!place.city && !!place.postalCode;
    const found = alreadyExact ? {} : await reverseGeocode(lat, lng, true);
    // A newer pick arrived while this lookup ran — let that one win.
    if (request !== placeRequest.current) return;
    setResolvingPlace(false);
    const parts = {
      address: found.address ?? place?.address ?? undefined,
      city: found.city ?? place?.city ?? undefined,
      state: found.state ?? place?.state ?? undefined,
      postalCode: found.postalCode ?? place?.postalCode ?? undefined,
    };

    setForm((prev) => ({
      ...prev,
      addressLine: parts.address ?? prev.addressLine,
      city: parts.city ?? prev.city,
      state: parts.state ?? prev.state,
      postalCode: parts.postalCode ?? prev.postalCode,
    }));
    setAutoFilled((prev) => ({
      city: parts.city ? true : prev.city,
      state: parts.state ? true : prev.state,
    }));
    setErrors((prev) => ({
      ...prev,
      latitude: undefined,
      addressLine: undefined,
      city: undefined,
      state: undefined,
      postalCode: undefined,
    }));
  }, []);

  /** A spot chosen on the map or from the search results. */
  const pickLocation = useCallback(
    (picked: { latitude: number; longitude: number; place?: PlaceResult }) =>
      applyPlace(picked.latitude, picked.longitude, picked.place),
    [applyPlace],
  );

  // Uses the browser's built-in geolocation (no API key needed), then pins that spot like any other pick.
  const useCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Location isn’t available in this browser. Search for your place instead.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyPlace(pos.coords.latitude, pos.coords.longitude).finally(() => setLocating(false));
      },
      (err) => {
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location access was denied. Search for your place above, or allow it in your browser settings.'
            : 'Could not get your location. Search for your place above instead.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }, [applyPlace]);

  const removeImage = useCallback((index: number) => {
    setImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
    setPhotoError(null);
  }, []);

  /** Checks just one step's fields; returns whether they're all fine. */
  const validateStep = useCallback(
    (stepId: BusinessStepId): boolean => {
      const all = validateBusiness(form);
      const mine: BusinessFormErrors = {};
      for (const key of STEP_FIELDS[stepId]) if (all[key]) mine[key] = all[key];
      setErrors(mine);
      return Object.keys(mine).length === 0;
    },
    [form],
  );

  const goToStep = useCallback(
    (index: number) => {
      // Editing: every step already has data, so jump freely. Creating: only back to steps already reached.
      if (created) return;
      if (index < 0 || index >= stepIds.length) return;
      if (!isEdit && index > furthest) return;
      setServerError(null);
      setStep(index);
      scrollToTop();
    },
    [stepIds.length, isEdit, furthest, created],
  );

  const next = useCallback(() => {
    if (!validateStep(stepIds[step])) return;
    const target = Math.min(step + 1, stepIds.length - 1);
    setStep(target);
    setFurthest((f) => Math.max(f, target));
    setServerError(null);
    scrollToTop();
  }, [validateStep, stepIds, step]);

  const back = useCallback(() => goToStep(step - 1), [goToStep, step]);

  const isLastStep = step === stepIds.length - 1;

  const onSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setServerError(null);

      // Pressing Enter on an earlier step moves on instead of saving half a form.
      if (!isLastStep && !saveNowRef.current) {
        next();
        return;
      }
      saveNowRef.current = false;

      const validationErrors = validateBusiness(form);
      setErrors(validationErrors);
      if (Object.keys(validationErrors).length > 0) {
        // Take them to the first step that has a problem.
        const firstBad = stepIds.findIndex((id) =>
          STEP_FIELDS[id].some((f) => validationErrors[f]),
        );
        if (firstBad >= 0) {
          setStep(firstBad);
          scrollToTop();
        }
        return;
      }

      const payload = {
        type: form.type,
        categoryId: form.categoryId,
        subcategoryId: form.subcategoryId || undefined,
        businessName: form.businessName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        description: form.description.trim() || undefined,
        addressLine: form.addressLine.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state.trim() || undefined,
        postalCode: form.postalCode.trim() || undefined,
        latitude: form.latitude.trim() ? Number(form.latitude) : undefined,
        longitude: form.longitude.trim() ? Number(form.longitude) : undefined,
        depositPercent: form.depositPercent.trim() ? Number(form.depositPercent) : 0,
        codEnabled: form.codEnabled,
        partialPayEnabled: form.partialPayEnabled,
      };

      try {
        if (isEdit && id) {
          await updateBusiness({ id, data: payload }).unwrap();
          navigate(`/businesses/${id}`);
        } else {
          const business = await createProvider(payload).unwrap();
          // The business exists now — a failed photo upload mustn't make the
          // provider press "Create" again (that would create a duplicate), so
          // it only shows a note on the done screen.
          let uploadFailed = false;
          for (let i = 0; i < images.length; i += UPLOAD_BATCH) {
            const fd = new FormData();
            const batch = await Promise.all(
              images.slice(i, i + UPLOAD_BATCH).map((img) => shrinkImage(img.file)),
            );
            batch.forEach((file) => fd.append('images', file));
            try {
              await uploadImages({ id: business.id, formData: fd }).unwrap();
            } catch {
              uploadFailed = true;
            }
          }
          setPhotoUploadFailed(uploadFailed);
          setCreated(business);
          scrollToTop();
        }
      } catch {
        setServerError('Could not save. Please check your details and try again.');
      }
    },
    [
      form,
      images,
      isEdit,
      id,
      createProvider,
      updateBusiness,
      uploadImages,
      navigate,
      isLastStep,
      next,
      stepIds,
    ],
  );

  return {
    isEdit,
    existing,
    created,
    photoUploadFailed,
    loadingExisting: isEdit && loadingExisting,
    categories,
    subcategories,
    categoriesLoading,
    form,
    images,
    errors,
    serverError,
    submitting: creating || updating || uploading,
    maxImages: MAX_IMAGES,
    selectType,
    selectCategory,
    selectSubcategory,
    onChange,
    toggleCodEnabled,
    togglePartialPayEnabled,
    addImages,
    removeImage,
    onSubmit,
    steps: stepIds,
    step,
    furthest: isEdit ? stepIds.length - 1 : furthest,
    isLastStep,
    goToStep,
    next,
    back,
    // Edit mode: save from any step without clicking through to the end.
    saveNow: () => {
      saveNowRef.current = true;
    },
    useCurrentLocation,
    pickLocation,
    resolvingPlace,
    locating,
    locationError,
    resolvingPincode,
    pinLookup,
    pinLookupFailed,
    autoFilled,
    photoError,
  };
}

import { useState, useCallback, useEffect } from 'react';

import {
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useDeleteServiceMutation,
} from '@/redux/api/provider/providerApi';
import { Service } from '@/redux/api/provider/types';
import { ServiceForm } from './types';
import { useConfirm } from '@/components/ConfirmDialog';

const EMPTY: ServiceForm = {
  name: '',
  description: '',
  // Price and duration start empty on purpose: the provider has to set them, not inherit a default.
  price: '',
  hours: '',
  minutes: '',
  travelRequired: false,
  travelBaseFee: '',
  travelPerKm: '',
  partialPayEnabled: true,
};

/** All state + handlers for adding, editing, and deleting a business's services. */
export function useServicesManager(providerId: string, businessPartialPayEnabled = true) {
  const confirm = useConfirm();
  const [createService, { isLoading: creating }] = useCreateServiceMutation();
  const [updateService, { isLoading: updating }] = useUpdateServiceMutation();
  const [deleteService] = useDeleteServiceMutation();

  // null = not editing, 'new' = adding, otherwise the serviceId being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceForm>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  // A message about a problem goes away as soon as the form is edited, not only on the next save.
  useEffect(() => {
    setError(null);
  }, [form]);

  // Remembers the last on/off state the provider set for "On-location
  // service" so the next NEW service defaults to it too, instead of always
  // starting off — most providers add several services of the same kind in
  // a row (e.g. several travel services back to back).
  const travelDefaultKey = `dnx:lastTravelRequired:${providerId}`;
  const readTravelDefault = useCallback(() => {
    try {
      return localStorage.getItem(travelDefaultKey) === 'true';
    } catch {
      return false;
    }
  }, [travelDefaultKey]);

  const startAdd = useCallback(() => {
    setForm({
      ...EMPTY,
      travelRequired: readTravelDefault(),
      partialPayEnabled: businessPartialPayEnabled,
    });
    setError(null);
    setEditing('new');
  }, [readTravelDefault, businessPartialPayEnabled]);

  const startEdit = useCallback((s: Service) => {
    setForm({
      name: s.name,
      description: s.description ?? '',
      price: String(s.priceMinor / 100),
      hours: String(Math.floor(s.durationMin / 60)),
      minutes: String(s.durationMin % 60),
      travelRequired: s.travelRequired ?? false,
      travelBaseFee: s.travelBaseFeeMinor ? String(s.travelBaseFeeMinor / 100) : '',
      travelPerKm: s.travelPerKmMinor ? String(s.travelPerKmMinor / 100) : '',
      partialPayEnabled: s.partialPayEnabled ?? true,
    });
    setError(null);
    setEditing(s.id);
  }, []);

  const cancel = useCallback(() => {
    setEditing(null);
    setError(null);
  }, []);

  /** Fills the name (and duration) from a picked suggestion. */
  const applySuggestion = useCallback((name: string, durationMin?: number) => {
    setForm((prev) => ({
      ...prev,
      name,
      ...(durationMin != null
        ? { hours: String(Math.floor(durationMin / 60)), minutes: String(durationMin % 60) }
        : {}),
    }));
  }, []);

  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      setForm((prev) => ({ ...prev, [name]: value }));
    },
    [],
  );

  const toggleTravelRequired = useCallback(() => {
    setForm((prev) => {
      const travelRequired = !prev.travelRequired;
      try {
        localStorage.setItem(travelDefaultKey, String(travelRequired));
      } catch {
        // Best-effort remembered default; ignore storage errors (private mode, quota, etc.)
      }
      return { ...prev, travelRequired };
    });
  }, [travelDefaultKey]);

  const togglePartialPayEnabled = useCallback(() => {
    setForm((prev) => ({ ...prev, partialPayEnabled: !prev.partialPayEnabled }));
  }, []);

  /** Step 1 of adding a service: the name must be filled in before moving on to price & duration. */
  const checkDetails = useCallback((): boolean => {
    if (form.name.trim().length < 2) {
      setError('Enter a service name');
      return false;
    }
    return true;
  }, [form.name]);

  /** `onInvalidTab` is told which tab holds the problem so the dialog can jump to it. */
  const submit = useCallback(
    async (e: React.FormEvent, onInvalidTab?: (tab: 'details' | 'pricing') => void) => {
      e.preventDefault();
      setError(null);

      const fail = (message: string, tab: 'details' | 'pricing') => {
        setError(message);
        onInvalidTab?.(tab);
      };

      const price = Number(form.price);
      const durationMin = (Number(form.hours) || 0) * 60 + (Number(form.minutes) || 0);
      if (form.name.trim().length < 2) return fail('Enter a service name', 'details');
      if (form.price.trim() === '' || Number.isNaN(price)) return fail('Enter the price', 'pricing');
      if (price <= 0) return fail('Price must be more than ₹0', 'pricing');
      if (durationMin < 1) return fail('Select how long this service takes', 'pricing');

      const travelBaseFee = form.travelRequired ? Number(form.travelBaseFee) || 0 : 0;
      const travelPerKm = form.travelRequired ? Number(form.travelPerKm) || 0 : 0;
      if (form.travelRequired && (travelBaseFee < 0 || travelPerKm < 0)) {
        return setError('Enter valid travel fees');
      }

      const data = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        price,
        durationMin,
        travelRequired: form.travelRequired,
        travelBaseFee,
        travelPerKm,
        partialPayEnabled: form.partialPayEnabled,
      };

      try {
        if (editing === 'new') {
          await createService({ providerId, data }).unwrap();
        } else if (editing) {
          await updateService({ providerId, serviceId: editing, data }).unwrap();
        }
        setEditing(null);
      } catch {
        setError('Could not save the service. Please try again.');
      }
    },
    [editing, form, providerId, createService, updateService],
  );

  const remove = useCallback(
    async (serviceId: string) => {
      if (
        !(await confirm({ title: 'Delete this service?', confirmText: 'Delete', tone: 'danger' }))
      )
        return;
      await deleteService({ providerId, serviceId })
        .unwrap()
        .catch(() => undefined);
    },
    [providerId, deleteService, confirm],
  );

  const toggleActive = useCallback(
    async (s: Service) => {
      await updateService({
        providerId,
        serviceId: s.id,
        data: { isActive: !(s.isActive ?? true) },
      })
        .unwrap()
        .catch(() => undefined);
    },
    [providerId, updateService],
  );

  return {
    editing,
    form,
    error,
    saving: creating || updating,
    startAdd,
    startEdit,
    cancel,
    onChange,
    toggleTravelRequired,
    togglePartialPayEnabled,
    applySuggestion,
    checkDetails,
    submit,
    remove,
    toggleActive,
  };
}

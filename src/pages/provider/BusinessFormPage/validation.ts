import { BusinessForm, BusinessFormErrors, BusinessStepId } from './types';

const PHONE_RE = /^[0-9+\-\s()]{8,15}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_RE = /^[0-9]{6}$/;

/** Which fields are filled in on each step — so "Continue" only checks the step you're on. */
export const STEP_FIELDS: Record<BusinessStepId, (keyof BusinessForm)[]> = {
  type: ['categoryId', 'subcategoryId'],
  details: ['businessName', 'phone', 'email'],
  payments: [],
  photos: [],
  location: ['latitude', 'addressLine', 'postalCode', 'city', 'state'],
};

/** Returns a map of field errors; empty object means valid. */
export function validateBusiness(form: BusinessForm): BusinessFormErrors {
  const errors: BusinessFormErrors = {};

  if (!form.categoryId) errors.categoryId = 'Please choose a category';
  else if (!form.subcategoryId) errors.subcategoryId = 'Please choose your business type';

  if (!form.businessName.trim()) errors.businessName = 'Business name is required';
  else if (form.businessName.trim().length < 2) errors.businessName = 'Enter a valid business name';

  if (!form.phone.trim()) errors.phone = 'Business phone is required';
  else if (!PHONE_RE.test(form.phone)) errors.phone = 'Enter a valid phone number';

  if (form.email.trim() && !EMAIL_RE.test(form.email)) errors.email = 'Enter a valid email';

  // Location is required: customers find the business, and get directions, from this pin.
  if (!form.latitude.trim() || !form.longitude.trim() || Number.isNaN(Number(form.latitude)))
    errors.latitude =
      'Set your exact location first: use your current location if you are at your business, or search for the place and tap the map to drop the pin.';
  if (!form.addressLine.trim()) errors.addressLine = 'Address is required';
  if (!form.postalCode.trim()) errors.postalCode = 'PIN code is required';
  else if (!PIN_RE.test(form.postalCode.trim()))
    errors.postalCode = 'Enter a valid 6-digit PIN code';
  if (!form.city.trim()) errors.city = 'City is required';
  if (!form.state.trim()) errors.state = 'State is required';

  return errors;
}

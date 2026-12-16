import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { useRegisterMutation } from '@/redux/api/auth/authApi';
import { useAppDispatch } from '@/redux/hooks';
import { resetAllApiCaches } from '@/redux/resetApiCaches';
import { setCurrentUser } from '@/redux/slices/userSlice';
import { apiErrorMessage, retryOnce } from '@/utils/apiError';
import { tokenStorage } from '@/utils/tokenStorage';
import { useEmailVerification } from '@/hooks/useEmailVerification';

import { RegisterErrors, RegisterForm } from './types';
import { validateRegister } from './validation';

const EMPTY: RegisterForm = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  acceptTerms: false,
};

/** All state and handlers for RegisterPage. Registers the account as a PROVIDER. */
export function useRegisterPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [registerProvider, { isLoading: registering }] = useRegisterMutation();
  const verification = useEmailVerification();
  const isLoading = registering;

  const [form, setForm] = useState<RegisterForm>(EMPTY);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  // True when the email is already taken, so the UI can offer sign-in instead.
  const [accountExists, setAccountExists] = useState(false);

  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    // The phone field is digits-only and capped at 10, so it can't drift out of shape.
    const next =
      type === 'checkbox'
        ? checked
        : name === 'phone'
          ? value.replace(/\D/g, '').slice(0, 10)
          : value;

    setForm((prev) => ({ ...prev, [name]: next }));
    setErrors((prev) =>
      prev[name as keyof RegisterErrors] ? { ...prev, [name]: undefined } : prev,
    );
  }, []);

  /** Validates just the field being left, so errors surface before submit. */
  const onBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      const name = e.target.name as keyof RegisterErrors;
      const fieldErrors = validateRegister(form);
      setErrors((prev) => ({ ...prev, [name]: fieldErrors[name] }));
    },
    [form],
  );

  /** Turns a failed call into the message / next action the person needs. */
  const handleError = useCallback((err: unknown) => {
    const status = (err as { status?: number })?.status;

    if (status === 409) {
      // One person can be both a customer and a business owner, so an
      // existing email means "sign in" — never "use another address".
      setAccountExists(true);
      // The backend says which detail is taken; only the phone case needs its own wording.
      const phoneTaken = /phone/i.test(apiErrorMessage(err, ''));
      setServerError(
        phoneTaken
          ? 'An account with this phone number already exists. Sign in instead, or use a different number.'
          : 'You already have a Saral account with this email. Sign in and you can list your business from there.',
      );
      return;
    }
    setServerError(
      apiErrorMessage(err, 'Something went wrong while creating your account. Please try again.'),
    );
  }, []);

  /** Creates the account (after the email check, when the server asks for one) and signs the person in. */
  const createAccount = useCallback(
    async (emailToken?: string) => {
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        role: 'PROVIDER' as const,
        emailToken,
      };
      // If the first try times out after the server already created the account, the retry is
      // signed straight in by the backend (same password) instead of failing with "already exists".
      const result = await retryOnce(() => registerProvider(payload).unwrap());

      // A fresh signup is an intentional session — keep them signed in.
      tokenStorage.save(
        { accessToken: result.accessToken, refreshToken: result.refreshToken },
        true,
      );
      // A previous account's session on this tab may have left cached data behind.
      resetAllApiCaches(dispatch);
      dispatch(
        setCurrentUser({
          id: result.id,
          email: result.email,
          fullName: result.fullName,
          role: result.role,
          phone: result.phone,
          avatarUrl: result.avatarUrl,
          createdAt: result.createdAt,
        }),
      );
      // Next step: create their first business.
      navigate('/businesses/new');
    },
    [form, registerProvider, dispatch, navigate],
  );

  /** "Verify" next to the email: checks the address looks right, then emails a code. */
  const onVerifyEmail = useCallback(async () => {
    setServerError(null);
    setAccountExists(false);
    const emailError = validateRegister(form).email;
    if (emailError) {
      setErrors((prev) => ({ ...prev, email: emailError }));
      return;
    }
    try {
      await verification.sendCode(
        form.email,
        /^\d{10}$/.test(form.phone.trim()) ? form.phone.trim() : undefined,
      );
    } catch (err) {
      handleError(err);
    }
  }, [form, verification, handleError]);

  const onConfirmEmailCode = useCallback(async () => {
    setServerError(null);
    const ok = await verification.confirmCode(form.email);
    // Clear a stale "verify first" message once it is done.
    if (ok) setErrors((prev) => (prev.email ? { ...prev, email: undefined } : prev));
  }, [form.email, verification]);

  const onSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setServerError(null);
      setAccountExists(false);

      const validationErrors = validateRegister(form);
      // The details can't be saved until the email is confirmed (the server enforces this too).
      if (!validationErrors.email && !verification.isVerified(form.email)) {
        validationErrors.email = 'Please verify your email first';
      }
      setErrors(validationErrors);
      if (Object.keys(validationErrors).length > 0) return;

      try {
        await createAccount(verification.tokenFor(form.email));
      } catch (err) {
        handleError(err);
      }
    },
    [form, verification, createAccount, handleError],
  );

  return {
    emailVerified: verification.isVerified(form.email),
    emailAwaitingCode: verification.isAwaitingCode(form.email),
    emailCode: verification.code,
    emailCodeError: verification.codeError,
    emailResendIn: verification.resendIn,
    emailSending: verification.sending,
    emailConfirming: verification.verifying,
    onChangeEmailCode: verification.setCode,
    onVerifyEmail,
    onConfirmEmailCode,
    form,
    errors,
    serverError,
    accountExists,
    isLoading,
    onChange,
    onBlur,
    onSubmit,
  };
}

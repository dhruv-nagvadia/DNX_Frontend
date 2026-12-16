import { useCallback, useEffect, useState } from 'react';

import { useSendEmailCodeMutation, useVerifyEmailCodeMutation } from '@/redux/api/auth/authApi';

/** Seconds before another code can be requested — matches the server's resend cooldown. */
const RESEND_SECONDS = 30;

const norm = (email: string) => email.trim().toLowerCase();

/**
 * The email-check part of sign-up, shown inline next to the email field: "Verify" emails a code,
 * the code is typed and confirmed, and the proof is remembered for that exact address. Editing the
 * email afterwards makes the proof (and any pending code box) disappear on its own.
 */
export function useEmailVerification() {
  const [sendCodeMutation, { isLoading: sending }] = useSendEmailCodeMutation();
  const [verifyCodeMutation, { isLoading: verifying }] = useVerifyEmailCodeMutation();

  const [proof, setProof] = useState<{ email: string; token: string | null } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCodeValue] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  /** True when this exact email has been verified. */
  const isVerified = useCallback(
    (email: string) => !!proof && proof.email === norm(email),
    [proof],
  );

  /** True when a code was sent to this exact email and is still to be entered. */
  const isAwaitingCode = useCallback(
    (email: string) =>
      !!sentTo && sentTo === norm(email) && !(proof && proof.email === norm(email)),
    [sentTo, proof],
  );

  /** The proof to send with the sign-up (null/undefined when the server doesn't check emails). */
  const tokenFor = useCallback(
    (email: string) =>
      proof && proof.email === norm(email) ? (proof.token ?? undefined) : undefined,
    [proof],
  );

  const setCode = useCallback((value: string) => {
    setCodeValue(value.replace(/\D/g, '').slice(0, 6));
    setCodeError(undefined);
  }, []);

  /** Emails a code (or marks the email fine if this server doesn't check emails). Throws on failure. */
  const sendCode = useCallback(
    async (email: string, phone?: string) => {
      const { required } = await sendCodeMutation({
        email: email.trim(),
        phone: phone || undefined,
      }).unwrap();
      if (!required) {
        setProof({ email: norm(email), token: null });
        setSentTo(null);
        return;
      }
      setSentTo(norm(email));
      setCodeValue('');
      setCodeError(undefined);
      setResendIn(RESEND_SECONDS);
    },
    [sendCodeMutation],
  );

  /** Checks the typed code. Wrong/expired codes set `codeError` and resolve false. */
  const confirmCode = useCallback(
    async (email: string): Promise<boolean> => {
      if (!/^\d{6}$/.test(code)) {
        setCodeError('Enter the 6-digit code');
        return false;
      }
      try {
        const { emailToken } = await verifyCodeMutation({ email: email.trim(), code }).unwrap();
        setProof({ email: norm(email), token: emailToken });
        setSentTo(null);
        setCodeValue('');
        return true;
      } catch (err) {
        const message = (err as { data?: { message?: string } })?.data?.message;
        setCodeError(message || 'Could not verify the code. Please try again.');
        return false;
      }
    },
    [code, verifyCodeMutation],
  );

  return {
    isVerified,
    isAwaitingCode,
    tokenFor,
    code,
    setCode,
    codeError,
    resendIn,
    sendCode,
    confirmCode,
    sending,
    verifying,
    busy: sending || verifying,
  };
}

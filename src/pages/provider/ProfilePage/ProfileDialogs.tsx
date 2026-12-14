import { FormEvent, useState } from 'react';
import { Lock, Trash2, UserPen } from 'lucide-react';

import { Checkbox } from '@/components/Checkbox';
import { FormDialog } from '@/components/FormDialog';
import { PasswordField } from '@/components/PasswordField';
import { TextField } from '@/components/TextField';
import { apiErrorMessage } from '@/utils/apiError';

import { AccountField, validateField } from './useProfilePage';


export function ChangePasswordDialog({
  onClose,
  onSubmit,
  submitting,
  onDone,
}: {
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
  submitting: boolean;
  onDone: () => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!current) errs.current = 'Enter your current password.';
    if (next.length < 8) errs.next = 'Use at least 8 characters.';
    else if (next === current) errs.next = 'Choose a password different from your current one.';
    if (!errs.next && confirm !== next) errs.confirm = 'Passwords don’t match.';
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length) return;
    try {
      await onSubmit(current, next);
      onDone();
    } catch (err) {
      const msg = apiErrorMessage(err, 'Could not change your password. Please try again.');
      if (/current password/i.test(msg)) setErrors({ current: msg });
      else setServerError(msg);
    }
  };

  return (
    <FormDialog
      open
      size="sm"
      title="Change password"
      subtitle="Use at least 8 characters. You’ll stay signed in on this device."
      icon={<Lock size={20} />}
      onClose={onClose}
      onSubmit={submit}
      error={serverError}
      submitLabel="Update password"
      submitting={submitting}
      submittingLabel="Saving…"
      initialFocus="firstField"
    >
      <PasswordField
        dense
        label="Current password"
        name="currentPassword"
        autoComplete="current-password"
        value={current}
        error={errors.current}
        onChange={(e) => setCurrent(e.target.value)}
      />
      <PasswordField
        dense
        label="New password"
        name="newPassword"
        autoComplete="new-password"
        value={next}
        error={errors.next}
        showStrength
        onChange={(e) => setNext(e.target.value)}
      />
      <PasswordField
        dense
        label="Confirm new password"
        name="confirmPassword"
        autoComplete="new-password"
        value={confirm}
        error={errors.confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
    </FormDialog>
  );
}

export function DeleteAccountDialog({
  onClose,
  onSubmit,
  submitting,
}: {
  onClose: () => void;
  onSubmit: (password: string) => Promise<void>;
  submitting: boolean;
}) {
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!password) {
      setError('Enter your password to confirm.');
      return;
    }
    setError(null);
    if (!understood) return;
    try {
      await onSubmit(password);
    } catch (err) {
      const msg = apiErrorMessage(err, 'Could not delete your account. Please try again.');
      if (/password/i.test(msg)) setError(msg);
      else setServerError(msg);
    }
  };

  return (
    <FormDialog
      open
      size="sm"
      tone="danger"
      title="Delete account"
      subtitle="This permanently removes your provider account and your businesses from Saral. You’ll be signed out."
      icon={<Trash2 size={20} />}
      onClose={onClose}
      onSubmit={submit}
      error={serverError}
      submitLabel="Delete account"
      submitting={submitting}
      submittingLabel="Deleting…"
      submitDisabled={!understood || !password}
      initialFocus="firstField"
    >
      <PasswordField
        dense
        label="Password"
        name="deletePassword"
        autoComplete="current-password"
        value={password}
        error={error ?? undefined}
        onChange={(e) => {
          setPassword(e.target.value);
          if (error) setError(null);
        }}
      />
      <Checkbox
        name="understand"
        label="I understand this can’t be undone."
        checked={understood}
        onChange={(e) => setUnderstood(e.target.checked)}
      />
    </FormDialog>
  );
}

type ProfileValues = Record<AccountField, string>;

/** "Edit profile": name, email and phone in one popup, saved together. */
export function EditProfileDialog({
  initial,
  onClose,
  onSubmit,
  submitting,
}: {
  initial: ProfileValues;
  onClose: () => void;
  onSubmit: (values: ProfileValues) => Promise<void>;
  submitting: boolean;
}) {
  const [values, setValues] = useState<ProfileValues>(initial);
  const [errors, setErrors] = useState<Partial<Record<AccountField, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const change = (field: AccountField, value: string) => {
    // Phone takes digits only and stops at 10, same as the single-field editor.
    setValues((v) => ({ ...v, [field]: field === 'phone' ? value.replace(/\D/g, '').slice(0, 10) : value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const unchanged = (Object.keys(values) as AccountField[]).every(
    (k) => values[k].trim() === (initial[k] ?? '').trim(),
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errs: typeof errors = {};
    (Object.keys(values) as AccountField[]).forEach((k) => {
      const invalid = validateField(k, values[k]);
      if (invalid) errs[k] = invalid;
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      await onSubmit(values);
      onClose();
    } catch (err) {
      const msg = apiErrorMessage(err, 'Could not save your profile. Please try again.');
      if (/phone/i.test(msg)) setErrors({ phone: msg });
      else if (/email/i.test(msg)) setErrors({ email: msg });
      else setServerError(msg);
    }
  };

  return (
    <FormDialog
      open
      size="sm"
      title="Edit profile"
      subtitle="Update your name, email and phone, then save them together."
      icon={<UserPen size={20} />}
      onClose={onClose}
      onSubmit={submit}
      error={serverError}
      submitLabel="Save changes"
      submitting={submitting}
      submittingLabel="Saving…"
      submitDisabled={unchanged}
      initialFocus="firstField"
    >
      <TextField
        dense
        label="Full name"
        name="fullName"
        autoComplete="name"
        value={values.fullName}
        error={errors.fullName}
        onChange={(e) => change('fullName', e.target.value)}
      />
      <TextField
        dense
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        error={errors.email}
        onChange={(e) => change('email', e.target.value)}
      />
      <TextField
        dense
        label="Phone"
        name="phone"
        type="tel"
        inputMode="numeric"
        maxLength={10}
        autoComplete="tel-national"
        prefix="+91"
        placeholder="9876543210"
        value={values.phone}
        error={errors.phone}
        onChange={(e) => change('phone', e.target.value)}
      />
    </FormDialog>
  );
}

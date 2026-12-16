import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { CheckCircle2, Eye, EyeOff, type LucideIcon } from 'lucide-react';

import styles from './AuthField.module.css';

/** A small button at the right end of the field, e.g. "Verify". `done` swaps it for a green "Verified" tick. */
export interface AuthFieldAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** Shown instead of the button once the action is complete. */
  done?: boolean;
  doneLabel?: string;
}

export interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  /** Button at the right end of the field (e.g. "Verify" on an email field). */
  action?: AuthFieldAction;
  /** Renders a show/hide toggle and switches type between password and text. */
  passwordToggle?: boolean;
  /** Static text shown before the input (e.g. "+91"). */
  prefix?: string;
  /** Extra content under the control, above the error (e.g. a strength meter). */
  children?: ReactNode;
}

/** Labelled input with a leading icon, used by all provider auth pages. */
export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  passwordToggle = false,
  action,
  prefix,
  children,
  type,
  className,
  required,
  ...inputProps
}: AuthFieldProps) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const inputType = passwordToggle ? (visible ? 'text' : 'password') : type;

  return (
    <div className={styles.field}>
      <div className={action ? styles.labelRow : undefined}>
        <label className={styles.label} htmlFor={id}>
          {label}
          {required && (
            <span className={styles.required} aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {/* The action (e.g. "Verify") sits at the right end of the label row, so a long value in the field is never squeezed. */}
        {action &&
          (action.done ? (
            <span className={styles.actionDone}>
              <CheckCircle2 size={16} aria-hidden="true" />
              {action.doneLabel ?? 'Verified'}
            </span>
          ) : (
            <button
              type="button"
              className={styles.actionBtn}
              onClick={action.onClick}
              disabled={action.disabled || action.loading}
            >
              {action.loading ? 'Sending…' : action.label}
            </button>
          ))}
      </div>
      <div className={`${styles.control} ${error ? styles.controlError : ''}`}>
        <Icon size={18} className={styles.leadIcon} aria-hidden="true" />
        {prefix && (
          <span className={styles.prefix} aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type={inputType}
          className={`${styles.input} ${className ?? ''}`}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
        {passwordToggle && (
          <button
            type="button"
            className={styles.eyeBtn}
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
          >
            {visible ? (
              <Eye size={18} aria-hidden="true" />
            ) : (
              <EyeOff size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {children}
      {error && (
        <span id={errorId} className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

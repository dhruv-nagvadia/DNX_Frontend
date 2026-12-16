import { Role } from '../types';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  phone?: string | null;
  avatarUrl?: string | null;
  /** When the account was created ("Provider since …"). */
  createdAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role?: Exclude<Role, 'ADMIN'>;
  /** From verifyEmailCode — required by servers that check emails at sign-up. */
  emailToken?: string;
}

/** Step 1 of sign-up: email a 6-digit code. `required: false` means this server skips verification. */
export interface SendEmailCodeRequest {
  email: string;
  phone?: string;
}
export interface SendEmailCodeResponse {
  required: boolean;
}
export interface VerifyEmailCodeRequest {
  email: string;
  code: string;
}
export interface VerifyEmailCodeResponse {
  /** Proof of the verified email, sent along with the sign-up; null when verification is off. */
  emailToken: string | null;
}

export interface AuthData extends AuthUser {
  accessToken: string;
  refreshToken: string;
}

export interface RequestPasswordResetRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

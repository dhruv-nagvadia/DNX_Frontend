import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from '@/api/apiConfig';
import { endpoints } from '@/api/endpoints';
import {
  AuthData,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  RequestPasswordResetRequest,
  ResetPasswordRequest,
  SendEmailCodeRequest,
  SendEmailCodeResponse,
  VerifyEmailCodeRequest,
  VerifyEmailCodeResponse,
} from './types';
import { ApiEnvelope } from '../types';

/** Sign-up and sign-in can land on a sleeping hosted server; give them longer than the 20s default. */
const AUTH_TIMEOUT_MS = 60_000;

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Me'],
  endpoints: (builder) => ({
    login: builder.mutation<AuthData, LoginRequest>({
      query: (data) => ({ endpoint: endpoints.login, method: 'post', data, timeout: AUTH_TIMEOUT_MS }),
      transformResponse: (res: ApiEnvelope<AuthData>) => res.data,
      invalidatesTags: ['Me'],
    }),

    sendEmailCode: builder.mutation<SendEmailCodeResponse, SendEmailCodeRequest>({
      query: (data) => ({ endpoint: endpoints.sendEmailCode, method: 'post', data, timeout: AUTH_TIMEOUT_MS }),
      transformResponse: (res: ApiEnvelope<SendEmailCodeResponse>) => res.data,
    }),

    verifyEmailCode: builder.mutation<VerifyEmailCodeResponse, VerifyEmailCodeRequest>({
      query: (data) => ({ endpoint: endpoints.verifyEmailCode, method: 'post', data, timeout: AUTH_TIMEOUT_MS }),
      transformResponse: (res: ApiEnvelope<VerifyEmailCodeResponse>) => res.data,
    }),

    register: builder.mutation<AuthData, RegisterRequest>({
      query: (data) => ({ endpoint: endpoints.register, method: 'post', data, timeout: AUTH_TIMEOUT_MS }),
      transformResponse: (res: ApiEnvelope<AuthData>) => res.data,
      invalidatesTags: ['Me'],
    }),

    getMe: builder.query<AuthUser, void>({
      query: () => ({ endpoint: endpoints.me, method: 'get' }),
      transformResponse: (res: ApiEnvelope<AuthUser>) => res.data,
      providesTags: ['Me'],
    }),

    updateMe: builder.mutation<AuthUser, { fullName?: string; email?: string; phone?: string; avatarUrl?: string }>({
      query: (data) => ({ endpoint: endpoints.me, method: 'patch', data }),
      transformResponse: (res: ApiEnvelope<AuthUser>) => res.data,
      invalidatesTags: ['Me'],
    }),

    changePassword: builder.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (data) => ({ endpoint: endpoints.changePassword, method: 'post', data }),
      transformResponse: () => undefined,
    }),

    /** Permanently deactivates the account (password required). */
    deleteAccount: builder.mutation<void, { password: string }>({
      query: (data) => ({ endpoint: endpoints.me, method: 'delete', data }),
      transformResponse: () => undefined,
    }),

    requestPasswordReset: builder.mutation<void, RequestPasswordResetRequest>({
      query: (data) => ({ endpoint: endpoints.forgotPassword, method: 'post', data }),
      transformResponse: () => undefined,
    }),

    resetPassword: builder.mutation<void, ResetPasswordRequest>({
      query: (data) => ({ endpoint: endpoints.resetPassword, method: 'post', data }),
      transformResponse: () => undefined,
    }),
  }),
});

export const {
  useLoginMutation,
  useSendEmailCodeMutation,
  useVerifyEmailCodeMutation,
  useRegisterMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
  useUpdateMeMutation,
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useRequestPasswordResetMutation,
  useResetPasswordMutation,
} = authApi;

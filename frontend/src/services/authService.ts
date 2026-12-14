import {
  apiClient,
  parseBackendError,
  type BackendErrorData,
  type BackendValidationIssue,
  type ParsedBackendError,
} from './apiClient';
import {
  endAuthenticatedSession,
  refreshAccessToken,
  startAuthenticatedSession,
} from './tokenRefreshService';

export {
  endAuthenticatedSession,
  parseBackendError,
  refreshAccessToken,
  startAuthenticatedSession,
  type BackendErrorData,
  type BackendValidationIssue,
  type ParsedBackendError,
};

export interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  message: string;
  email: string;
}

export interface VerifyEmailPayload {
  email: string;
  code: string;
}

export interface VerifiedUser {
  id: string;
  name: string;
  username: string;
  email: string;
}

export interface VerifyEmailResponse {
  message: string;
  user: VerifiedUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  user?: Partial<VerifiedUser>;
}

function hasExplicitFailureFlag(data: unknown): boolean {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as { success?: unknown }).success === false
  );
}

/**
 * Sends user registration details via POST to /api/auth/register.
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await apiClient.post<RegisterResponse>('/auth/register', payload, {
    skipAuthRefresh: true,
  });
  return response.data;
}

/**
 * Sends the email and verification code via POST to /api/auth/verify-email.
 */
export async function verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
  const response = await apiClient.post<VerifyEmailResponse>('/auth/verify-email', payload, {
    skipAuthRefresh: true,
  });
  if (!hasExplicitFailureFlag(response.data)) {
    startAuthenticatedSession();
  }
  return response.data;
}

/**
 * Sends user login credentials via POST to /api/auth/login.
 */
export async function loginUser(payload: LoginPayload): Promise<LoginResponse> {
  const response = await apiClient.post<LoginResponse>('/auth/login', payload, {
    skipNotFoundInterceptor: true,
    skipAuthRefresh: true,
  });
  if (!hasExplicitFailureFlag(response.data)) {
    startAuthenticatedSession();
  }
  return response.data;
}

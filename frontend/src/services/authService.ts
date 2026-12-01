import axios from 'axios';

const authApi = axios.create({
  baseURL: '/api/auth',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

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

export interface BackendValidationIssue {
  field?: unknown;
  message?: unknown;
}

export interface BackendErrorData {
  success?: boolean;
  message?: unknown;
  errors?: unknown;
}

export interface ParsedBackendError {
  statusCode?: number;
  message: string;
  fieldErrors: Record<string, string>;
}

/**
 * Extracts field-level validation issues and the exact message returned by the backend.
 */
export function parseBackendError(error: unknown): ParsedBackendError {
  if (!axios.isAxiosError(error)) {
    return {
      message: error instanceof Error ? error.message : String(error),
      fieldErrors: {},
    };
  }

  const statusCode = error.response?.status;
  const rawData = error.response?.data;
  const data: BackendErrorData | undefined =
    rawData && typeof rawData === 'object' && !Array.isArray(rawData)
      ? (rawData as BackendErrorData)
      : undefined;

  const fieldErrors: Record<string, string> = {};
  const issueMessages: string[] = [];

  if (Array.isArray(data?.errors)) {
    for (const item of data.errors) {
      if (!item || typeof item !== 'object') continue;
      const { field, message } = item as BackendValidationIssue;
      if (typeof message !== 'string' || !message.trim()) continue;
      const trimmedMessage = message.trim();
      issueMessages.push(trimmedMessage);
      if (typeof field === 'string' && field.trim() && !fieldErrors[field.trim()]) {
        fieldErrors[field.trim()] = trimmedMessage;
      }
    }
  }

  const backendMessage =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : '';

  return {
    statusCode,
    message: backendMessage || issueMessages.join(', ') || error.message,
    fieldErrors,
  };
}

/**
 * Sends user registration details via POST to /api/auth/register.
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await authApi.post<RegisterResponse>('/register', payload);
  return response.data;
}

/**
 * Sends the email and verification code via POST to /api/auth/verify-email.
 */
export async function verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
  const response = await authApi.post<VerifyEmailResponse>('/verify-email', payload);
  return response.data;
}

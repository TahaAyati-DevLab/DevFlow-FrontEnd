import axios from 'axios';
import { apiClient } from './apiClient';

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
  hasServerMessage: boolean;
  fieldErrors: Record<string, string>;
}

/**
 * Extracts field-level validation issues and the exact message returned by the backend.
 */
export function parseBackendError(error: unknown): ParsedBackendError {
  if (!axios.isAxiosError(error)) {
    return {
      message: error instanceof Error ? error.message : String(error),
      hasServerMessage: false,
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
  } else if (data?.errors && typeof data.errors === 'object') {
    for (const [field, value] of Object.entries(data.errors as Record<string, unknown>)) {
      const candidate = Array.isArray(value)
        ? value.find((item): item is string => typeof item === 'string' && item.trim().length > 0)
        : typeof value === 'string'
          ? value
          : undefined;
      if (!candidate || !candidate.trim()) continue;
      const trimmedMessage = candidate.trim();
      issueMessages.push(trimmedMessage);
      if (field.trim() && !fieldErrors[field.trim()]) {
        fieldErrors[field.trim()] = trimmedMessage;
      }
    }
  }

  const backendMessage =
    typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : '';

  const hasServerMessage = Boolean(backendMessage || issueMessages.length > 0);

  return {
    statusCode,
    message: backendMessage || issueMessages.join(', ') || error.message,
    hasServerMessage,
    fieldErrors,
  };
}

/**
 * Sends user registration details via POST to /api/auth/register.
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await apiClient.post<RegisterResponse>('/auth/register', payload);
  return response.data;
}

/**
 * Sends the email and verification code via POST to /api/auth/verify-email.
 */
export async function verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
  const response = await apiClient.post<VerifyEmailResponse>('/auth/verify-email', payload);
  return response.data;
}

/**
 * Sends user login credentials via POST to /api/auth/login.
 */
export async function loginUser(payload: LoginPayload): Promise<LoginResponse> {
  const response = await apiClient.post<LoginResponse>('/auth/login', payload, {
    skipNotFoundInterceptor: true,
  });
  return response.data;
}

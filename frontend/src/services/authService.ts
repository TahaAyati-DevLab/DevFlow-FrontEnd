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
  message?: string;
  email?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
  };
}

export interface VerifyEmailPayload {
  email: string;
  code: string;
}

export interface VerifyEmailResponse {
  message?: string;
  token?: string;
  accessToken?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
    isVerified?: boolean;
  };
}

/**
 * Sends user registration details via POST to /api/auth/register (proxied to http://localhost:5173/api/auth/register).
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await authApi.post<RegisterResponse>('/register', payload);
  return response.data;
}

/**
 * Sends the 6-digit email verification code via POST to /api/auth/verify-email.
 */
export async function verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
  const response = await authApi.post<VerifyEmailResponse>('/verify-email', payload);
  return response.data;
}

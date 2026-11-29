import axios from 'axios';

export interface RegisterPayload {
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  message?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
  };
}

/**
 * Sends user registration details via POST to /api/auth/register (proxied to http://localhost:5173/api/auth/register).
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await axios.post<RegisterResponse>(
    '/api/auth/register',
    payload,
    {
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
}

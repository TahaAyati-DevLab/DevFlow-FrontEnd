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
 * Sends user registration details via POST to http://localhost:5173/api/auth/register.
 */
export async function registerUser(payload: RegisterPayload): Promise<RegisterResponse> {
  const response = await axios.post<RegisterResponse>(
    'http://localhost:5173/api/auth/register',
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
}

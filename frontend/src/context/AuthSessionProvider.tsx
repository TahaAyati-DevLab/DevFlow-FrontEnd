import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  endAuthenticatedSession,
  mountTokenRefreshLifecycle,
  unmountTokenRefreshLifecycle,
} from '../services/tokenRefreshService';

interface AuthSessionProviderProps {
  children: ReactNode;
}

const PUBLIC_AUTH_ROUTES = new Set(['/', '/login', '/register', '/verify-email']);

/**
 * Connects React Router navigation and app mount/unmount lifecycle
 * to the centralized background Access Token renewal service.
 */
export function AuthSessionProvider({ children }: AuthSessionProviderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
    if (PUBLIC_AUTH_ROUTES.has(location.pathname)) {
      endAuthenticatedSession();
    }
  }, [location.pathname]);

  useEffect(() => {
    mountTokenRefreshLifecycle({
      isProtectedRoute: () => !PUBLIC_AUTH_ROUTES.has(pathnameRef.current),
      onSessionExpired: () => {
        if (!PUBLIC_AUTH_ROUTES.has(pathnameRef.current)) {
          navigate('/login', { replace: true });
        }
      },
    });

    return () => {
      unmountTokenRefreshLifecycle();
    };
  }, [navigate]);

  return <>{children}</>;
}

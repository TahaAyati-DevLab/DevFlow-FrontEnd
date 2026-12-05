import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { NotFoundPage } from '../pages/error/NotFoundPage';
import { registerNotFoundHandler, type ServerNotFoundDetail } from '../services/apiClient';
import { saveLastValidRoute } from '../utils/navigationHistory';
import { clearActivatedTransientLoginMessage } from '../utils/transientAuthNotice';

interface NotFoundProviderProps {
  children: ReactNode;
}

const VALID_APP_ROUTES = new Set(['/login', '/register', '/verify-email', '/dashboard']);

/**
 * Listens for HTTP 404 responses from the server and automatically displays the 404 page.
 */
export function NotFoundProvider({ children }: NotFoundProviderProps) {
  const location = useLocation();
  const [serverError, setServerError] = useState<ServerNotFoundDetail | null>(null);
  const prevLocationKeyRef = useRef(location.key);

  const clearServerError = useCallback(() => {
    setServerError(null);
  }, []);

  useEffect(() => {
    registerNotFoundHandler((detail) => {
      setServerError(detail);
    });

    return () => {
      registerNotFoundHandler(null);
    };
  }, []);

  useEffect(() => {
    if (prevLocationKeyRef.current !== location.key) {
      prevLocationKeyRef.current = location.key;
      setServerError(null);
    }
  }, [location.key]);

  useEffect(() => {
    if (location.pathname !== '/dashboard' || serverError) {
      clearActivatedTransientLoginMessage();
    }
  }, [location.pathname, serverError]);

  useEffect(() => {
    if (serverError) return;
    if (!VALID_APP_ROUTES.has(location.pathname)) return;

    saveLastValidRoute(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search, serverError]);

  if (serverError) {
    return (
      <NotFoundPage
        statusCode={serverError.statusCode}
        message={serverError.message}
        requestPath={serverError.requestPath}
        onReset={clearServerError}
      />
    );
  }

  return <>{children}</>;
}

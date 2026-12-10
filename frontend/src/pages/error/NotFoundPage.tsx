import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';
import { CrystalBackground } from '../../components/common/CrystalBackground';
import { CrystalEmptyIllustration } from '../../components/common/CrystalGeometry';
import { DevFlowLogo } from '../../components/common/DevFlowLogo';
import { getLastValidRoute } from '../../utils/navigationHistory';
import '../../styles/notFound.css';

export interface NotFoundPageProps {
  statusCode?: number;
  message?: string;
  requestPath?: string;
  onReset?: () => void;
}

const DEFAULT_MESSAGE =
  "The page you are looking for doesn't exist, has been moved, or is no longer available.";

function formatDisplayPath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

/**
 * Custom 404 Not Found page consistent with the DevFlow dark-mode design system.
 */
export function NotFoundPage({
  statusCode = 404,
  message,
  requestPath,
  onReset,
}: NotFoundPageProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const lastValidRoute = getLastValidRoute();
  const homePath = '/login';
  const displayMessage = message?.trim() || DEFAULT_MESSAGE;
  const rawDisplayPath = requestPath?.trim() || location.pathname;
  const displayPath = rawDisplayPath ? formatDisplayPath(rawDisplayPath) : '';

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `DevFlow — ${statusCode} Not Found`;
    return () => {
      document.title = previousTitle;
    };
  }, [statusCode]);

  const handleGoBack = () => {
    if (onReset) {
      onReset();
      return;
    }

    if (lastValidRoute && lastValidRoute !== `${location.pathname}${location.search}`) {
      navigate(lastValidRoute, { replace: true });
      return;
    }

    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(homePath, { replace: true });
  };

  return (
    <main className="df-notfound-page">
      <CrystalBackground />
      <div className="df-notfound-container">
        <section className="df-notfound-card cr-surface-focal" aria-labelledby="notfound-heading">
          <div className="df-notfound-logo">
            <DevFlowLogo to={homePath} size="lg" showSlash onClick={onReset} />
          </div>

          <div className="df-notfound-emblem">
            <CrystalEmptyIllustration size={42} />
          </div>

          <span className="df-notfound-badge" role="status">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>HTTP {statusCode} · Not Found</span>
          </span>

          <div className="df-notfound-code" aria-hidden="true">
            <span>4</span>
            <span className="df-notfound-code-accent">0</span>
            <span>4</span>
          </div>

          <h1 id="notfound-heading" className="df-notfound-title">
            Page not found
          </h1>

          <p className="df-notfound-message">{displayMessage}</p>

          {displayPath && (
            <div className="df-notfound-path cr-surface-recessed" aria-label={`Requested path: ${displayPath}`}>
              <span className="df-notfound-path-label">Path</span>
              <code className="df-notfound-path-value">{displayPath}</code>
            </div>
          )}

          <div className="df-notfound-actions">
            <Link
              to={homePath}
              className="df-notfound-btn df-notfound-btn--secondary cr-control"
              onClick={onReset}
            >
              <Home size={17} aria-hidden="true" />
              <span>Back to Home</span>
            </Link>

            <button
              type="button"
              className="df-notfound-btn df-notfound-btn--primary cr-btn-primary"
              onClick={handleGoBack}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              <span>Go Back</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

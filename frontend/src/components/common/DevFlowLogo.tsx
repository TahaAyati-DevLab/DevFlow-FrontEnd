import { memo } from 'react';
import { Link } from 'react-router-dom';
import { usePreferences } from '../../context/preferencesContext';
import devflowLogo from '../../assets/devflow-logo.png';
import '../../styles/logo.css';

export interface DevFlowLogoProps {
  /** 'full' displays icon + wordmark; 'icon' displays only the D-shaped mark. */
  variant?: 'full' | 'icon';
  /** Consistent size preset across layouts. */
  size?: 'sm' | 'md' | 'lg';
  /** Optional route path; when provided, wraps the logo in a Link. */
  to?: string;
  /** Hides the wordmark on narrow mobile viewports where space is limited. */
  responsiveIconOnly?: boolean;
  /** Renders the subtle accent slash after the wordmark. */
  showSlash?: boolean;
  /** Optional click handler when rendered as a Link. */
  onClick?: () => void;
  className?: string;
}

/**
 * Official DevFlow brand logo using the D-shaped icon asset.
 */
export const DevFlowLogo = memo(function DevFlowLogo({
  variant = 'full',
  size = 'md',
  to,
  responsiveIconOnly = false,
  showSlash = false,
  onClick,
  className = '',
}: DevFlowLogoProps) {
  const { t } = usePreferences();
  const classes = [
    'df-logo',
    `df-logo--${size}`,
    variant === 'icon' ? 'df-logo--icon-only' : '',
    responsiveIconOnly ? 'df-logo--responsive-icon' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <span className="df-logo-mark" aria-hidden={variant === 'full'}>
        <img
          src={devflowLogo}
          alt={variant === 'icon' ? 'DevFlow' : ''}
          className="df-logo-img"
          decoding="async"
        />
      </span>
      {variant === 'full' && (
        <span className="df-logo-text">
          DevFlow{showSlash && <span className="df-logo-accent">/</span>}
        </span>
      )}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} aria-label={t.nav.devflowHome} onClick={onClick}>
        {content}
      </Link>
    );
  }

  return (
    <span className={classes} aria-label={variant === 'icon' ? 'DevFlow' : undefined}>
      {content}
    </span>
  );
});

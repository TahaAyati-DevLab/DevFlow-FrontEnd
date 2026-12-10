import { memo } from 'react';

interface GeometricIconProps {
  size?: number;
  className?: string;
}

/**
 * Minimal multi-faceted crystal prism mark for geometric empty states and focal headers.
 */
export const CrystalPrismMark = memo(function CrystalPrismMark({
  size = 22,
  className = '',
}: GeometricIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="12,2 20,7.5 20,16.5 12,22 4,16.5 4,7.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
      <polyline
        points="4,7.5 12,12 20,7.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.7"
      />
      <line
        x1="12"
        y1="2"
        x2="12"
        y2="22"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.55"
      />
      <polygon
        points="12,2 20,7.5 12,12"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </svg>
  );
});

/**
 * Multi-faceted geometric crystal illustration for empty workspace views and 404 states.
 */
export const CrystalEmptyIllustration = memo(function CrystalEmptyIllustration({
  size = 44,
  className = '',
}: GeometricIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="24,4 39,13 42,31 24,44 6,31 9,13"
        fill="var(--df-surface-secondary)"
        stroke="var(--df-border-strong)"
        strokeWidth="1.25"
      />
      <polygon
        points="24,4 39,13 24,23 9,13"
        fill="var(--df-blue-tint)"
      />
      <polygon
        points="24,23 42,31 24,44"
        fill="var(--df-blue)"
        fillOpacity="0.14"
      />
      <polyline
        points="9,13 24,23 39,13"
        stroke="var(--df-blue-light)"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      <polyline
        points="6,31 24,23 42,31"
        stroke="var(--df-border-strong)"
        strokeWidth="1"
      />
      <line
        x1="24"
        y1="4"
        x2="24"
        y2="44"
        stroke="var(--df-blue-light)"
        strokeWidth="1.15"
        strokeOpacity="0.55"
      />
    </svg>
  );
});

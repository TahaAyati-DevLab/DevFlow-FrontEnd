import { memo } from 'react';

/**
 * Deep-black Minimal Crystal geometric background.
 * Renders crisp static architectural facet planes and subtle hairline coordinates
 * with zero blur, zero glass transparency, and zero distracting animations.
 */
export const CrystalBackground = memo(function CrystalBackground() {
  return (
    <div className="df-crystal-bg" aria-hidden="true">
      <div className="df-crystal-grid" />
      <svg
        className="df-crystal-facets"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="dfCrystalPlaneTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--cr-bg-plane-primary)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--cr-bg-plane-secondary)" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="dfCrystalPlaneSide" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--cr-bg-plane-accent)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--cr-bg-plane-secondary)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dfCrystalEdgeFade" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--cr-bg-edge-blue)" stopOpacity="0.34" />
            <stop offset="55%" stopColor="var(--cr-bg-edge-blue)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="var(--cr-bg-edge-blue)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Upper-right restrained geometric crystal cluster */}
        <g>
          <polygon
            points="1160,0 1600,0 1600,370 1320,210"
            fill="url(#dfCrystalPlaneTop)"
          />
          <polygon
            points="1320,210 1600,370 1445,495 1235,345"
            fill="url(#dfCrystalPlaneSide)"
          />
          <polyline
            points="1160,0 1320,210 1600,370"
            stroke="url(#dfCrystalEdgeFade)"
            strokeWidth="1.2"
          />
          <polyline
            points="1320,210 1235,345 1445,495"
            stroke="var(--cr-bg-edge-subtle)"
            strokeWidth="1"
          />
          <line
            x1="1430"
            y1="0"
            x2="1320"
            y2="210"
            stroke="var(--cr-bg-edge-subtle)"
            strokeWidth="1"
          />
        </g>

        {/* Lower-left architectural facet anchor */}
        <g>
          <polygon
            points="0,560 290,740 165,900 0,900"
            fill="url(#dfCrystalPlaneTop)"
          />
          <polygon
            points="0,560 155,485 290,740"
            fill="url(#dfCrystalPlaneSide)"
          />
          <polyline
            points="0,560 155,485 290,740 165,900"
            stroke="var(--cr-bg-edge-subtle)"
            strokeWidth="1"
          />
          <line
            x1="155"
            y1="485"
            x2="385"
            y2="900"
            stroke="url(#dfCrystalEdgeFade)"
            strokeWidth="1"
          />
        </g>
      </svg>
    </div>
  );
});

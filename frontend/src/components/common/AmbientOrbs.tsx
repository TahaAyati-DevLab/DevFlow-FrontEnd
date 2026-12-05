import { memo } from 'react';

/**
 * Subtle ambient glow orbs (#0A84FF and #5E5CE6) layered behind frosted glass surfaces.
 */
export const AmbientOrbs = memo(function AmbientOrbs() {
  return (
    <div className="df-ambient-layer" aria-hidden="true">
      <span className="df-ambient-orb df-ambient-orb--blue-top" />
      <span className="df-ambient-orb df-ambient-orb--indigo-mid" />
      <span className="df-ambient-orb df-ambient-orb--blue-bottom" />
    </div>
  );
});

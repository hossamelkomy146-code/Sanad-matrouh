/**
 * Central feature flags for services that can be toggled on/off at any time.
 * Flip any flag to `true` to immediately restore the service across navigation,
 * Services Hub, footer, routing, and supervisor tools.
 */
export const FEATURE_FLAGS = {
  sanadCash: false,
  sanadGameya: false,
} as const;

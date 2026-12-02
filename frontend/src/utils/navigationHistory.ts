const LAST_ROUTE_KEY = 'devflow_last_valid_route';

/**
 * Persists the most recent valid in-app route so the 404 page can return users
 * to where they came from even after a full-page URL navigation.
 */
export function saveLastValidRoute(route: string): void {
  if (!route.startsWith('/')) return;
  try {
    window.sessionStorage.setItem(LAST_ROUTE_KEY, route);
  } catch {
    // Ignore storage errors in restricted browser contexts
  }
}

/**
 * Reads the most recent valid in-app route stored in sessionStorage.
 */
export function getLastValidRoute(): string | null {
  try {
    const value = window.sessionStorage.getItem(LAST_ROUTE_KEY);
    return value && value.startsWith('/') ? value : null;
  } catch {
    return null;
  }
}

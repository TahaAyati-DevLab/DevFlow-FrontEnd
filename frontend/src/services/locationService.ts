import type { LanguageCode } from '../utils/preferencesStorage';

export interface ApproxLocation {
  city?: string;
  country?: string;
  countryCode?: string;
}

export type LocationLookupResult =
  | { status: 'ready'; location: ApproxLocation }
  | { status: 'unavailable' }
  | { status: 'error' };

const REQUEST_TIMEOUT_MS = 4500;

let cachedLocation: ApproxLocation | null = null;

function cleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanCountryCode(value: unknown): string | undefined {
  const code = cleanString(value);
  return code && /^[A-Za-z]{2}$/.test(code) ? code.toUpperCase() : undefined;
}

async function fetchJsonWithTimeout(
  url: string,
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Location lookup failed with status ${response.status}`);
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Invalid geolocation payload');
    }

    return data as Record<string, unknown>;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function extractLocationFromGeoJs(data: Record<string, unknown>): ApproxLocation | null {
  const city = cleanString(data.city);
  const country = cleanString(data.country);
  const countryCode = cleanCountryCode(data.country_code);
  if (!city && !country) return null;
  return {
    ...(city ? { city } : {}),
    ...(country ? { country } : {}),
    ...(countryCode ? { countryCode } : {}),
  };
}

function extractLocationFromIpWhoIs(data: Record<string, unknown>): ApproxLocation | null {
  if (data.success === false) return null;
  const city = cleanString(data.city);
  const country = cleanString(data.country);
  const countryCode = cleanCountryCode(data.country_code);
  if (!city && !country) return null;
  return {
    ...(city ? { city } : {}),
    ...(country ? { country } : {}),
    ...(countryCode ? { countryCode } : {}),
  };
}

/**
 * Formats non-sensitive city/country data for display in English or Persian.
 */
export function formatApproxLocation(
  location: ApproxLocation,
  language: LanguageCode
): string | null {
  let countryLabel = location.country;

  if (
    location.countryCode &&
    typeof Intl !== 'undefined' &&
    typeof Intl.DisplayNames === 'function'
  ) {
    try {
      const displayNames = new Intl.DisplayNames([language === 'fa' ? 'fa' : 'en'], {
        type: 'region',
      });
      const localized = displayNames.of(location.countryCode);
      if (localized && localized.trim()) {
        countryLabel = localized.trim();
      }
    } catch {
      // Fall back to provider-supplied country string
    }
  }

  const separator = language === 'fa' ? '، ' : ', ';
  const parts = [location.city, countryLabel].filter(
    (part): part is string => Boolean(part && part.trim())
  );

  return parts.length > 0 ? parts.join(separator) : null;
}

/**
 * Retrieves approximate non-sensitive city/country via IP geolocation without browser GPS prompts.
 */
export async function getApproximateLocation(
  signal?: AbortSignal
): Promise<LocationLookupResult> {
  if (cachedLocation) {
    return { status: 'ready', location: cachedLocation };
  }

  const providers: Array<{
    url: string;
    parse: (data: Record<string, unknown>) => ApproxLocation | null;
  }> = [
    { url: 'https://get.geojs.io/v1/ip/geo.json', parse: extractLocationFromGeoJs },
    { url: 'https://ipwho.is/', parse: extractLocationFromIpWhoIs },
  ];

  let sawSuccessfulEmptyResponse = false;

  for (const provider of providers) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const data = await fetchJsonWithTimeout(provider.url, signal);
      const parsed = provider.parse(data);
      if (parsed) {
        cachedLocation = parsed;
        return { status: 'ready', location: parsed };
      }
      sawSuccessfulEmptyResponse = true;
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError' && signal?.aborted) {
        throw error;
      }
    }
  }

  return sawSuccessfulEmptyResponse ? { status: 'unavailable' } : { status: 'error' };
}

/**
 * Resets cached geolocation state (used in automated testing).
 */
export function resetCachedApproximateLocation(): void {
  cachedLocation = null;
}

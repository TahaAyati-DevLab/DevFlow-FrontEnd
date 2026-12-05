import type { LanguageCode } from '../utils/preferencesStorage';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Converts ASCII digits inside a string to Persian numerals when active language is Persian.
 */
export function toLocalizedDigits(value: string, language: LanguageCode): string {
  if (language !== 'fa') return value;
  return value.replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/**
 * Formats integer/decimal numbers consistently according to active language.
 */
export function formatNumber(value: number, language: LanguageCode): string {
  const locale = language === 'fa' ? 'fa-IR' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

/**
 * Formats percentages cleanly without inverted punctuation in RTL.
 */
export function formatPercent(value: number, language: LanguageCode): string {
  if (language === 'fa') {
    return `${formatNumber(value, 'fa')}٪`;
  }
  return `${formatNumber(value, 'en')}%`;
}

/**
 * Formats completion ratios naturally for LTR (10/12) and RTL (۱۰ از ۱۲).
 */
export function formatRatio(
  completed: number,
  total: number,
  language: LanguageCode
): string {
  const left = formatNumber(completed, language);
  const right = formatNumber(total, language);
  return language === 'fa' ? `${left} از ${right}` : `${left}/${right}`;
}

/**
 * Formats local clock time consistently (24h Persian digits in FA, standard local time in EN).
 */
export function formatLocalTime(date: Date, language: LanguageCode): string {
  if (language === 'fa') {
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Formats current local date with proper Persian weekday-day-month-year order and Persian comma.
 */
export function formatLocalDate(date: Date, language: LanguageCode): string {
  if (language !== 'fa') {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }

  try {
    const parts = new Intl.DateTimeFormat('fa-IR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).formatToParts(date);

    const lookup: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        lookup[part.type] = part.value;
      }
    }

    if (lookup.weekday && lookup.day && lookup.month && lookup.year) {
      return `${lookup.weekday}، ${lookup.day} ${lookup.month} ${lookup.year}`;
    }
  } catch {
    // Fallback to default Intl formatting
  }

  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(date);
}

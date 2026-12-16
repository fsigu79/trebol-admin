import { PillTone } from '@shared/ui/pill.component';
import { QuoteRequestStatus, QuoteRequestType } from '../domain/models/quote-request';

/** Pill color for each status. */
export const QUOTE_REQUEST_STATUS_TONES: Readonly<Record<QuoteRequestStatus, PillTone>> = {
  new: 'accent',
  in_progress: 'caution',
  closed: 'neutral',
};

/** Pill color for each type ("Quote" / "Contact"). */
export const QUOTE_REQUEST_TYPE_TONES: Readonly<Record<QuoteRequestType, PillTone>> = {
  quote: 'brand',
  contact: 'positive',
};

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const absoluteFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeStyle: 'short' });

/** "5 minutes ago", "yesterday", "3 weeks ago". Under a minute: "just now". */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  if (Math.abs(seconds) < 60) return 'just now';
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relativeFormat.format(Math.round(seconds / size), unit);
  }
  return relativeFormat.format(Math.round(seconds / 60), 'minute');
}

/** "December 11, 2026 at 9:45 AM" (local time). */
export function absoluteDate(date: Date): string {
  return absoluteFormat.format(date);
}

let countryNames: Intl.DisplayNames | null | undefined;

/** Country name in English from the ISO code ('EC' → 'Ecuador'). If unknown, the code. */
export function countryName(code: string): string {
  if (countryNames === undefined) {
    try {
      countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
    } catch {
      countryNames = null;
    }
  }
  const upper = code.trim().toUpperCase();
  try {
    return countryNames?.of(upper) ?? upper;
  } catch {
    return upper;
  }
}

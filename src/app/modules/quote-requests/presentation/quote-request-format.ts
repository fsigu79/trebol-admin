import { PillTone } from '@shared/ui/pill.component';
import { QuoteRequestStatus, QuoteRequestType } from '../domain/models/quote-request';

/** Color de la pastilla de cada estado. */
export const QUOTE_REQUEST_STATUS_TONES: Readonly<Record<QuoteRequestStatus, PillTone>> = {
  new: 'accent',
  in_progress: 'caution',
  closed: 'neutral',
};

/** Color de la pastilla de cada tipo ("Cotización" / "Contacto"). */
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

const relativeFormat = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const absoluteFormat = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short' });

/** "hace 5 minutos", "ayer", "hace 3 semanas". Menos de un minuto: "justo ahora". */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  if (Math.abs(seconds) < 60) return 'justo ahora';
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relativeFormat.format(Math.round(seconds / size), unit);
  }
  return relativeFormat.format(Math.round(seconds / 60), 'minute');
}

/** "11 de diciembre de 2026, 9:45" (hora local). */
export function absoluteDate(date: Date): string {
  return absoluteFormat.format(date);
}

let countryNames: Intl.DisplayNames | null | undefined;

/** Nombre del país en español a partir del código ISO ('EC' → 'Ecuador'). Si no se conoce, el código. */
export function countryName(code: string): string {
  if (countryNames === undefined) {
    try {
      countryNames = new Intl.DisplayNames(['es'], { type: 'region' });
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

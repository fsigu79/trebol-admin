/**
 * Public API of the requests module: the only part other modules may use
 * (the dashboard shows requests with the same labels, colors and dates).
 */
export {
  QUOTE_REQUEST_STATUS_LABELS,
  QUOTE_REQUEST_TYPE_LABELS,
} from './domain/models/quote-request';
export {
  QUOTE_REQUEST_STATUS_TONES,
  QUOTE_REQUEST_TYPE_TONES,
  absoluteDate,
  countryName,
  relativeTime,
} from './presentation/quote-request-format';

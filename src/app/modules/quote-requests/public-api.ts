/**
 * API pública del módulo de solicitudes: lo único que otros módulos pueden usar de él
 * (el dashboard muestra las solicitudes con las mismas etiquetas, colores y fechas).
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

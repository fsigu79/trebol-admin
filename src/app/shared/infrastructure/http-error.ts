import { HttpErrorResponse } from '@angular/common/http';
import { DomainError } from '@shared/domain/domain-error';

/**
 * Traduce un error HTTP del backend a DomainError, para que la presentación solo
 * conozca errores de dominio. El backend responde `{ message: string | string[] }`.
 */
export function toDomainError(
  error: unknown,
  fallback = 'No se pudo completar la operación. Inténtalo de nuevo.',
): DomainError {
  if (error instanceof DomainError) return error;
  if (!(error instanceof HttpErrorResponse)) return new DomainError(fallback, 'UNKNOWN');

  if (error.status === 0) {
    return new DomainError('No hay conexión con el servidor.', 'NETWORK');
  }
  if (error.status === 401) {
    return new DomainError('Tu sesión expiró. Vuelve a iniciar sesión.', 'UNAUTHORIZED');
  }
  if (error.status === 403) {
    return new DomainError('No tienes permiso para esta acción.', 'FORBIDDEN');
  }
  if (error.status === 429) {
    return new DomainError('Demasiados intentos. Espera un minuto.', 'TOO_MANY_REQUESTS');
  }

  const body = error.error as { message?: unknown } | null;
  const message = Array.isArray(body?.message)
    ? body.message.join('. ')
    : typeof body?.message === 'string'
      ? body.message
      : fallback;
  return new DomainError(message, `HTTP_${error.status}`);
}

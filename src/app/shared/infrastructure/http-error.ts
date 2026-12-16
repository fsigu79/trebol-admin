import { HttpErrorResponse } from '@angular/common/http';
import { DomainError } from '@shared/domain/domain-error';

/**
 * Translates a backend HTTP error into a DomainError, so the presentation layer only
 * knows about domain errors. The backend responds with `{ message: string | string[] }`.
 */
export function toDomainError(
  error: unknown,
  fallback = "Couldn't complete the operation. Please try again.",
): DomainError {
  if (error instanceof DomainError) return error;
  if (!(error instanceof HttpErrorResponse)) return new DomainError(fallback, 'UNKNOWN');

  if (error.status === 0) {
    return new DomainError("Can't connect to the server.", 'NETWORK');
  }
  if (error.status === 401) {
    return new DomainError('Your session has expired. Please sign in again.', 'UNAUTHORIZED');
  }
  if (error.status === 403) {
    return new DomainError("You don't have permission to do this.", 'FORBIDDEN');
  }
  if (error.status === 429) {
    return new DomainError('Too many attempts. Please wait a minute.', 'TOO_MANY_REQUESTS');
  }

  const body = error.error as { message?: unknown } | null;
  const message = Array.isArray(body?.message)
    ? body.message.join('. ')
    : typeof body?.message === 'string'
      ? body.message
      : fallback;
  return new DomainError(message, `HTTP_${error.status}`);
}

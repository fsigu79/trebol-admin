import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { toDomainError } from '@shared/infrastructure/http-error';
import { AuthUser, Credentials } from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';

/**
 * Adaptador HTTP del backend: {apiUrl}/auth/login | me | logout. La cookie de sesión la envía
 * el navegador (el interceptor activa `withCredentials` para la API).
 */
@Injectable()
export class HttpAuthGateway extends AuthGateway {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  override async login(credentials: Credentials): Promise<AuthUser> {
    try {
      const dto = await firstValueFrom(
        this.http.post<{ user: AuthUser }>(`${this.baseUrl}/auth/login`, credentials),
      );
      return dto.user;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        throw new DomainError('Correo o contraseña incorrectos', 'AUTH_INVALID_CREDENTIALS');
      }
      if (error instanceof HttpErrorResponse && error.status === 429) {
        throw new DomainError(
          'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
          'AUTH_TOO_MANY_ATTEMPTS',
        );
      }
      throw toDomainError(error, 'No se pudo iniciar sesión.');
    }
  }

  override async me(): Promise<AuthUser | null> {
    try {
      return await firstValueFrom(this.http.get<AuthUser>(`${this.baseUrl}/auth/me`));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) return null;
      throw error;
    }
  }

  override async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${this.baseUrl}/auth/logout`, null));
  }
}

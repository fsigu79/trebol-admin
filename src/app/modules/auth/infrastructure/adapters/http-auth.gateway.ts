import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { toDomainError } from '@shared/infrastructure/http-error';
import {
  AuthSession,
  AuthTokens,
  AuthUser,
  Credentials,
  expiresAtFrom,
} from '../../domain/models/auth-session';
import { AuthGateway } from '../../domain/ports/auth.gateway';

/** Respuesta de POST /auth/refresh. */
interface TokenPairDto {
  accessToken: string;
  /** Segundos. */
  expiresIn: number;
  refreshToken: string;
}

/** Respuesta de POST /auth/login. */
interface LoginDto extends TokenPairDto {
  user: AuthUser;
}

/** Adaptador HTTP del backend: POST {apiUrl}/auth/login | refresh | logout. */
@Injectable()
export class HttpAuthGateway extends AuthGateway {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  override async login(credentials: Credentials): Promise<AuthSession> {
    try {
      const dto = await firstValueFrom(
        this.http.post<LoginDto>(`${this.baseUrl}/auth/login`, credentials),
      );
      return { tokens: toTokens(dto), user: dto.user };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        throw new DomainError('Correo o contraseña incorrectos', 'AUTH_INVALID_CREDENTIALS');
      }
      throw toDomainError(error, 'No se pudo iniciar sesión.');
    }
  }

  override async refresh(refreshToken: string): Promise<AuthTokens> {
    const dto = await firstValueFrom(
      this.http.post<TokenPairDto>(`${this.baseUrl}/auth/refresh`, { refreshToken }),
    );
    return toTokens(dto);
  }

  override async logout(refreshToken: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${this.baseUrl}/auth/logout`, { refreshToken }));
  }
}

function toTokens(dto: TokenPairDto): AuthTokens {
  return {
    accessToken: dto.accessToken,
    refreshToken: dto.refreshToken,
    expiresAt: expiresAtFrom(dto.expiresIn),
  };
}

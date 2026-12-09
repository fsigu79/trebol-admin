import { Injectable, signal } from '@angular/core';
import { AuthSession, AuthTokens } from '../../domain/models/auth-session';
import { SessionStore } from '../../domain/ports/session.store';

const STORAGE_KEY = 'trebol-admin.session';

/**
 * Guarda la sesión en localStorage (sobrevive a recargas) y la expone como signal para la UI.
 * El access token dura 15 min; el refresh token rota en cada uso y el backend detecta su reutilización.
 */
@Injectable()
export class LocalStorageSessionStore extends SessionStore {
  private readonly state = signal<AuthSession | null>(read());
  readonly session = this.state.asReadonly();

  override load(): AuthSession | null {
    return this.state();
  }

  override save(session: AuthSession): void {
    this.state.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  override saveTokens(tokens: AuthTokens): void {
    const current = this.state();
    if (current) this.save({ ...current, tokens });
  }

  override clear(): void {
    this.state.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }
}

function read(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AuthSession;
    const valid =
      typeof session?.tokens?.accessToken === 'string' &&
      typeof session.tokens.refreshToken === 'string' &&
      typeof session.user?.id === 'string' &&
      Array.isArray(session.user.permissions);
    return valid ? session : null;
  } catch {
    return null;
  }
}

import { Injectable, signal } from '@angular/core';
import { AuthUser } from '../../domain/models/auth-session';
import { SessionStore } from '../../domain/ports/session.store';

/** Earlier versions stored tokens here: they are removed on startup so they don't linger on disk. */
const LEGACY_STORAGE_KEY = 'trebol-admin.session';

/**
 * The session user as a signal, in memory only. There's nothing to steal in localStorage:
 * the credential is the HttpOnly cookie, which JavaScript can't read.
 */
@Injectable()
export class MemorySessionStore extends SessionStore {
  private readonly state = signal<AuthUser | null>(null);
  /** For the UI (menu, header): changes on sign in or sign out. */
  readonly user = this.state.asReadonly();

  constructor() {
    super();
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // No localStorage (strict private mode): nothing to clean up.
    }
  }

  override load(): AuthUser | null {
    return this.state();
  }

  override save(user: AuthUser): void {
    this.state.set(user);
  }

  override clear(): void {
    this.state.set(null);
  }
}

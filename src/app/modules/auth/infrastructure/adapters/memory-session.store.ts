import { Injectable, signal } from '@angular/core';
import { AuthUser } from '../../domain/models/auth-session';
import { SessionStore } from '../../domain/ports/session.store';

/** Versiones anteriores guardaban tokens aquí: se borran al arrancar para no dejarlos en el disco. */
const LEGACY_STORAGE_KEY = 'trebol-admin.session';

/**
 * El usuario de la sesión como signal, solo en memoria. No hay nada que robar en localStorage:
 * la credencial es la cookie HttpOnly, que JavaScript no puede leer.
 */
@Injectable()
export class MemorySessionStore extends SessionStore {
  private readonly state = signal<AuthUser | null>(null);
  /** Para la UI (menú, header): cambia al iniciar o cerrar sesión. */
  readonly user = this.state.asReadonly();

  constructor() {
    super();
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Sin localStorage (modo privado estricto): no hay nada que limpiar.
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

import { Injectable, signal } from '@angular/core';
import { CurrentSession, SessionUser } from '@core/session/current-session';

/**
 * SOLO DESARROLLO (`environment.devAuthBypass`): una sesión fija con todos los permisos,
 * para usar el panel sin login. El backend debe tener `AUTH_DEV_BYPASS=true`, que deja
 * pasar las peticiones sin token. El build de producción nunca la usa.
 */
@Injectable()
export class DevBypassSession extends CurrentSession {
  override readonly user = signal<SessionUser>({
    id: '00000000-0000-4000-8000-000000000000',
    email: 'dev@localhost',
    firstName: 'Acceso',
    lastName: 'directo (desarrollo)',
    avatarUrl: null,
    roles: ['SUPER_ADMIN'],
    permissions: [],
  }).asReadonly();

  override hasPermission(): boolean {
    return true;
  }

  /** Sin sesión real no hay nada que cerrar. */
  override async logout(): Promise<void> {}
}

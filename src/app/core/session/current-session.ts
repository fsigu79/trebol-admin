import { Signal } from '@angular/core';

/** El usuario con sesión, como lo necesitan el layout y el menú. */
export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  roles: string[];
  /** Códigos del catálogo del backend (p. ej. 'site-content.update'). SUPER_ADMIN los trae todos. */
  permissions: string[];
}

/**
 * Puerto que `core` necesita de la sesión (header, menú). Lo implementa el módulo auth
 * (`provideAuth()`), así `core` no depende de ningún módulo.
 */
export abstract class CurrentSession {
  abstract readonly user: Signal<SessionUser | null>;
  abstract hasPermission(permission: string): boolean;
  /** Cierra la sesión en el backend y vuelve al login. */
  abstract logout(): Promise<void>;
  /** Vuelve a leer el usuario (roles y permisos) del backend, p. ej. tras editar el propio rol. */
  abstract refresh(): Promise<void>;
}

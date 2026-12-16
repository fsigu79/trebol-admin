import { Signal } from '@angular/core';

/** The signed-in user, as the layout and the menu need it. */
export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  roles: string[];
  /** Codes from the backend catalog (e.g. 'site-content.update'). SUPER_ADMIN has all of them. */
  permissions: string[];
}

/**
 * Port that `core` needs from the session (header, menu). Implemented by the auth module
 * (`provideAuth()`), so `core` doesn't depend on any module.
 */
export abstract class CurrentSession {
  abstract readonly user: Signal<SessionUser | null>;
  abstract hasPermission(permission: string): boolean;
  /** Signs out on the backend and goes back to the login page. */
  abstract logout(): Promise<void>;
  /** Re-reads the user (roles and permissions) from the backend, e.g. after editing your own role. */
  abstract refresh(): Promise<void>;
}

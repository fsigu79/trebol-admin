import { Injectable, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CurrentSession, SessionUser } from '@core/session/current-session';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import { hasPermission } from '../domain/models/auth-session';
import { LocalStorageSessionStore } from './adapters/local-storage-session.store';

/** Implementa el puerto CurrentSession de core con la sesión del módulo auth. */
@Injectable()
export class AuthSessionFacade extends CurrentSession {
  private readonly store = inject(LocalStorageSessionStore);
  private readonly logoutUseCase = inject(LogoutUseCase);
  private readonly router = inject(Router);

  override readonly user = computed<SessionUser | null>(() => this.store.session()?.user ?? null);

  override hasPermission(permission: string): boolean {
    const user = this.user();
    return !!user && hasPermission(user, permission);
  }

  override async logout(): Promise<void> {
    await this.logoutUseCase.execute();
    await this.router.navigate(['/auth/login']);
  }
}

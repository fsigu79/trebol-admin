import { Injectable, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CurrentSession, SessionUser } from '@core/session/current-session';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import { RestoreSessionUseCase } from '../application/use-cases/restore-session.use-case';
import { hasPermission } from '../domain/models/auth-session';
import { MemorySessionStore } from './adapters/memory-session.store';

/** Implementa el puerto CurrentSession de core con la sesión del módulo auth. */
@Injectable()
export class AuthSessionFacade extends CurrentSession {
  private readonly store = inject(MemorySessionStore);
  private readonly logoutUseCase = inject(LogoutUseCase);
  private readonly restoreSession = inject(RestoreSessionUseCase);
  private readonly router = inject(Router);

  override readonly user = computed<SessionUser | null>(() => this.store.user());

  override hasPermission(permission: string): boolean {
    const user = this.user();
    return !!user && hasPermission(user, permission);
  }

  override async refresh(): Promise<void> {
    await this.restoreSession.execute();
  }

  override async logout(): Promise<void> {
    await this.logoutUseCase.execute();
    await this.router.navigate(['/auth/login']);
  }
}

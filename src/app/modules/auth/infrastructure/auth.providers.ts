import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { CurrentSession } from '@core/session/current-session';
import { LoginUseCase } from '../application/use-cases/login.use-case';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import { RestoreSessionUseCase } from '../application/use-cases/restore-session.use-case';
import { AuthGateway } from '../domain/ports/auth.gateway';
import { SessionStore } from '../domain/ports/session.store';
import { HttpAuthGateway } from './adapters/http-auth.gateway';
import { MemorySessionStore } from './adapters/memory-session.store';
import { AuthSessionFacade } from './auth-session.facade';

/**
 * Composition root de auth. Se registra en app.config (no en una ruta) porque la sesión,
 * el interceptor y los guards se usan en toda la app.
 */
export function provideAuth(): EnvironmentProviders {
  return makeEnvironmentProviders([
    MemorySessionStore,
    { provide: SessionStore, useExisting: MemorySessionStore },
    { provide: AuthGateway, useClass: HttpAuthGateway },
    {
      provide: LoginUseCase,
      useFactory: (g: AuthGateway, s: SessionStore) => new LoginUseCase(g, s),
      deps: [AuthGateway, SessionStore],
    },
    {
      provide: LogoutUseCase,
      useFactory: (g: AuthGateway, s: SessionStore) => new LogoutUseCase(g, s),
      deps: [AuthGateway, SessionStore],
    },
    {
      provide: RestoreSessionUseCase,
      useFactory: (g: AuthGateway, s: SessionStore) => new RestoreSessionUseCase(g, s),
      deps: [AuthGateway, SessionStore],
    },
    { provide: CurrentSession, useClass: AuthSessionFacade },
    // Antes de la primera navegación: así los guards ya saben si hay sesión.
    provideAppInitializer(() => inject(RestoreSessionUseCase).execute()),
  ]);
}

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
 * Auth composition root. Registered in app.config (not in a route) because the session,
 * the interceptor and the guards are used across the whole app.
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
    // Before the first navigation: so the guards already know whether there is a session.
    provideAppInitializer(() => inject(RestoreSessionUseCase).execute()),
  ]);
}

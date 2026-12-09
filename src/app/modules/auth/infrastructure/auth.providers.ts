import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { CurrentSession } from '@core/session/current-session';
import { LoginUseCase } from '../application/use-cases/login.use-case';
import { LogoutUseCase } from '../application/use-cases/logout.use-case';
import { RefreshSessionUseCase } from '../application/use-cases/refresh-session.use-case';
import { AuthGateway } from '../domain/ports/auth.gateway';
import { SessionStore } from '../domain/ports/session.store';
import { HttpAuthGateway } from './adapters/http-auth.gateway';
import { LocalStorageSessionStore } from './adapters/local-storage-session.store';
import { environment } from '@env/environment';
import { AuthSessionFacade } from './auth-session.facade';
import { DevBypassSession } from './dev-bypass-session';

/**
 * Composition root de auth. Se registra en app.config (no en una ruta) porque la sesión,
 * el interceptor y los guards se usan en toda la app.
 */
export function provideAuth(): EnvironmentProviders {
  return makeEnvironmentProviders([
    LocalStorageSessionStore,
    { provide: SessionStore, useExisting: LocalStorageSessionStore },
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
      // Una sola instancia: comparte la renovación en curso entre peticiones simultáneas.
      provide: RefreshSessionUseCase,
      useFactory: (g: AuthGateway, s: SessionStore) => new RefreshSessionUseCase(g, s),
      deps: [AuthGateway, SessionStore],
    },
    // devAuthBypass solo existe en environment.development.ts: el build de producción usa la sesión real.
    { provide: CurrentSession, useClass: environment.devAuthBypass ? DevBypassSession : AuthSessionFacade },
  ]);
}

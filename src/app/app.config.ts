import {
  ApplicationConfig,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';

import { authInterceptor } from '@modules/auth/infrastructure/auth.interceptor';
import { provideAuth } from '@modules/auth/infrastructure/auth.providers';
import { provideProductsNavBadge } from '@modules/products/infrastructure/products-nav-badge';
import { provideQuoteRequestsNavBadge } from '@modules/quote-requests/infrastructure/quote-requests-nav-badge';
import { routes } from './app.routes';


export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withComponentInputBinding(),
    ),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // Global session: used by the interceptor, the guards, the header and the menu.
    provideAuth(),
    importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
    // Side menu counters (each module registers its own).
    provideProductsNavBadge(),
    provideQuoteRequestsNavBadge(),
  ],
};

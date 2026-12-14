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
    // Sesión global: la usan el interceptor, los guards, el header y el menú.
    provideAuth(),
    importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
    // Contadores del menú lateral (cada módulo registra el suyo).
    provideProductsNavBadge(),
    provideQuoteRequestsNavBadge(),
  ],
};

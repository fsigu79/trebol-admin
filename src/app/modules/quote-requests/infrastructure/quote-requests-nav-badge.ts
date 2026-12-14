import { HttpClient } from '@angular/common/http';
import { Provider, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { NAV_BADGE_SOURCES, NavBadgeSource } from '@core/navigation/nav-badges';
import { CurrentSession } from '@core/session/current-session';

/** Contador "Solicitudes (N nuevas)" del menú lateral; sin nuevas no se muestra. Se registra en app.config.ts. */
export function provideQuoteRequestsNavBadge(): Provider {
  return {
    provide: NAV_BADGE_SOURCES,
    multi: true,
    useFactory: (): NavBadgeSource => {
      const http = inject(HttpClient);
      const url = `${inject(API_BASE_URL)}/quote-requests`;
      const session = inject(CurrentSession);
      return {
        key: 'quote-requests',
        route: '/quote-requests',
        load: async () => {
          if (!session.hasPermission('quote-requests.read')) return null;
          // Los totales por estado vienen en cualquier página: se pide la más chica.
          const page = await firstValueFrom(
            http.get<{ counts?: { new?: number } }>(url, { params: { page: 1, pageSize: 1 } }),
          );
          return page.counts?.new || null;
        },
      };
    },
  };
}

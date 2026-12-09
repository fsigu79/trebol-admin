import { HttpClient } from '@angular/common/http';
import { Provider, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { NAV_BADGE_SOURCES, NavBadgeSource } from '@core/navigation/nav-badges';
import { CurrentSession } from '@core/session/current-session';

/** Contador "Productos (N)" del menú lateral. Se registra en app.config.ts. */
export function provideProductsNavBadge(): Provider {
  return {
    provide: NAV_BADGE_SOURCES,
    multi: true,
    useFactory: (): NavBadgeSource => {
      const http = inject(HttpClient);
      const url = `${inject(API_BASE_URL)}/products`;
      const session = inject(CurrentSession);
      return {
        key: 'products',
        route: '/products',
        load: async () =>
          session.hasPermission('products.read') ? (await firstValueFrom(http.get<unknown[]>(url))).length : null,
      };
    },
  };
}

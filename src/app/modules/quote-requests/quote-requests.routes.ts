import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideQuoteRequests } from './infrastructure/quote-requests.providers';

/**
 * Site requests: quotes and contact messages (mounted at /quote-requests). Requires quote-requests.read;
 * the backend validates status changes and deletes (and the page hides those controls without permission).
 */
export const QUOTE_REQUESTS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('quote-requests.read')],
    providers: [provideQuoteRequests()],
    children: [
      {
        path: '',
        title: 'Requests · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/quote-requests/quote-requests.page').then((m) => m.QuoteRequestsPage),
      },
      {
        path: ':id',
        title: 'Request · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/quote-request-detail/quote-request-detail.page').then(
            (m) => m.QuoteRequestDetailPage,
          ),
      },
    ],
  },
];

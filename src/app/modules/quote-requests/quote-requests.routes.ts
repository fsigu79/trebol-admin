import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideQuoteRequests } from './infrastructure/quote-requests.providers';

/**
 * Solicitudes del sitio: cotizaciones y mensajes de contacto (montado en /quote-requests). Requiere quote-requests.read;
 * cambiar el estado y borrar lo valida el backend (y la página oculta esos controles sin permiso).
 */
export const QUOTE_REQUESTS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('quote-requests.read')],
    providers: [provideQuoteRequests()],
    children: [
      {
        path: '',
        title: 'Solicitudes · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/quote-requests/quote-requests.page').then((m) => m.QuoteRequestsPage),
      },
      {
        path: ':id',
        title: 'Solicitud · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/quote-request-detail/quote-request-detail.page').then(
            (m) => m.QuoteRequestDetailPage,
          ),
      },
    ],
  },
];

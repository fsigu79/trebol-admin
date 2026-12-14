import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideSiteContent } from './infrastructure/site-content.providers';

/**
 * Contenido del sitio web (montado en /site), organizado por página del sitio.
 * Home: hero (carrusel), product lines (grilla), Our Origin, certificaciones y How to buy.
 * Legal: Privacy Policy y Terms of Use. Requiere el permiso site-content.update.
 */
export const SITE_CONTENT_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard('site-content.update')],
    providers: [provideSiteContent()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home/hero' },
      { path: 'hero', pathMatch: 'full', redirectTo: 'home/hero' }, // URL anterior
      {
        path: 'home/hero',
        children: [
          {
            path: '',
            title: 'Home · Hero · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/hero-slides/hero-slides.page').then((m) => m.HeroSlidesPage),
          },
          {
            // ':id' = 'new' para crear; así, al crear, pasar al id nuevo reutiliza el mismo componente.
            path: ':id',
            title: 'Home · Hero · Slide · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/hero-slide-editor/hero-slide-editor.page').then(
                (m) => m.HeroSlideEditorPage,
              ),
          },
        ],
      },
      {
        path: 'home/product-lines',
        children: [
          {
            path: '',
            title: 'Home · Product lines · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/product-lines/product-lines.page').then((m) => m.ProductLinesPage),
          },
          {
            path: ':id',
            title: 'Home · Product lines · Línea · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/product-line-editor/product-line-editor.page').then(
                (m) => m.ProductLineEditorPage,
              ),
          },
        ],
      },
      {
        path: 'home/origin',
        title: 'Home · Our Origin · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/origin-section/origin-section.page').then((m) => m.OriginSectionPage),
      },
      {
        path: 'home/certifications',
        title: 'Home · Certificaciones · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/certifications-section/certifications-section.page').then(
            (m) => m.CertificationsSectionPage,
          ),
      },
      {
        path: 'home/how-to-buy',
        title: 'Home · How to buy · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/how-to-buy-section/how-to-buy-section.page').then(
            (m) => m.HowToBuySectionPage,
          ),
      },
      { path: 'legal', pathMatch: 'full', redirectTo: 'legal/privacy-policy' },
      {
        // data.kind llega a la página como input (withComponentInputBinding).
        path: 'legal/privacy-policy',
        title: 'Legal · Privacy Policy · Trébol Admin',
        data: { kind: 'privacy-policy' },
        loadComponent: () =>
          import('./presentation/pages/legal-document/legal-document.page').then((m) => m.LegalDocumentPage),
      },
      {
        path: 'legal/terms-of-use',
        title: 'Legal · Terms of Use · Trébol Admin',
        data: { kind: 'terms-of-use' },
        loadComponent: () =>
          import('./presentation/pages/legal-document/legal-document.page').then((m) => m.LegalDocumentPage),
      },
    ],
  },
];

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideSiteContent } from './infrastructure/site-content.providers';

/**
 * Website content (mounted at /site), organized by site page.
 * Home: hero (carousel), product lines (grid), Our Origin, certifications and How to buy.
 * Our Farm: texts, images and videos. Quality: texts and images. How to Buy: texts, steps and banner. Catalog (Shop all and categories): banner. FAQ: sections, questions and banner. Contact Us: banner, sales team and hours. Legal: Privacy Policy and Terms of Use.
 * Each page requires its own permission (site-home.read, site-farm.read…); saving needs its .update.
 */
export const SITE_CONTENT_ROUTES: Routes = [
  {
    path: '',
    providers: [provideSiteContent()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home/hero' },
      { path: 'hero', pathMatch: 'full', redirectTo: 'home/hero' }, // Old URL
      {
        path: 'home/hero',
        canActivate: [permissionGuard('site-home.read')],
        children: [
          {
            path: '',
            title: 'Home · Hero · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/hero-slides/hero-slides.page').then((m) => m.HeroSlidesPage),
          },
          {
            // ':id' = 'new' to create; that way, after creating, moving to the new id reuses the same component.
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
        canActivate: [permissionGuard('site-home.read')],
        children: [
          {
            path: '',
            title: 'Home · Product lines · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/product-lines/product-lines.page').then((m) => m.ProductLinesPage),
          },
          {
            path: ':id',
            title: 'Home · Product lines · Line · Trébol Admin',
            loadComponent: () =>
              import('./presentation/pages/product-line-editor/product-line-editor.page').then(
                (m) => m.ProductLineEditorPage,
              ),
          },
        ],
      },
      {
        path: 'home/origin',
        canActivate: [permissionGuard('site-home.read')],
        title: 'Home · Our Origin · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/origin-section/origin-section.page').then((m) => m.OriginSectionPage),
      },
      {
        path: 'home/certifications',
        canActivate: [permissionGuard('site-home.read')],
        title: 'Home · Certifications · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/certifications-section/certifications-section.page').then(
            (m) => m.CertificationsSectionPage,
          ),
      },
      {
        path: 'home/how-to-buy',
        canActivate: [permissionGuard('site-home.read')],
        title: 'Home · How to buy · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/how-to-buy-section/how-to-buy-section.page').then(
            (m) => m.HowToBuySectionPage,
          ),
      },
      {
        path: 'farm',
        canActivate: [permissionGuard('site-farm.read')],
        title: 'Our Farm · Trébol Admin',
        loadComponent: () => import('./presentation/pages/farm-page/farm-page.page').then((m) => m.FarmPagePage),
      },
      {
        path: 'quality',
        canActivate: [permissionGuard('site-quality.read')],
        title: 'Quality · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/quality-page/quality-page.page').then((m) => m.QualityPagePage),
      },
      {
        path: 'how-to-buy',
        canActivate: [permissionGuard('site-how-to-buy.read')],
        title: 'How to Buy · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/how-to-buy-page/how-to-buy-page.page').then((m) => m.HowToBuyPagePage),
      },
      {
        path: 'catalog',
        canActivate: [permissionGuard('site-catalog.read')],
        title: 'Catalog · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/catalog-page/catalog-page.page').then((m) => m.CatalogPagePage),
      },
      {
        path: 'faq',
        canActivate: [permissionGuard('site-faq.read')],
        title: 'FAQ · Trébol Admin',
        loadComponent: () => import('./presentation/pages/faq-page/faq-page.page').then((m) => m.FaqPagePage),
      },
      {
        path: 'contact',
        canActivate: [permissionGuard('site-contact.read')],
        title: 'Contact Us · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/contact-page/contact-page.page').then((m) => m.ContactPagePage),
      },
      { path: 'legal', pathMatch: 'full', redirectTo: 'legal/privacy-policy' },
      {
        // data.kind reaches the page as an input (withComponentInputBinding).
        path: 'legal/privacy-policy',
        canActivate: [permissionGuard('site-legal.read')],
        title: 'Legal · Privacy Policy · Trébol Admin',
        data: { kind: 'privacy-policy' },
        loadComponent: () =>
          import('./presentation/pages/legal-document/legal-document.page').then((m) => m.LegalDocumentPage),
      },
      {
        path: 'legal/terms-of-use',
        canActivate: [permissionGuard('site-legal.read')],
        title: 'Legal · Terms of Use · Trébol Admin',
        data: { kind: 'terms-of-use' },
        loadComponent: () =>
          import('./presentation/pages/legal-document/legal-document.page').then((m) => m.LegalDocumentPage),
      },
    ],
  },
];

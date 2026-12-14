import { importProvidersFrom, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import {
  LoadCatalogHealthUseCase,
  LoadRequestsOverviewUseCase,
  RequestsOverview,
} from '../../../application/use-cases/dashboard.use-cases';
import { CatalogHealth } from '../../../domain/models/dashboard';
import { DashboardPage } from './dashboard.page';

const overview: RequestsOverview = {
  stats: {
    months: [
      { month: '2026-11', quote: 2, contact: 0 },
      { month: '2026-12', quote: 3, contact: 2 },
    ],
    topProducts: [{ productId: 'p1', name: 'Freedom Rose', requests: 4 }],
    topCountries: [{ country: 'NL', requests: 3 }],
    importsFromEcuador: { yes: 3, no: 2 },
  },
  inbox: {
    recent: [
      {
        id: 'q1', reference: 'TR-00007', type: 'quote', firstName: 'Ana', lastName: 'Torres', company: 'Bloom',
        country: 'US', status: 'new', createdAt: new Date(), itemCount: 2,
      },
    ],
    counts: { new: 4, in_progress: 1, closed: 0 },
    typeCounts: { quote: 3, contact: 2 },
  },
};

const health: CatalogHealth = {
  total: 6, published: 5, hidden: 1, bestSellers: 2, withoutPhoto: 1, withoutCategory: 0,
  activeCategories: 2, totalCategories: 3, byCategory: [{ id: 'c1', name: 'Rosas', products: 6 }],
};

async function setup(permissions: string[], requests: () => Promise<RequestsOverview> = async () => overview) {
  const loadRequests = vi.fn(requests);
  const loadCatalog = vi.fn(async () => health);
  TestBed.configureTestingModule({
    imports: [DashboardPage],
    providers: [
      provideRouter([]),
      importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
      {
        provide: CurrentSession,
        useValue: {
          user: signal({ firstName: 'María' }),
          hasPermission: (p: string) => permissions.includes(p),
        },
      },
      { provide: LoadRequestsOverviewUseCase, useValue: { execute: loadRequests } },
      { provide: LoadCatalogHealthUseCase, useValue: { execute: loadCatalog } },
    ],
  });
  const fixture = TestBed.createComponent(DashboardPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, loadRequests, loadCatalog };
}

describe('DashboardPage', () => {
  it('con todos los permisos muestra la bandeja, el gráfico, los rankings y el catálogo', async () => {
    const { el, loadCatalog } = await setup(['quote-requests.read', 'products.read', 'categories.read']);
    const text = el.textContent!;
    expect(text).toContain('María');
    expect(text).toContain('Nuevas por atender');
    expect(text).toContain('Solicitudes por mes');
    expect(text).toContain('Freedom Rose');
    expect(text).toContain('TR-00007');
    expect(text).toContain('60%'); // 3 de 5 importan de Ecuador
    expect(text).toContain('+3 vs. mes anterior (2)'); // 5 este mes, 2 el anterior
    expect(text).toContain('Productos por categoría');
    expect(loadCatalog).toHaveBeenCalledWith(true);
    expect(el.querySelector('a[href="/quote-requests/q1"]')).not.toBeNull();
  });

  it('sin permisos de solicitudes no las pide ni las muestra', async () => {
    const { el, loadRequests, loadCatalog } = await setup(['products.read']);
    expect(loadRequests).not.toHaveBeenCalled();
    expect(loadCatalog).toHaveBeenCalledWith(false);
    expect(el.textContent).not.toContain('Solicitudes por mes');
    expect(el.textContent).toContain('Estado del catálogo');
    expect(el.textContent).not.toContain('Productos por categoría');
  });

  it('sin ningún permiso de lectura explica qué pasa', async () => {
    const { el } = await setup([]);
    expect(el.textContent).toContain('Tu rol todavía no tiene permisos');
  });

  it('si fallan las solicitudes muestra el error y permite reintentar', async () => {
    let fail = true;
    const { fixture, el, loadRequests } = await setup(['quote-requests.read'], async () => {
      if (fail) throw new DomainError('No hay conexión con el servidor.', 'NETWORK');
      return overview;
    });
    expect(el.textContent).toContain('No hay conexión con el servidor.');
    fail = false;
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(loadRequests).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Solicitudes por mes');
  });
});

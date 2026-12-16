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
  activeCategories: 2, totalCategories: 3, byCategory: [{ id: 'c1', name: 'Roses', products: 6 }],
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
  it('with all permissions shows the inbox, the chart, the rankings and the catalog', async () => {
    const { el, loadCatalog } = await setup(['quote-requests.read', 'products.read', 'categories.read']);
    const text = el.textContent!;
    expect(text).toContain('María');
    expect(text).toContain('New, awaiting reply');
    expect(text).toContain('Requests per month');
    expect(text).toContain('Freedom Rose');
    expect(text).toContain('TR-00007');
    expect(text).toContain('60%'); // 3 of 5 import from Ecuador
    expect(text).toContain('+3 vs. last month (2)'); // 5 this month, 2 the previous one
    expect(text).toContain('Products by category');
    expect(loadCatalog).toHaveBeenCalledWith(true);
    expect(el.querySelector('a[href="/quote-requests/q1"]')).not.toBeNull();
  });

  it('without request permissions does not load or show them', async () => {
    const { el, loadRequests, loadCatalog } = await setup(['products.read']);
    expect(loadRequests).not.toHaveBeenCalled();
    expect(loadCatalog).toHaveBeenCalledWith(false);
    expect(el.textContent).not.toContain('Requests per month');
    expect(el.textContent).toContain('Catalog status');
    expect(el.textContent).not.toContain('Products by category');
  });

  it('without any read permission explains what is going on', async () => {
    const { el } = await setup([]);
    expect(el.textContent).toContain("Your role doesn't have permission");
  });

  it('if requests fail shows the error and allows retrying', async () => {
    let fail = true;
    const { fixture, el, loadRequests } = await setup(['quote-requests.read'], async () => {
      if (fail) throw new DomainError("Can't connect to the server.", 'NETWORK');
      return overview;
    });
    expect(el.textContent).toContain("Can't connect to the server.");
    fail = false;
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(loadRequests).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Requests per month');
  });
});

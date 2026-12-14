import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { DashboardRepository } from '../../domain/ports/dashboard.repository';
import { HttpDashboardRepository } from './http-dashboard.repository';

const API = 'http://api.test/api';

describe('HttpDashboardRepository', () => {
  let repo: DashboardRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: DashboardRepository, useClass: HttpDashboardRepository },
      ],
    });
    repo = TestBed.inject(DashboardRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide las estadísticas a /quote-requests/stats', async () => {
    const pending = repo.requestStats();
    const body = { months: [{ month: '2026-12', quote: 2, contact: 1 }], topProducts: [], topCountries: [], importsFromEcuador: { yes: 1, no: 2 } };
    http.expectOne(`${API}/quote-requests/stats`).flush(body);
    expect(await pending).toEqual(body);
  });

  it('bandeja: primera página con el límite, fechas convertidas y tipo por defecto', async () => {
    const pending = repo.inbox(5);
    const req = http.expectOne((r) => r.url === `${API}/quote-requests`);
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('5');
    req.flush({
      items: [
        {
          id: 'q1', reference: 'TR-00001', firstName: 'Ana', lastName: 'Torres', company: null, country: 'US',
          status: 'new', createdAt: '2026-12-10T10:00:00Z', itemCount: 2, email: 'x@y.z',
        },
      ],
      counts: { new: 1, in_progress: 0, closed: 0 },
    });
    const inbox = await pending;
    expect(inbox.recent[0].createdAt).toEqual(new Date('2026-12-10T10:00:00Z'));
    expect(inbox.recent[0].type).toBe('quote');
    expect(inbox.typeCounts).toEqual({ quote: 0, contact: 0 });
  });

  it('productos: solo lo que usa el dashboard, con la cantidad de fotos', async () => {
    const pending = repo.products();
    http.expectOne(`${API}/products`).flush([
      { id: 'p1', name: 'Rosa', isActive: true, isBestSeller: true, images: [{ id: 'i1' }, { id: 'i2' }], categoryId: 'c1', colors: [] },
    ]);
    expect(await pending).toEqual([
      { id: 'p1', name: 'Rosa', isActive: true, isBestSeller: true, imageCount: 2, categoryId: 'c1' },
    ]);
  });

  it('traduce un 403 a DomainError', async () => {
    const pending = repo.categories();
    http.expectOne(`${API}/categories`).flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    await expect(pending).rejects.toBeInstanceOf(DomainError);
  });
});

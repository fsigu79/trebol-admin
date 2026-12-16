import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { QuoteRequestRepository } from '../../domain/ports/quote-request.repository';
import { HttpQuoteRequestRepository } from './http-quote-request.repository';

const API = 'http://api.test/api';

const dto = (extra: object = {}) => ({
  id: 'q1',
  number: 4,
  reference: 'TR-00004',
  type: 'quote',
  firstName: 'Ana',
  lastName: 'Torres',
  company: 'Flores Ana LLC',
  email: 'ana@example.com',
  country: 'US',
  phone: '+15551234567',
  importsFromEcuador: true,
  message: 'Hello\nI need prices',
  status: 'new',
  createdAt: '2026-12-10T10:00:00Z',
  updatedAt: '2026-12-10T11:00:00Z',
  itemCount: 2,
  ...extra,
});

describe('HttpQuoteRequestRepository', () => {
  let repo: QuoteRequestRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: QuoteRequestRepository, useClass: HttpQuoteRequestRepository },
      ],
    });
    repo = TestBed.inject(QuoteRequestRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists with status, type, page and size in the query, and converts the dates', async () => {
    const pending = repo.list({ status: 'in_progress', type: 'contact', page: 2, pageSize: 20 });
    const req = http.expectOne((r) => r.url === `${API}/quote-requests`);
    expect(req.request.params.get('status')).toBe('in_progress');
    expect(req.request.params.get('type')).toBe('contact');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('20');
    req.flush({
      items: [dto({ type: 'contact', itemCount: 0 })],
      total: 21,
      page: 2,
      pageSize: 20,
      counts: { new: 3, in_progress: 21, closed: 1 },
      typeCounts: { quote: 4, contact: 21 },
    });
    const page = await pending;
    expect(page.items[0].type).toBe('contact');
    expect(page.typeCounts).toEqual({ quote: 4, contact: 21 });
    expect(page.items[0].createdAt).toEqual(new Date('2026-12-10T10:00:00Z'));
    expect(page.items[0].itemCount).toBe(0);
    expect(page.items[0]).toMatchObject({ number: 4, reference: 'TR-00004' });
    expect(page.counts).toEqual({ new: 3, in_progress: 21, closed: 1 });
    expect(page.total).toBe(21);
  });

  it('without status or type sends no filters; without typeCounts or type uses 0 and "quote"', async () => {
    const pending = repo.list({ page: 1, pageSize: 20 });
    const req = http.expectOne((r) => r.url === `${API}/quote-requests`);
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('type')).toBe(false);
    req.flush({ items: [dto({ type: undefined })], total: 1, page: 1, pageSize: 20, counts: { new: 1, in_progress: 0, closed: 0 } });
    const page = await pending;
    expect(page.items[0].type).toBe('quote');
    expect(page.typeCounts).toEqual({ quote: 0, contact: 0 });
  });

  it('the detail brings products in order, including deleted ones (productId null)', async () => {
    const pending = repo.get('q1');
    http.expectOne(`${API}/quote-requests/q1`).flush(
      dto({
        itemCount: undefined,
        items: [
          {
            productId: 'p1',
            productName: 'Freedom',
            productSlug: 'freedom',
            categoryName: 'Roses',
            product: {
              id: 'p1',
              isPublished: true,
              imageUrl: 'https://cdn/p1.png',
              colors: [{ name: 'Red', hex: '#B91C1C' }],
              stemLengths: [{ label: '60 cm' }],
              boxes: [{ name: 'QB', stemsPerBox: 100 }],
              specs: [{ label: 'Head size', value: '5.5 cm' }],
            },
          },
          { productId: null, productName: 'Old', productSlug: 'old', categoryName: null, product: null },
          // An older backend doesn't send the product data.
          { productId: 'p2', productName: 'Mix', productSlug: 'mix', categoryName: null },
        ],
      }),
    );
    const request = await pending;
    expect(request.items.map((i) => i.productId)).toEqual(['p1', null, 'p2']);
    expect(request.items[0].product).toEqual({
      id: 'p1',
      isPublished: true,
      imageUrl: 'https://cdn/p1.png',
      colors: [{ name: 'Red', hex: '#B91C1C' }],
      stemLengths: [{ label: '60 cm', detail: null }],
      boxes: [{ name: 'QB', detail: null, stemsPerBox: 100 }],
      specs: [{ label: 'Head size', value: '5.5 cm' }],
    });
    expect(request.items.map((i) => i.product === null)).toEqual([false, true, true]);
    expect(request.itemCount).toBe(3);
    expect(request).toMatchObject({ number: 4, reference: 'TR-00004' });
    expect(request.message).toBe('Hello\nI need prices');
  });

  it('changes the status with PATCH and deletes with DELETE', async () => {
    const patched = repo.setStatus('q1', 'closed');
    const patch = http.expectOne(`${API}/quote-requests/q1`);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'closed' });
    patch.flush(dto({ status: 'closed', items: [] }));
    expect((await patched).status).toBe('closed');

    const removed = repo.remove('q1');
    const del = http.expectOne(`${API}/quote-requests/q1`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await expect(removed).resolves.toBeUndefined();
  });

  it('a 404 arrives as a DomainError with the backend message', async () => {
    const pending = repo.get('nope');
    http
      .expectOne(`${API}/quote-requests/nope`)
      .flush({ message: 'Quote request not found' }, { status: 404, statusText: 'Not Found' });
    await expect(pending).rejects.toEqual(new DomainError('Quote request not found', 'HTTP_404'));
  });
});

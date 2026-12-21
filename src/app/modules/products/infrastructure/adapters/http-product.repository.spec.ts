import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@core/config/api.config';
import { PRODUCT_SLUG_TAKEN } from '../../domain/models/product';
import { ProductRepository } from '../../domain/ports/product.repository';
import { HttpProductRepository } from './http-product.repository';

const API = 'http://api.test/api';

const dto = (extra: object = {}) => ({
  id: 'p1',
  name: 'Freedom',
  isActive: true,
  isBestSeller: false,
  categoryId: null,
  category: null,
  position: 0,
  images: [],
  updatedAt: '2026-12-09T10:00:00Z',
  ...extra,
});

describe('HttpProductRepository (variations)', () => {
  let repo: ProductRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: ProductRepository, useClass: HttpProductRepository },
      ],
    });
    repo = TestBed.inject(ProductRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads colors, stem lengths and boxes in order', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(
      dto({
        colors: [{ id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false }],
        stemLengths: [{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }],
        boxes: [
          { boxTypeId: 'eb', name: 'EB 90CM', detail: null, isActive: true, stemsPerBox: 100, stemsPerBunch: null },
          { boxTypeId: 'eb', name: 'EB 90CM', detail: null, isActive: true, stemsPerBox: 120, stemsPerBunch: null },
        ],
      }),
    );
    const product = await pending;
    expect(product.colors).toEqual([{ id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false }]);
    expect(product.stemLengths).toEqual([{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }]);
    expect(product.boxes.map((b) => b.stemsPerBox)).toEqual([100, 120]);
  });

  it('without variations in the response, they stay empty', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(dto());
    const product = await pending;
    expect([product.colors, product.stemLengths, product.boxes]).toEqual([[], [], []]);
  });

  it('the PUT sends variations only if included', async () => {
    const content = { name: 'Freedom', isActive: true, isBestSeller: false, categoryId: null };
    const withVariations = repo.update('p1', {
      ...content,
      colorIds: ['red'],
      stemLengthIds: [],
      boxes: [{ boxTypeId: 'eb', stemsPerBox: 100 }],
    });
    const first = http.expectOne(`${API}/products/p1`);
    expect(first.request.method).toBe('PUT');
    expect(first.request.body).toEqual({
      ...content,
      colorIds: ['red'],
      stemLengthIds: [],
      boxes: [{ boxTypeId: 'eb', stemsPerBox: 100 }],
    });
    first.flush(dto());
    await withVariations;

    const onlyContent = repo.update('p1', content);
    const second = http.expectOne(`${API}/products/p1`);
    expect(second.request.body).toEqual(content);
    second.flush(dto());
    await onlyContent;
  });
  it('reads the product page (slug, subtitle, description and details in order)', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(
      dto({
        slug: 'freedom-rose',
        subtitle: 'Una rosa',
        description: 'Uno.\n\nDos.',
        specs: [
          { label: 'Type', value: 'Rose' },
          { label: 'Vase Life', value: '15 days' },
        ],
      }),
    );
    expect(await pending).toMatchObject({
      slug: 'freedom-rose',
      subtitle: 'Una rosa',
      description: 'Uno.\n\nDos.',
      specs: [
        { label: 'Type', value: 'Rose' },
        { label: 'Vase Life', value: '15 days' },
      ],
    });
  });

  it('without a page in the response: empty slug, null texts and no details', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(dto());
    expect(await pending).toMatchObject({ slug: '', subtitle: null, description: null, specs: [] });
  });

  it('checks slug availability with excludeId', async () => {
    const pending = repo.slugAvailability('cupid-love', 'p1');
    const req = http.expectOne((r) => r.url === `${API}/products/slug-availability`);
    expect(req.request.params.get('slug')).toBe('cupid-love');
    expect(req.request.params.get('excludeId')).toBe('p1');
    req.flush({ slug: 'cupid-love', valid: true, available: false });
    expect(await pending).toEqual({ slug: 'cupid-love', valid: true, available: false });

    const fresh = repo.slugAvailability('nueva');
    const second = http.expectOne((r) => r.url === `${API}/products/slug-availability`);
    expect(second.request.params.has('excludeId')).toBe(false);
    second.flush({ slug: 'nueva', valid: true, available: true });
    await fresh;
  });

  it('a 409 on create or save means the slug is taken', async () => {
    const content = { name: 'Freedom', isActive: false, isBestSeller: false, categoryId: null, slug: 'cupid-love' };
    const created = repo.create(content);
    http
      .expectOne(`${API}/products`)
      .flush({ message: 'Another product already uses that slug.' }, { status: 409, statusText: 'Conflict' });
    await expect(created).rejects.toMatchObject({ code: PRODUCT_SLUG_TAKEN, message: 'Another product already uses that slug.' });

    const updated = repo.update('p1', content);
    http.expectOne(`${API}/products/p1`).flush({ message: 'Another product already uses that slug.' }, { status: 409, statusText: 'Conflict' });
    await expect(updated).rejects.toMatchObject({ code: PRODUCT_SLUG_TAKEN });
  });
});

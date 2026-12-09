import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@core/config/api.config';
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

describe('HttpProductRepository (variaciones)', () => {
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

  it('lee colores, longitudes y cajas en orden', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(
      dto({
        colors: [{ id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false }],
        stemLengths: [{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }],
        boxes: [
          { boxTypeId: 'eb', name: 'EB 90CM', detail: null, isActive: true, stemsPerBox: 100 },
          { boxTypeId: 'eb', name: 'EB 90CM', detail: null, isActive: true, stemsPerBox: 120 },
        ],
      }),
    );
    const product = await pending;
    expect(product.colors).toEqual([{ id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false }]);
    expect(product.stemLengths).toEqual([{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }]);
    expect(product.boxes.map((b) => b.stemsPerBox)).toEqual([100, 120]);
  });

  it('sin variaciones en la respuesta, quedan vacías', async () => {
    const pending = repo.get('p1');
    http.expectOne(`${API}/products/p1`).flush(dto());
    const product = await pending;
    expect([product.colors, product.stemLengths, product.boxes]).toEqual([[], [], []]);
  });

  it('el PUT envía las variaciones solo si se incluyen', async () => {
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
});

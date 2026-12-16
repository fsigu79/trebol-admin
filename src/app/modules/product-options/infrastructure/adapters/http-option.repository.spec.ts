import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { BoxTypeRepository, ColorRepository, StemLengthRepository } from '../../domain/ports/option.repository';
import { provideProductOptions } from '../product-options.providers';

const API = 'http://api.test/api';
const meta = { isActive: true, productCount: 3, updatedAt: '2026-12-09T10:00:00Z' };

describe('HttpOptionRepository (colors, stem lengths and boxes)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        provideProductOptions(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists colors from /colors with their dates', async () => {
    const pending = TestBed.inject(ColorRepository).list();
    http.expectOne(`${API}/colors`).flush([{ id: 'red', name: 'Rojo', hex: '#C8102E', ...meta }]);
    const [red] = await pending;
    expect(red).toMatchObject({ id: 'red', name: 'Rojo', hex: '#C8102E', productCount: 3 });
    expect(red.updatedAt).toBeInstanceOf(Date);
  });

  it('creates and edits stem lengths at /stem-lengths (missing detail = null)', async () => {
    const repo = TestBed.inject(StemLengthRepository);
    const created = repo.create({ label: '50-60 CM', detail: null });
    const post = http.expectOne(`${API}/stem-lengths`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ label: '50-60 CM', detail: null });
    post.flush({ id: 's1', label: '50-60 CM', ...meta });
    expect((await created).detail).toBeNull();

    const updated = repo.update('s1', { label: '50 CM', detail: '20 inches' });
    const put = http.expectOne(`${API}/stem-lengths/s1`);
    expect(put.request.method).toBe('PUT');
    put.flush({ id: 's1', label: '50 CM', detail: '20 inches', ...meta });
    expect((await updated).detail).toBe('20 inches');
  });

  it('activates with PATCH /box-types/:id/active and deletes with DELETE', async () => {
    const repo = TestBed.inject(BoxTypeRepository);
    const toggled = repo.setActive('eb', false);
    const patch = http.expectOne(`${API}/box-types/eb/active`);
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ isActive: false });
    patch.flush({ id: 'eb', name: 'EB 90CM', detail: null, ...meta, isActive: false });
    expect((await toggled).isActive).toBe(false);

    const removed = repo.remove('eb');
    const del = http.expectOne(`${API}/box-types/eb`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await expect(removed).resolves.toBeUndefined();
  });

  it('a 409 carries the backend reason', async () => {
    const removed = TestBed.inject(ColorRepository).remove('red');
    http
      .expectOne(`${API}/colors/red`)
      .flush({ message: 'The color is used by 2 products' }, { status: 409, statusText: 'Conflict' });
    await expect(removed).rejects.toThrow(new DomainError('The color is used by 2 products', 'HTTP_409'));
  });

  it('without a backend message, uses its own', async () => {
    const listed = TestBed.inject(BoxTypeRepository).list();
    http.expectOne(`${API}/box-types`).flush(null, { status: 500, statusText: 'Error' });
    await expect(listed).rejects.toThrow("Couldn't load the boxes.");
  });
});

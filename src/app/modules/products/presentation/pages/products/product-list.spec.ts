import { convertToParamMap } from '@angular/router';
import { Product } from '../../../domain/models/product';
import { categoryOptions, parseProductListState, productListQueryParams, visibleProducts } from './product-list';

const product = (id: string, name: string, photos: number, updated: string, category: string | null, isActive = true): Product => ({
  id,
  name,
  isActive,
  isBestSeller: false,
  categoryId: category ? `c-${category}` : null,
  category: category ? { id: `c-${category}`, name: category } : null,
  position: 0,
  images: Array.from({ length: photos }, (_, n) => ({ id: `${id}-${n}`, url: `u${n}` })),
  colors: [],
  stemLengths: [],
  boxes: [],
  slug: id,
  subtitle: null,
  description: null,
  longDescription: null,
  specs: [],
  updatedAt: new Date(updated),
});

// Site order: a, b, c, d.
const LIST = [
  product('a', 'Mondial', 1, '2026-12-03', 'Roses'),
  product('b', 'alstroemeria', 5, '2026-12-01', 'Others'),
  product('c', 'Brighton', 3, '2026-12-04', 'Roses', false),
  product('d', 'Cupid', 1, '2026-12-02', null),
];
const ids = (list: Product[]) => list.map((p) => p.id);
const base = { query: '', status: 'all', category: 'all', sort: 'order' } as const;

describe('product list (filters, sort and URL state)', () => {
  it('site order by default; sorts by name (case-insensitive), photos and updated date, ties in site order', () => {
    expect(ids(visibleProducts(LIST, base))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'name' }))).toEqual(['b', 'c', 'd', 'a']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'name-desc' }))).toEqual(['a', 'd', 'c', 'b']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'photos' }))).toEqual(['a', 'd', 'c', 'b']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'photos-desc' }))).toEqual(['b', 'c', 'a', 'd']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'updated' }))).toEqual(['c', 'a', 'd', 'b']);
    expect(ids(visibleProducts(LIST, { ...base, sort: 'updated-asc' }))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('filters by category (or without one), combined with status and text; does not touch the input list', () => {
    const input = [...LIST];
    expect(ids(visibleProducts(input, { ...base, category: 'c-Roses' }))).toEqual(['a', 'c']);
    expect(ids(visibleProducts(input, { ...base, category: 'none' }))).toEqual(['d']);
    expect(ids(visibleProducts(input, { ...base, category: 'c-Roses', status: 'active' }))).toEqual(['a']);
    expect(ids(visibleProducts(input, { ...base, query: 'roses', sort: 'name' }))).toEqual(['c', 'a']);
    expect(ids(input)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('category options: the ones in use, once each, by name', () => {
    expect(categoryOptions(LIST)).toEqual([
      { id: 'c-Others', name: 'Others' },
      { id: 'c-Roses', name: 'Roses' },
    ]);
  });

  it('reads the URL, ignoring unknown values, and writes only what differs from the default', () => {
    expect(parseProductListState(convertToParamMap({}))).toEqual({
      query: '', status: 'all', category: 'all', sort: 'order', page: 1, pageSize: 25,
    });
    const state = parseProductListState(
      convertToParamMap({ q: 'rose', status: 'inactive', category: 'c-Roses', sort: 'photos', page: '3', pageSize: '50' }),
    );
    expect(state).toEqual({ query: 'rose', status: 'inactive', category: 'c-Roses', sort: 'photos', page: 3, pageSize: 50 });
    expect(productListQueryParams(state)).toEqual({
      q: 'rose', status: 'inactive', category: 'c-Roses', sort: 'photos', page: 3, pageSize: 50,
    });
    expect(parseProductListState(convertToParamMap({ status: 'x', sort: 'price', page: '-2', pageSize: '7' }))).toEqual({
      query: '', status: 'all', category: 'all', sort: 'order', page: 1, pageSize: 25,
    });
    expect(productListQueryParams({ ...base, query: '  ', page: 1, pageSize: 25 })).toEqual({
      q: null, status: null, category: null, sort: null, page: null, pageSize: null,
    });
  });
});

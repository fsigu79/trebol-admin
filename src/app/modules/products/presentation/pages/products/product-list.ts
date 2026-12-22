import { normalizeText } from '@core/navigation/nav-index';
import { Product } from '../../../domain/models/product';

export type StatusFilter = 'all' | 'active' | 'inactive' | 'bestSeller';
/** 'all', 'none' (products without a category) or a category id. */
export type CategoryFilter = string;
export type ProductSort = 'order' | 'name' | 'name-desc' | 'photos' | 'photos-desc' | 'updated' | 'updated-asc';

export const DEFAULT_PRODUCT_PAGE_SIZE = 25;

/** What the list shows. It lives in the URL, so a reload or a shared link opens the same view. */
export interface ProductListState {
  query: string;
  status: StatusFilter;
  category: CategoryFilter;
  sort: ProductSort;
  /** Counted from 1, as in the URL. */
  page: number;
  pageSize: number;
}

export const STATUS_OPTIONS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'bestSeller', label: 'Best sellers' },
];

export const SORT_OPTIONS: readonly { value: ProductSort; label: string }[] = [
  { value: 'order', label: 'Site order' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'photos', label: 'Fewest photos' },
  { value: 'photos-desc', label: 'Most photos' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'updated-asc', label: 'Least recently updated' },
];

const STATUSES = new Set(STATUS_OPTIONS.map((o) => o.value));
const SORTS = new Set(SORT_OPTIONS.map((o) => o.value));
export const PRODUCT_PAGE_SIZES = [10, 25, 50] as const;
const PAGE_SIZES = new Set<number>(PRODUCT_PAGE_SIZES);

/** URL query params → state. Anything unknown falls back to the default. */
export function parseProductListState(params: { get(name: string): string | null }): ProductListState {
  const status = params.get('status') as StatusFilter | null;
  const sort = params.get('sort') as ProductSort | null;
  const page = Number(params.get('page'));
  const pageSize = Number(params.get('pageSize'));
  return {
    query: params.get('q') ?? '',
    status: status && STATUSES.has(status) ? status : 'all',
    category: params.get('category') || 'all',
    sort: sort && SORTS.has(sort) ? sort : 'order',
    page: Number.isInteger(page) && page > 1 ? page : 1,
    pageSize: PAGE_SIZES.has(pageSize) ? pageSize : DEFAULT_PRODUCT_PAGE_SIZE,
  };
}

/** State → URL query params; defaults are left out (null removes the param). */
export function productListQueryParams(state: ProductListState): Record<string, string | number | null> {
  return {
    q: state.query.trim() || null,
    status: state.status === 'all' ? null : state.status,
    category: state.category === 'all' ? null : state.category,
    sort: state.sort === 'order' ? null : state.sort,
    page: state.page > 1 ? state.page : null,
    pageSize: state.pageSize === DEFAULT_PRODUCT_PAGE_SIZE ? null : state.pageSize,
  };
}

/** The categories the loaded products use, by name, for the category filter. */
export function categoryOptions(products: readonly Product[]): { id: string; name: string }[] {
  const byId = new Map<string, string>();
  for (const p of products) if (p.category) byId.set(p.category.id, p.category.name);
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Filters (text, status, category) and sorts. 'order' keeps the site order. */
export function visibleProducts(products: readonly Product[], state: Pick<ProductListState, 'query' | 'status' | 'category' | 'sort'>): Product[] {
  const text = normalizeText(state.query.trim());
  const list = products.filter(
    (p) =>
      matchesStatus(p, state.status) &&
      matchesCategory(p, state.category) &&
      (!text || normalizeText(`${p.name} ${p.category?.name ?? ''}`).includes(text)),
  );
  const compare = COMPARERS[state.sort];
  // Ties keep the site order (Array.prototype.sort is stable).
  return compare ? list.sort(compare) : list;
}

const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
const byPhotos = (a: Product, b: Product) => a.images.length - b.images.length;
const byUpdated = (a: Product, b: Product) => a.updatedAt.getTime() - b.updatedAt.getTime();

const COMPARERS: Record<ProductSort, ((a: Product, b: Product) => number) | null> = {
  order: null,
  name: byName,
  'name-desc': (a, b) => byName(b, a),
  photos: byPhotos,
  'photos-desc': (a, b) => byPhotos(b, a),
  updated: (a, b) => byUpdated(b, a),
  'updated-asc': byUpdated,
};

function matchesCategory(product: Product, category: CategoryFilter): boolean {
  if (category === 'all') return true;
  if (category === 'none') return !product.category;
  return product.category?.id === category;
}

function matchesStatus(product: Product, status: StatusFilter): boolean {
  switch (status) {
    case 'all':
      return true;
    case 'active':
      return product.isActive;
    case 'inactive':
      return !product.isActive;
    case 'bestSeller':
      return product.isBestSeller;
  }
}

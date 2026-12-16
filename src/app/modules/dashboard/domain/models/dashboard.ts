/** Request statuses and types, as the backend sends them (/quote-requests). */
export type RequestStatus = 'new' | 'in_progress' | 'closed';
export type RequestType = 'quote' | 'contact';

/** Requests in a month ('YYYY-MM', Ecuador time) by type. */
export interface MonthlyRequests {
  month: string;
  quote: number;
  contact: number;
}

export interface RequestedProduct {
  productId: string;
  name: string;
  /** How many quotes it appears in. */
  requests: number;
}

export interface CountryRequests {
  /** ISO 3166-1 alpha-2. */
  country: string;
  requests: number;
}

/** GET /quote-requests/stats: last 6 months. */
export interface RequestStats {
  /** From oldest to current, including zeros. */
  months: MonthlyRequests[];
  topProducts: RequestedProduct[];
  topCountries: CountryRequests[];
  importsFromEcuador: { yes: number; no: number };
}

export interface RecentRequest {
  id: string;
  reference: string;
  type: RequestType;
  firstName: string;
  lastName: string;
  company: string | null;
  country: string;
  status: RequestStatus;
  createdAt: Date;
  itemCount: number;
}

/** Inbox: the most recent ones and the all-time totals. */
export interface RequestInbox {
  recent: RecentRequest[];
  counts: Readonly<Record<RequestStatus, number>>;
  typeCounts: Readonly<Record<RequestType, number>>;
}

/** What the dashboard needs from each product. */
export interface ProductSnapshot {
  id: string;
  name: string;
  isActive: boolean;
  isBestSeller: boolean;
  imageCount: number;
  categoryId: string | null;
}

export interface CategorySnapshot {
  id: string;
  name: string;
  isActive: boolean;
  productCount: number;
}

/** How many products a category has (or "No category", with id null). */
export interface CategoryShare {
  id: string | null;
  name: string;
  products: number;
}

/** State of the catalog the site shows. */
export interface CatalogHealth {
  total: number;
  /** Active: the ones the site shows (active requires a photo). */
  published: number;
  /** Inactive: saved but hidden on the site. */
  hidden: number;
  /** Active and marked as Best Seller: the ones shown on the home page. */
  bestSellers: number;
  withoutPhoto: number;
  withoutCategory: number;
  activeCategories: number;
  totalCategories: number;
  /** With at least one product, most to least; "No category" last if any. */
  byCategory: CategoryShare[];
}

export function catalogHealth(products: readonly ProductSnapshot[], categories: readonly CategorySnapshot[]): CatalogHealth {
  const published = products.filter((p) => p.isActive).length;
  const withoutCategory = products.filter((p) => !p.categoryId).length;
  const byCategory: CategoryShare[] = categories
    .filter((c) => c.productCount > 0)
    .map((c) => ({ id: c.id, name: c.name, products: c.productCount }))
    .sort((a, b) => b.products - a.products || a.name.localeCompare(b.name, 'en'));
  if (withoutCategory > 0) byCategory.push({ id: null, name: 'No category', products: withoutCategory });
  return {
    total: products.length,
    published,
    hidden: products.length - published,
    bestSellers: products.filter((p) => p.isActive && p.isBestSeller).length,
    withoutPhoto: products.filter((p) => p.imageCount === 0).length,
    withoutCategory,
    activeCategories: categories.filter((c) => c.isActive).length,
    totalCategories: categories.length,
    byCategory,
  };
}

/** Integer percentage of `part` over `total` (0 if there is no total). */
export function percentOf(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export const totalOfMonth = (m: MonthlyRequests): number => m.quote + m.contact;

/** Change of the current month vs. the previous one: null if there is no previous month. */
export function monthOverMonth(months: readonly MonthlyRequests[]): { current: number; previous: number; diff: number } | null {
  if (months.length < 2) return null;
  const current = totalOfMonth(months[months.length - 1]);
  const previous = totalOfMonth(months[months.length - 2]);
  return { current, previous, diff: current - previous };
}

/**
 * "Round" axis max (at least 4, so a few requests don't fill the chart).
 * Always even: the middle tick is also a whole number of requests.
 */
export function niceMax(max: number): number {
  const target = Math.max(4, max);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const steps = magnitude === 1 ? [2, 4, 6, 8, 10] : [1, 2, 4, 5, 10];
  return steps.find((step) => step * magnitude >= target)! * magnitude;
}

/** 'YYYY-MM' → short month in English ("Dec"), with the year if it isn't `today`'s ("Dec 2025"). */
export function monthLabel(month: string, today: Date = new Date()): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1, 1));
  const name = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
  return year === today.getFullYear() ? name : `${name} ${year}`;
}

/** 'YYYY-MM' → "December 2026". */
export function longMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, m - 1, 1)),
  );
}

/** Greeting based on local time. */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 19) return 'Good afternoon';
  return 'Good evening';
}

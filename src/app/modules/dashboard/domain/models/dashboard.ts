/** Estados y tipos de solicitud, como los envía el backend (/quote-requests). */
export type RequestStatus = 'new' | 'in_progress' | 'closed';
export type RequestType = 'quote' | 'contact';

/** Solicitudes de un mes ('YYYY-MM', hora de Ecuador) por tipo. */
export interface MonthlyRequests {
  month: string;
  quote: number;
  contact: number;
}

export interface RequestedProduct {
  productId: string;
  name: string;
  /** En cuántas cotizaciones aparece. */
  requests: number;
}

export interface CountryRequests {
  /** ISO 3166-1 alfa-2. */
  country: string;
  requests: number;
}

/** GET /quote-requests/stats: últimos 6 meses. */
export interface RequestStats {
  /** Del más antiguo al actual, con ceros. */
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

/** Bandeja: las más recientes y los totales de siempre. */
export interface RequestInbox {
  recent: RecentRequest[];
  counts: Readonly<Record<RequestStatus, number>>;
  typeCounts: Readonly<Record<RequestType, number>>;
}

/** Lo que el dashboard necesita de cada producto. */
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

/** Cuántos productos tiene una categoría (o "Sin categoría", con id null). */
export interface CategoryShare {
  id: string | null;
  name: string;
  products: number;
}

/** Cómo está el catálogo que ve el sitio. */
export interface CatalogHealth {
  total: number;
  /** Activos: los que muestra el sitio (activo exige foto). */
  published: number;
  /** Inactivos: guardados pero ocultos en el sitio. */
  hidden: number;
  /** Activos y marcados como Best Seller: los que salen en el home. */
  bestSellers: number;
  withoutPhoto: number;
  withoutCategory: number;
  activeCategories: number;
  totalCategories: number;
  /** Con al menos un producto, de más a menos; "Sin categoría" al final si hay. */
  byCategory: CategoryShare[];
}

export function catalogHealth(products: readonly ProductSnapshot[], categories: readonly CategorySnapshot[]): CatalogHealth {
  const published = products.filter((p) => p.isActive).length;
  const withoutCategory = products.filter((p) => !p.categoryId).length;
  const byCategory: CategoryShare[] = categories
    .filter((c) => c.productCount > 0)
    .map((c) => ({ id: c.id, name: c.name, products: c.productCount }))
    .sort((a, b) => b.products - a.products || a.name.localeCompare(b.name, 'es'));
  if (withoutCategory > 0) byCategory.push({ id: null, name: 'Sin categoría', products: withoutCategory });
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

/** Porcentaje entero de `part` sobre `total` (0 si no hay total). */
export function percentOf(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export const totalOfMonth = (m: MonthlyRequests): number => m.quote + m.contact;

/** Cambio del mes actual frente al anterior: null si no hay mes anterior. */
export function monthOverMonth(months: readonly MonthlyRequests[]): { current: number; previous: number; diff: number } | null {
  if (months.length < 2) return null;
  const current = totalOfMonth(months[months.length - 1]);
  const previous = totalOfMonth(months[months.length - 2]);
  return { current, previous, diff: current - previous };
}

/**
 * Tope "redondo" del eje (al menos 4, para que pocas solicitudes no llenen el gráfico).
 * Siempre par: la marca del medio también es un número entero de solicitudes.
 */
export function niceMax(max: number): number {
  const target = Math.max(4, max);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const steps = magnitude === 1 ? [2, 4, 6, 8, 10] : [1, 2, 4, 5, 10];
  return steps.find((step) => step * magnitude >= target)! * magnitude;
}

/** 'YYYY-MM' → mes corto en español ("dic"), con el año si no es el de `today` ("dic 2025"). */
export function monthLabel(month: string, today: Date = new Date()): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1, 1));
  const name = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
  return year === today.getFullYear() ? name : `${name} ${year}`;
}

/** 'YYYY-MM' → "diciembre de 2026". */
export function longMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, m - 1, 1)),
  );
}

/** Saludo según la hora local. */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

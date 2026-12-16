/** Estado de una solicitud (cotización o mensaje de contacto) en el buzón del admin. */
export type QuoteRequestStatus = 'new' | 'in_progress' | 'closed';

export const QUOTE_REQUEST_STATUSES: readonly QuoteRequestStatus[] = ['new', 'in_progress', 'closed'];

export const QUOTE_REQUEST_STATUS_LABELS: Readonly<Record<QuoteRequestStatus, string>> = {
  new: 'Nueva',
  in_progress: 'En proceso',
  closed: 'Cerrada',
};

/** Filtro de la lista: un estado o todas. */
export type QuoteRequestFilter = QuoteRequestStatus | 'all';

/**
 * Tipo de solicitud: 'quote' llega del formulario "Get your quote" (con productos);
 * 'contact', del formulario "Contact us" (mensaje sin productos).
 */
export type QuoteRequestType = 'quote' | 'contact';

export const QUOTE_REQUEST_TYPES: readonly QuoteRequestType[] = ['quote', 'contact'];

export const QUOTE_REQUEST_TYPE_LABELS: Readonly<Record<QuoteRequestType, string>> = {
  quote: 'Cotización',
  contact: 'Contacto',
};

/** Filtro de la lista por tipo: uno o todos. */
export type QuoteRequestTypeFilter = QuoteRequestType | 'all';

/** Igual que el backend (pageSize admite de 1 a 100). */
export const QUOTE_REQUEST_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_QUOTE_REQUEST_PAGE_SIZE = 20;

/** Lo que llega de los formularios "Get your quote" y "Contact us" del sitio. */
export interface QuoteRequestSummary {
  id: string;
  /** Correlativo que asigna el backend (una sola serie para cotizaciones y contactos). */
  number: number;
  /** Referencia legible que ve el cliente, p. ej. 'TR-00004'. */
  reference: string;
  type: QuoteRequestType;
  firstName: string;
  lastName: string;
  company: string | null;
  email: string;
  /** Código ISO 3166-1 alfa-2 (p. ej. 'EC'). */
  country: string;
  /** E.164 (p. ej. '+593991234567'). */
  phone: string;
  importsFromEcuador: boolean;
  message: string | null;
  status: QuoteRequestStatus;
  createdAt: Date;
  updatedAt: Date;
  /** Cuántos productos pidió (0 en un mensaje de contacto). */
  itemCount: number;
}

/**
 * Ficha actual del producto en el catálogo (no se guarda en la solicitud): foto, las opciones
 * que hoy ofrece (solo activas) y su ficha técnica.
 */
export interface QuoteProductReference {
  id: string;
  /** Activo y con foto: hoy se ve en el sitio. */
  isPublished: boolean;
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: { label: string; value: string }[];
}

/**
 * Un producto pedido: la copia que se guardó al enviarla (nombre, slug, categoría) y la ficha actual.
 * `productId` null: el producto se borró del catálogo después (y `product` también es null).
 */
export interface QuoteRequestItem {
  productId: string | null;
  productName: string;
  productSlug: string;
  categoryName: string | null;
  product: QuoteProductReference | null;
}

/** La solicitud completa, con los productos en el orden en que el cliente los eligió. */
export interface QuoteRequest extends QuoteRequestSummary {
  items: QuoteRequestItem[];
}

export type QuoteRequestCounts = Readonly<Record<QuoteRequestStatus, number>>;

export type QuoteRequestTypeCounts = Readonly<Record<QuoteRequestType, number>>;

export interface QuoteRequestQuery {
  /** Sin estado: todas. */
  status?: QuoteRequestStatus;
  /** Sin tipo: todas. */
  type?: QuoteRequestType;
  /** Desde 1. */
  page: number;
  pageSize: number;
}

export interface QuoteRequestPage {
  /** Las más nuevas primero. */
  items: QuoteRequestSummary[];
  /** Cuántas hay con el filtro aplicado. */
  total: number;
  page: number;
  pageSize: number;
  /** Cuántas hay en cada estado, sin importar los filtros. */
  counts: QuoteRequestCounts;
  /** Cuántas hay de cada tipo, sin importar los filtros. */
  typeCounts: QuoteRequestTypeCounts;
}

export function isQuoteRequestStatus(value: unknown): value is QuoteRequestStatus {
  return typeof value === 'string' && (QUOTE_REQUEST_STATUSES as readonly string[]).includes(value);
}

/** Filtro desde la URL (?status=…): cualquier otro valor es "todas". */
export function parseQuoteRequestFilter(value: string | null | undefined): QuoteRequestFilter {
  return isQuoteRequestStatus(value) ? value : 'all';
}

export function isQuoteRequestType(value: unknown): value is QuoteRequestType {
  return typeof value === 'string' && (QUOTE_REQUEST_TYPES as readonly string[]).includes(value);
}

/** Filtro por tipo desde la URL (?type=…): cualquier otro valor es "todas". */
export function parseQuoteRequestTypeFilter(value: string | null | undefined): QuoteRequestTypeFilter {
  return isQuoteRequestType(value) ? value : 'all';
}

/** Página desde la URL (?page=…, desde 1): lo que no sea un entero positivo es la 1. */
export function parsePageNumber(value: string | null | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** Filas por página desde la URL: solo los tamaños que ofrece la lista. */
export function parsePageSize(value: string | null | undefined): number {
  const size = Number(value);
  return (QUOTE_REQUEST_PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_QUOTE_REQUEST_PAGE_SIZE;
}

export function fullNameOf(request: Pick<QuoteRequestSummary, 'firstName' | 'lastName'>): string {
  return `${request.firstName} ${request.lastName}`.trim();
}

export function totalOf(counts: QuoteRequestCounts): number {
  return counts.new + counts.in_progress + counts.closed;
}

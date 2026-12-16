/** Status of a request (quote or contact message) in the admin inbox. */
export type QuoteRequestStatus = 'new' | 'in_progress' | 'closed';

export const QUOTE_REQUEST_STATUSES: readonly QuoteRequestStatus[] = ['new', 'in_progress', 'closed'];

export const QUOTE_REQUEST_STATUS_LABELS: Readonly<Record<QuoteRequestStatus, string>> = {
  new: 'New',
  in_progress: 'In progress',
  closed: 'Closed',
};

/** List filter: one status or all. */
export type QuoteRequestFilter = QuoteRequestStatus | 'all';

/**
 * Request type: 'quote' comes from the "Get your quote" form (with products);
 * 'contact', from the "Contact us" form (a message without products).
 */
export type QuoteRequestType = 'quote' | 'contact';

export const QUOTE_REQUEST_TYPES: readonly QuoteRequestType[] = ['quote', 'contact'];

export const QUOTE_REQUEST_TYPE_LABELS: Readonly<Record<QuoteRequestType, string>> = {
  quote: 'Quote',
  contact: 'Contact',
};

/** List filter by type: one or all. */
export type QuoteRequestTypeFilter = QuoteRequestType | 'all';

/** Same as the backend (pageSize accepts 1 to 100). */
export const QUOTE_REQUEST_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_QUOTE_REQUEST_PAGE_SIZE = 20;

/** What comes in from the site's "Get your quote" and "Contact us" forms. */
export interface QuoteRequestSummary {
  id: string;
  /** Sequential number assigned by the backend (a single series for quotes and contacts). */
  number: number;
  /** Human-readable reference the customer sees, e.g. 'TR-00004'. */
  reference: string;
  type: QuoteRequestType;
  firstName: string;
  lastName: string;
  company: string | null;
  email: string;
  /** ISO 3166-1 alpha-2 code (e.g. 'EC'). */
  country: string;
  /** E.164 (e.g. '+593991234567'). */
  phone: string;
  importsFromEcuador: boolean;
  message: string | null;
  status: QuoteRequestStatus;
  createdAt: Date;
  updatedAt: Date;
  /** How many products were requested (0 for a contact message). */
  itemCount: number;
}

/**
 * The product's current catalog data (not stored in the request): photo, the options
 * it offers today (active only) and its specifications.
 */
export interface QuoteProductReference {
  id: string;
  /** Active and with a photo: currently shown on the site. */
  isPublished: boolean;
  imageUrl: string | null;
  colors: { name: string; hex: string }[];
  stemLengths: { label: string; detail: string | null }[];
  boxes: { name: string; detail: string | null; stemsPerBox: number }[];
  specs: { label: string; value: string }[];
}

/**
 * A requested product: the copy saved on submission (name, slug, category) and its current data.
 * `productId` null: the product was later deleted from the catalog (and `product` is null too).
 */
export interface QuoteRequestItem {
  productId: string | null;
  productName: string;
  productSlug: string;
  categoryName: string | null;
  product: QuoteProductReference | null;
}

/** The full request, with products in the order the customer chose them. */
export interface QuoteRequest extends QuoteRequestSummary {
  items: QuoteRequestItem[];
}

export type QuoteRequestCounts = Readonly<Record<QuoteRequestStatus, number>>;

export type QuoteRequestTypeCounts = Readonly<Record<QuoteRequestType, number>>;

export interface QuoteRequestQuery {
  /** No status: all. */
  status?: QuoteRequestStatus;
  /** No type: all. */
  type?: QuoteRequestType;
  /** 1-based. */
  page: number;
  pageSize: number;
}

export interface QuoteRequestPage {
  /** Newest first. */
  items: QuoteRequestSummary[];
  /** How many match the applied filter. */
  total: number;
  page: number;
  pageSize: number;
  /** How many are in each status, regardless of filters. */
  counts: QuoteRequestCounts;
  /** How many are of each type, regardless of filters. */
  typeCounts: QuoteRequestTypeCounts;
}

export function isQuoteRequestStatus(value: unknown): value is QuoteRequestStatus {
  return typeof value === 'string' && (QUOTE_REQUEST_STATUSES as readonly string[]).includes(value);
}

/** Filter from the URL (?status=…): any other value means "all". */
export function parseQuoteRequestFilter(value: string | null | undefined): QuoteRequestFilter {
  return isQuoteRequestStatus(value) ? value : 'all';
}

export function isQuoteRequestType(value: unknown): value is QuoteRequestType {
  return typeof value === 'string' && (QUOTE_REQUEST_TYPES as readonly string[]).includes(value);
}

/** Type filter from the URL (?type=…): any other value means "all". */
export function parseQuoteRequestTypeFilter(value: string | null | undefined): QuoteRequestTypeFilter {
  return isQuoteRequestType(value) ? value : 'all';
}

/** Page from the URL (?page=…, 1-based): anything that isn't a positive integer is page 1. */
export function parsePageNumber(value: string | null | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** Rows per page from the URL: only the sizes the list offers. */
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

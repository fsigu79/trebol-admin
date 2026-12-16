import { CategorySnapshot, ProductSnapshot, RequestInbox, RequestStats } from '../models/dashboard';

/** Port to the dashboard data (backend: /quote-requests, /products, /categories). */
export abstract class DashboardRepository {
  /** Last 6 months: by month and type, most requested products and countries. Requires quote-requests.read. */
  abstract requestStats(): Promise<RequestStats>;
  /** The `limit` most recent requests and the totals by status and type. Requires quote-requests.read. */
  abstract inbox(limit: number): Promise<RequestInbox>;
  /** Requires products.read. */
  abstract products(): Promise<ProductSnapshot[]>;
  /** Requires categories.read. */
  abstract categories(): Promise<CategorySnapshot[]>;
}

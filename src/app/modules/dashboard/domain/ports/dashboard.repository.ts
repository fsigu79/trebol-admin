import { CategorySnapshot, ProductSnapshot, RequestInbox, RequestStats } from '../models/dashboard';

/** Puerto hacia los datos del dashboard (backend: /quote-requests, /products, /categories). */
export abstract class DashboardRepository {
  /** Últimos 6 meses: por mes y tipo, productos y países más pedidos. Requiere quote-requests.read. */
  abstract requestStats(): Promise<RequestStats>;
  /** Las `limit` solicitudes más recientes y los totales por estado y tipo. Requiere quote-requests.read. */
  abstract inbox(limit: number): Promise<RequestInbox>;
  /** Requiere products.read. */
  abstract products(): Promise<ProductSnapshot[]>;
  /** Requiere categories.read. */
  abstract categories(): Promise<CategorySnapshot[]>;
}

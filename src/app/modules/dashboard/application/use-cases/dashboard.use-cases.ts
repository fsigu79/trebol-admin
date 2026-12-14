import { CatalogHealth, RequestInbox, RequestStats, catalogHealth } from '../../domain/models/dashboard';
import { DashboardRepository } from '../../domain/ports/dashboard.repository';

/** Cuántas solicitudes recientes muestra el dashboard. */
export const RECENT_REQUESTS = 5;

export interface RequestsOverview {
  stats: RequestStats;
  inbox: RequestInbox;
}

/** Actividad de solicitudes: gráfico mensual, rankings y las más recientes. */
export class LoadRequestsOverviewUseCase {
  constructor(private readonly repo: DashboardRepository) {}

  async execute(): Promise<RequestsOverview> {
    const [stats, inbox] = await Promise.all([this.repo.requestStats(), this.repo.inbox(RECENT_REQUESTS)]);
    return { stats, inbox };
  }
}

/**
 * Estado del catálogo. Sin permiso para leer categorías (`withCategories` false) no las pide:
 * el reparto por categoría queda vacío.
 */
export class LoadCatalogHealthUseCase {
  constructor(private readonly repo: DashboardRepository) {}

  async execute(withCategories: boolean): Promise<CatalogHealth> {
    const [products, categories] = await Promise.all([
      this.repo.products(),
      withCategories ? this.repo.categories() : Promise.resolve([]),
    ]);
    const health = catalogHealth(products, categories);
    return withCategories ? health : { ...health, byCategory: [] };
  }
}

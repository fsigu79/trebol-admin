import { CatalogHealth, RequestInbox, RequestStats, catalogHealth } from '../../domain/models/dashboard';
import { DashboardRepository } from '../../domain/ports/dashboard.repository';

/** How many recent requests the dashboard shows. */
export const RECENT_REQUESTS = 5;

export interface RequestsOverview {
  stats: RequestStats;
  inbox: RequestInbox;
}

/** Request activity: monthly chart, rankings and the most recent ones. */
export class LoadRequestsOverviewUseCase {
  constructor(private readonly repo: DashboardRepository) {}

  async execute(): Promise<RequestsOverview> {
    const [stats, inbox] = await Promise.all([this.repo.requestStats(), this.repo.inbox(RECENT_REQUESTS)]);
    return { stats, inbox };
  }
}

/**
 * Catalog status. Without permission to read categories (`withCategories` false) it doesn't request them:
 * the breakdown by category stays empty.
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

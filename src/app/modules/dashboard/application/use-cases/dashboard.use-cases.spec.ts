import { DashboardRepository } from '../../domain/ports/dashboard.repository';
import { LoadCatalogHealthUseCase, LoadRequestsOverviewUseCase, RECENT_REQUESTS } from './dashboard.use-cases';

function fakeRepo() {
  return {
    requestStats: vi.fn().mockResolvedValue({ months: [], topProducts: [], topCountries: [], importsFromEcuador: { yes: 0, no: 0 } }),
    inbox: vi.fn().mockResolvedValue({ recent: [], counts: { new: 1, in_progress: 0, closed: 0 }, typeCounts: { quote: 1, contact: 0 } }),
    products: vi.fn().mockResolvedValue([
      { id: 'p1', name: 'Rosa', isActive: true, isBestSeller: false, imageCount: 1, categoryId: null },
    ]),
    categories: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Rosas', isActive: true, productCount: 3 }]),
  } satisfies DashboardRepository;
}

describe('Dashboard (casos de uso)', () => {
  it('carga estadísticas y las solicitudes más recientes a la vez', async () => {
    const repo = fakeRepo();
    const result = await new LoadRequestsOverviewUseCase(repo).execute();
    expect(repo.inbox).toHaveBeenCalledWith(RECENT_REQUESTS);
    expect(result.inbox.counts.new).toBe(1);
    expect(result.stats.months).toEqual([]);
  });

  it('con permiso de categorías incluye el reparto por categoría', async () => {
    const repo = fakeRepo();
    const health = await new LoadCatalogHealthUseCase(repo).execute(true);
    expect(repo.categories).toHaveBeenCalled();
    expect(health.byCategory.map((c) => c.name)).toEqual(['Rosas', 'Sin categoría']);
  });

  it('sin permiso de categorías no las pide ni muestra el reparto', async () => {
    const repo = fakeRepo();
    const health = await new LoadCatalogHealthUseCase(repo).execute(false);
    expect(repo.categories).not.toHaveBeenCalled();
    expect(health.byCategory).toEqual([]);
    expect(health.published).toBe(1);
  });
});

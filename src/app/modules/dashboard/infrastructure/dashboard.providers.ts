import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  LoadCatalogHealthUseCase,
  LoadRequestsOverviewUseCase,
} from '../application/use-cases/dashboard.use-cases';
import { DashboardRepository } from '../domain/ports/dashboard.repository';
import { HttpDashboardRepository } from './adapters/http-dashboard.repository';

/** Dashboard composition root: port → adapter, and use cases. */
export function provideDashboard(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DashboardRepository, useClass: HttpDashboardRepository },
    { provide: LoadRequestsOverviewUseCase, useFactory: (r: DashboardRepository) => new LoadRequestsOverviewUseCase(r), deps: [DashboardRepository] },
    { provide: LoadCatalogHealthUseCase, useFactory: (r: DashboardRepository) => new LoadCatalogHealthUseCase(r), deps: [DashboardRepository] },
  ]);
}

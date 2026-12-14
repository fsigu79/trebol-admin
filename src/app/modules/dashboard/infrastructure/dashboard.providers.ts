import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  LoadCatalogHealthUseCase,
  LoadRequestsOverviewUseCase,
} from '../application/use-cases/dashboard.use-cases';
import { DashboardRepository } from '../domain/ports/dashboard.repository';
import { HttpDashboardRepository } from './adapters/http-dashboard.repository';

/** Composition root del dashboard: puerto → adaptador, y casos de uso. */
export function provideDashboard(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DashboardRepository, useClass: HttpDashboardRepository },
    { provide: LoadRequestsOverviewUseCase, useFactory: (r: DashboardRepository) => new LoadRequestsOverviewUseCase(r), deps: [DashboardRepository] },
    { provide: LoadCatalogHealthUseCase, useFactory: (r: DashboardRepository) => new LoadCatalogHealthUseCase(r), deps: [DashboardRepository] },
  ]);
}

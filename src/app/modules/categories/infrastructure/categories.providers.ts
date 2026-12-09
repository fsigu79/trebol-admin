import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  ListCategoriesUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
} from '../application/use-cases/categories.use-cases';
import { CategoryRepository } from '../domain/ports/category.repository';
import { HttpCategoryRepository } from './adapters/http-category.repository';

const CATEGORY_USE_CASES = [
  ListCategoriesUseCase,
  CreateCategoryUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
  DeleteCategoryUseCase,
] as const;

/** Composition root de categories: puerto → adaptador, y casos de uso. */
export function provideCategories(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: CategoryRepository, useClass: HttpCategoryRepository },
    ...CATEGORY_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: CategoryRepository) => new UseCase(r),
      deps: [CategoryRepository],
    })),
  ]);
}

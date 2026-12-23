import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  DeleteSectionUseCase,
  ListCategoriesUseCase,
  ListSectionsUseCase,
  ReorderCategoriesUseCase,
  ReorderSectionsUseCase,
  SaveSectionUseCase,
  SetCategoryActiveUseCase,
  UpdateCategoryUseCase,
} from '../application/use-cases/categories.use-cases';
import { CategoryRepository } from '../domain/ports/category.repository';
import { HttpCategoryRepository } from './adapters/http-category.repository';

const CATEGORY_USE_CASES = [
  ListCategoriesUseCase,
  CreateCategoryUseCase,
  UpdateCategoryUseCase,
  SetCategoryActiveUseCase,
  DeleteCategoryUseCase,
  ReorderCategoriesUseCase,
  ListSectionsUseCase,
  SaveSectionUseCase,
  DeleteSectionUseCase,
  ReorderSectionsUseCase,
] as const;

/** Composition root for categories: port → adapter, and use cases. */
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

/**
 * Public API of the categories module: the only thing other modules may use from it
 * (the architecture check blocks access to its presentation and infrastructure).
 */
export type { Category } from './domain/models/category';
export { ListCategoriesUseCase } from './application/use-cases/categories.use-cases';
export { provideCategories } from './infrastructure/categories.providers';
export { openCategoryDialog } from './presentation/components/category-dialog/category-dialog';

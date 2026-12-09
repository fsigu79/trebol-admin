/**
 * API pública del módulo de categorías: lo único que otros módulos pueden usar de él
 * (el chequeo de arquitectura no deja entrar en su presentation ni en su infrastructure).
 */
export type { Category } from './domain/models/category';
export { ListCategoriesUseCase } from './application/use-cases/categories.use-cases';
export { provideCategories } from './infrastructure/categories.providers';
export { openCategoryDialog } from './presentation/components/category-dialog/category-dialog';

import { DomainError } from '@shared/domain/domain-error';

/** Categoría de productos. Un producto tiene una o ninguna. */
export interface Category {
  id: string;
  name: string;
  /**
   * Desactivada: no se ofrece al asignar categorías y el sitio no muestra su nombre.
   * Los productos que ya la tienen la conservan.
   */
  isActive: boolean;
  /** Cuántos productos la usan: con alguno no se puede borrar. */
  productCount: number;
  updatedAt: Date;
}

/** Igual que el backend. */
export const CATEGORY_LIMITS = { name: 60 } as const;

export function normalizeCategoryName(input: string): string {
  const name = input.trim().replace(/\s+/g, ' ');
  if (!name) throw new DomainError('El nombre es obligatorio', 'CATEGORY_NAME_REQUIRED');
  if (name.length > CATEGORY_LIMITS.name) {
    throw new DomainError(`El nombre admite hasta ${CATEGORY_LIMITS.name} caracteres`, 'CATEGORY_NAME_TOO_LONG');
  }
  return name;
}

/** Aviso antes de que el backend lo rechace. */
export function assertCanDeleteCategory(category: Category): void {
  if (category.productCount > 0) {
    const who = category.productCount === 1 ? 'Un producto la usa' : `${category.productCount} productos la usan`;
    throw new DomainError(`${who}. Cámbiales la categoría antes de borrarla.`, 'CATEGORY_IN_USE');
  }
}

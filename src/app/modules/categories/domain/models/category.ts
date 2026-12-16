import { DomainError } from '@shared/domain/domain-error';

/** Product category. A product has one or none. */
export interface Category {
  id: string;
  name: string;
  /**
   * Inactive: not offered when assigning categories, and the site doesn't show its name.
   * Products that already have it keep it.
   */
  isActive: boolean;
  /** How many products use it: if any do, it can't be deleted. */
  productCount: number;
  updatedAt: Date;
}

/** Same as the backend. */
export const CATEGORY_LIMITS = { name: 60 } as const;

export function normalizeCategoryName(input: string): string {
  const name = input.trim().replace(/\s+/g, ' ');
  if (!name) throw new DomainError('Name is required', 'CATEGORY_NAME_REQUIRED');
  if (name.length > CATEGORY_LIMITS.name) {
    throw new DomainError(`Name can be up to ${CATEGORY_LIMITS.name} characters`, 'CATEGORY_NAME_TOO_LONG');
  }
  return name;
}

/** Warns before the backend rejects it. */
export function assertCanDeleteCategory(category: Category): void {
  if (category.productCount > 0) {
    const who = category.productCount === 1 ? 'Used by 1 product' : `Used by ${category.productCount} products`;
    throw new DomainError(`${who}. Change their category before deleting it.`, 'CATEGORY_IN_USE');
  }
}

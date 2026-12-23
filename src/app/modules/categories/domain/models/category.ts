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
  /** Section of the site's "Products" menu; null: not in the menu. */
  sectionId: string | null;
  /** Order within its section (0 = first). */
  position: number;
  /** How many products use it: if any do, it can't be deleted. */
  productCount: number;
  updatedAt: Date;
}

/** A group of categories in the site's "Products" menu (Roses, Flowers, Fillers…). */
export interface CategorySection {
  id: string;
  name: string;
  /** Menu order (0 = first). */
  position: number;
  /** How many categories it groups. */
  categoryCount: number;
}

/** A section of the Categories page: a menu section, or the categories with none (`section` null). */
export interface CategoryGroup {
  section: CategorySection | null;
  categories: Category[];
}

/**
 * Sections in menu order, each with its categories by position; then the ones without a section,
 * by name (only if there are any).
 */
export function groupCategories(sections: readonly CategorySection[], categories: readonly Category[]): CategoryGroup[] {
  const known = new Set(sections.map((s) => s.id));
  const groups: CategoryGroup[] = [...sections]
    .sort((a, b) => a.position - b.position)
    .map((section) => ({
      section,
      categories: categories.filter((c) => c.sectionId === section.id).sort((a, b) => a.position - b.position),
    }));
  const loose = categories
    .filter((c) => !c.sectionId || !known.has(c.sectionId))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  return loose.length ? [...groups, { section: null, categories: loose }] : groups;
}

/** `ids` with the item at `from` moved to `to` (a copy). */
export function moveId(ids: readonly string[], from: number, to: number): string[] {
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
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

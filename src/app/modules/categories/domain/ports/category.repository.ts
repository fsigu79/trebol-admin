import { Category, CategorySection } from '../models/category';

export interface CategoryInput {
  name: string;
  /** Menu section; null: not in the site menu. */
  sectionId: string | null;
}

/** Port to where categories and their menu sections live (backend /categories, /category-sections). */
export abstract class CategoryRepository {
  /** All of them, by section and position. */
  abstract list(): Promise<Category[]>;
  abstract create(input: CategoryInput): Promise<Category>;
  /** Renames it and moves it to `sectionId` (last in it, if the section changes). */
  abstract update(id: string, input: CategoryInput): Promise<Category>;
  abstract setActive(id: string, isActive: boolean): Promise<Category>;
  abstract remove(id: string): Promise<void>;
  /** New order of every category of a section (null: those without one). Returns all categories. */
  abstract reorder(sectionId: string | null, ids: string[]): Promise<Category[]>;

  /** Menu sections, in order. */
  abstract listSections(): Promise<CategorySection[]>;
  abstract createSection(name: string): Promise<CategorySection>;
  abstract renameSection(id: string, name: string): Promise<CategorySection>;
  /** Its categories stay, without a section. */
  abstract removeSection(id: string): Promise<void>;
  /** New order of every section. */
  abstract reorderSections(ids: string[]): Promise<CategorySection[]>;
}

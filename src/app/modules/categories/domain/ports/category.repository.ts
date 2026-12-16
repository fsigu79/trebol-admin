import { Category } from '../models/category';

/** Port to where categories live (backend /categories). */
export abstract class CategoryRepository {
  /** All of them, by name. */
  abstract list(): Promise<Category[]>;
  abstract create(name: string): Promise<Category>;
  abstract rename(id: string, name: string): Promise<Category>;
  abstract setActive(id: string, isActive: boolean): Promise<Category>;
  abstract remove(id: string): Promise<void>;
}

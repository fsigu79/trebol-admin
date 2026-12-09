import { Category } from '../models/category';

/** Puerto hacia donde viven las categorías (backend /categories). */
export abstract class CategoryRepository {
  /** Todas, por nombre. */
  abstract list(): Promise<Category[]>;
  abstract create(name: string): Promise<Category>;
  abstract rename(id: string, name: string): Promise<Category>;
  abstract setActive(id: string, isActive: boolean): Promise<Category>;
  abstract remove(id: string): Promise<void>;
}

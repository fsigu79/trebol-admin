import { Category, assertCanDeleteCategory, normalizeCategoryName } from '../../domain/models/category';
import { CategoryRepository } from '../../domain/ports/category.repository';

export class ListCategoriesUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(): Promise<Category[]> {
    return this.repository.list();
  }
}

export class CreateCategoryUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(name: string): Promise<Category> {
    return this.repository.create(normalizeCategoryName(name));
  }
}

export class RenameCategoryUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(category: Category, name: string): Promise<Category> {
    return this.repository.rename(category.id, normalizeCategoryName(name));
  }
}

export class SetCategoryActiveUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(category: Category, isActive: boolean): Promise<Category> {
    return this.repository.setActive(category.id, isActive);
  }
}

export class DeleteCategoryUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(category: Category): Promise<void> {
    assertCanDeleteCategory(category);
    await this.repository.remove(category.id);
  }
}

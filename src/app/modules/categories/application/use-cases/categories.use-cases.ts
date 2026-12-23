import {
  Category,
  CategorySection,
  assertCanDeleteCategory,
  normalizeCategoryName,
} from '../../domain/models/category';
import { CategoryRepository } from '../../domain/ports/category.repository';

export class ListCategoriesUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(): Promise<Category[]> {
    return this.repository.list();
  }
}

export class CreateCategoryUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(name: string, sectionId: string | null = null): Promise<Category> {
    return this.repository.create({ name: normalizeCategoryName(name), sectionId });
  }
}

/** Renames a category and moves it to another menu section (null: out of the menu). */
export class UpdateCategoryUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(category: Category, name: string, sectionId: string | null): Promise<Category> {
    return this.repository.update(category.id, { name: normalizeCategoryName(name), sectionId });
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

export class ReorderCategoriesUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(sectionId: string | null, ids: string[]): Promise<Category[]> {
    return this.repository.reorder(sectionId, ids);
  }
}

export class ListSectionsUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(): Promise<CategorySection[]> {
    return this.repository.listSections();
  }
}

/** Creates (without `section`) or renames a menu section. */
export class SaveSectionUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  async execute(name: string, section?: CategorySection): Promise<CategorySection> {
    const clean = normalizeCategoryName(name);
    return section ? this.repository.renameSection(section.id, clean) : this.repository.createSection(clean);
  }
}

export class DeleteSectionUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(section: CategorySection): Promise<void> {
    return this.repository.removeSection(section.id);
  }
}

export class ReorderSectionsUseCase {
  constructor(private readonly repository: CategoryRepository) {}

  execute(ids: string[]): Promise<CategorySection[]> {
    return this.repository.reorderSections(ids);
  }
}

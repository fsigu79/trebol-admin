import { DomainError } from '@shared/domain/domain-error';
import { Category, CategorySection, groupCategories, moveId } from '../../domain/models/category';
import { CategoryInput, CategoryRepository } from '../../domain/ports/category.repository';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  SaveSectionUseCase,
  SetCategoryActiveUseCase,
  UpdateCategoryUseCase,
} from './categories.use-cases';

const make = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  name,
  isActive: true,
  sectionId: null,
  position: 0,
  productCount: 0,
  updatedAt: new Date(),
  ...extra,
});
const section = (id: string, name: string, position: number): CategorySection => ({ id, name, position, categoryCount: 0 });

class FakeCategoryRepository extends CategoryRepository {
  readonly calls: string[] = [];
  override async list() {
    return [];
  }
  override async create({ name, sectionId }: CategoryInput) {
    this.calls.push(`create:${name}:${sectionId}`);
    return make('c1', name, { sectionId });
  }
  override async update(id: string, { name, sectionId }: CategoryInput) {
    this.calls.push(`update:${id}:${name}:${sectionId}`);
    return make(id, name, { sectionId });
  }
  override async setActive(id: string, isActive: boolean) {
    this.calls.push(`active:${id}:${isActive}`);
    return make(id, 'Rosas', { isActive });
  }
  override async remove(id: string) {
    this.calls.push(`remove:${id}`);
  }
  override async reorder() {
    return [];
  }
  override async listSections() {
    return [];
  }
  override async createSection(name: string) {
    this.calls.push(`create-section:${name}`);
    return section('s1', name, 0);
  }
  override async renameSection(id: string, name: string) {
    this.calls.push(`rename-section:${id}:${name}`);
    return section(id, name, 0);
  }
  override async removeSection() {}
  override async reorderSections() {
    return [];
  }
}

const cat = (productCount: number): Category => make('c1', 'Rosas', { productCount });

describe('Category use cases', () => {
  it('creates and updates with the cleaned-up name and the section', async () => {
    const repo = new FakeCategoryRepository();
    await new CreateCategoryUseCase(repo).execute('  Mix   boxes ', 's1');
    await new UpdateCategoryUseCase(repo).execute(cat(0), ' Rosas premium ', null);
    expect(repo.calls).toEqual(['create:Mix boxes:s1', 'update:c1:Rosas premium:null']);
  });

  it('does not send empty or too-long names', async () => {
    const repo = new FakeCategoryRepository();
    await expect(new CreateCategoryUseCase(repo).execute('   ')).rejects.toThrow(DomainError);
    await expect(new CreateCategoryUseCase(repo).execute('x'.repeat(61))).rejects.toThrow(DomainError);
    await expect(new SaveSectionUseCase(repo).execute(' ')).rejects.toThrow(DomainError);
    expect(repo.calls).toEqual([]);
  });

  it('creates or renames a section', async () => {
    const repo = new FakeCategoryRepository();
    const created = await new SaveSectionUseCase(repo).execute(' Fillers ');
    await new SaveSectionUseCase(repo).execute('Greenery', created);
    expect(repo.calls).toEqual(['create-section:Fillers', 'rename-section:s1:Greenery']);
  });

  it('activates and deactivates', async () => {
    const repo = new FakeCategoryRepository();
    expect((await new SetCategoryActiveUseCase(repo).execute(cat(2), false)).isActive).toBe(false);
    expect(repo.calls).toEqual(['active:c1:false']);
  });

  it('does not delete a category in use', async () => {
    const repo = new FakeCategoryRepository();
    await expect(new DeleteCategoryUseCase(repo).execute(cat(3))).rejects.toThrow(/Used by 3 products/);
    await new DeleteCategoryUseCase(repo).execute(cat(0));
    expect(repo.calls).toEqual(['remove:c1']);
  });
});

describe('groupCategories and moveId', () => {
  it('sections in menu order with their categories by position; those without one last, by name', () => {
    const groups = groupCategories(
      [section('b', 'Fillers', 1), section('a', 'Roses', 0), section('e', 'Empty', 2)],
      [
        make('1', 'Spray Roses', { sectionId: 'a', position: 1 }),
        make('2', 'Garden Roses', { sectionId: 'a', position: 0 }),
        make('3', 'Statice', { sectionId: 'b' }),
        make('4', 'Zeta'),
        make('5', 'alpha', { sectionId: 'gone' }),
      ],
    );
    expect(groups.map((g) => [g.section?.name ?? null, g.categories.map((c) => c.name)])).toEqual([
      ['Roses', ['Garden Roses', 'Spray Roses']],
      ['Fillers', ['Statice']],
      ['Empty', []],
      [null, ['alpha', 'Zeta']],
    ]);
    expect(groupCategories([], []).length).toBe(0);
  });

  it('moves an id without changing the original', () => {
    const ids = ['a', 'b', 'c'];
    expect(moveId(ids, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(ids).toEqual(['a', 'b', 'c']);
  });
});

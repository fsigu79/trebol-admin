import { DomainError } from '@shared/domain/domain-error';
import { Category } from '../../domain/models/category';
import { CategoryRepository } from '../../domain/ports/category.repository';
import {
  CreateCategoryUseCase,
  DeleteCategoryUseCase,
  RenameCategoryUseCase,
  SetCategoryActiveUseCase,
} from './categories.use-cases';

class FakeCategoryRepository extends CategoryRepository {
  readonly calls: string[] = [];
  private make(id: string, name: string): Category {
    return { id, name, isActive: true, productCount: 0, updatedAt: new Date() };
  }
  override async list() {
    return [];
  }
  override async create(name: string) {
    this.calls.push(`create:${name}`);
    return this.make('c1', name);
  }
  override async rename(id: string, name: string) {
    this.calls.push(`rename:${id}:${name}`);
    return this.make(id, name);
  }
  override async setActive(id: string, isActive: boolean) {
    this.calls.push(`active:${id}:${isActive}`);
    return { ...this.make(id, 'Rosas'), isActive };
  }
  override async remove(id: string) {
    this.calls.push(`remove:${id}`);
  }
}

const cat = (productCount: number): Category => ({ id: 'c1', name: 'Rosas', isActive: true, productCount, updatedAt: new Date() });

describe('Category use cases', () => {
  it('creates and renames with the cleaned-up name', async () => {
    const repo = new FakeCategoryRepository();
    await new CreateCategoryUseCase(repo).execute('  Mix   boxes ');
    await new RenameCategoryUseCase(repo).execute(cat(0), ' Rosas premium ');
    expect(repo.calls).toEqual(['create:Mix boxes', 'rename:c1:Rosas premium']);
  });

  it('does not send empty or too-long names', async () => {
    const repo = new FakeCategoryRepository();
    await expect(new CreateCategoryUseCase(repo).execute('   ')).rejects.toThrow(DomainError);
    await expect(new CreateCategoryUseCase(repo).execute('x'.repeat(61))).rejects.toThrow(DomainError);
    expect(repo.calls).toEqual([]);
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

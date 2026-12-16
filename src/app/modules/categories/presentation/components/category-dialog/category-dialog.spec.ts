import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomainError } from '@shared/domain/domain-error';
import { CreateCategoryUseCase, RenameCategoryUseCase } from '../../../application/use-cases/categories.use-cases';
import { Category } from '../../../domain/models/category';
import { CategoryDialog, CategoryDialogData } from './category-dialog';

const cat = (name: string): Category => ({ id: 'c1', name, isActive: true, productCount: 0, updatedAt: new Date() });

describe('CategoryDialog (category form)', () => {
  async function setup(data: CategoryDialogData, create = vi.fn(async (name: string) => cat(name.trim()))) {
    const close = vi.fn();
    const rename = vi.fn(async (c: Category, name: string) => ({ ...c, name }));
    TestBed.configureTestingModule({
      imports: [CategoryDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
        { provide: CreateCategoryUseCase, useValue: { execute: create } },
        { provide: RenameCategoryUseCase, useValue: { execute: rename } },
      ],
    });
    const fixture = TestBed.createComponent(CategoryDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('#category-name')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, input, type, submit, close, create, rename };
  }

  it('creates and returns the category on close', async () => {
    const { el, type, submit, close, create } = await setup({});
    expect(el.textContent).toContain('New category');
    type('Spray roses');
    await submit();
    expect(create).toHaveBeenCalledWith('Spray roses');
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ name: 'Spray roses' }));
  });

  it('without a name, does not submit and flags the field', async () => {
    const { el, input, type, submit, create } = await setup({});
    type('   ');
    await submit();
    expect(create).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('Enter a name');
  });

  it('if the name already exists, shows the error and stays open', async () => {
    const duplicate = vi.fn(async () => {
      throw new DomainError('A category with that name already exists', 'CONFLICT');
    });
    const { el, type, submit, close } = await setup({}, duplicate);
    type('Rosas');
    await submit();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('A category with that name already exists');
    expect(close).not.toHaveBeenCalled();
  });

  it('with a category, renames it with its name prefilled', async () => {
    const { el, input, type, submit, rename, close } = await setup({ category: cat('Rosas') });
    expect(el.textContent).toContain('Rename category');
    expect(input.value).toBe('Rosas');
    type('Rosas premium');
    await submit();
    expect(rename).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), 'Rosas premium');
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rosas premium' }));
  });
});

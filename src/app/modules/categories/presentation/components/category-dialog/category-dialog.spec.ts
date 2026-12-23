import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomainError } from '@shared/domain/domain-error';
import {
  CreateCategoryUseCase,
  ListSectionsUseCase,
  UpdateCategoryUseCase,
} from '../../../application/use-cases/categories.use-cases';
import { Category } from '../../../domain/models/category';
import { CategoryDialog, CategoryDialogData } from './category-dialog';

const cat = (name: string, sectionId: string | null = null): Category => ({
  id: 'c1',
  name,
  isActive: true,
  sectionId,
  position: 0,
  productCount: 0,
  updatedAt: new Date(),
});
const SECTIONS = [
  { id: 's1', name: 'Roses', position: 0, categoryCount: 1 },
  { id: 's2', name: 'Fillers', position: 1, categoryCount: 0 },
];

describe('CategoryDialog (category form)', () => {
  async function setup(data: CategoryDialogData, create = vi.fn(async (name: string) => cat(name.trim()))) {
    const close = vi.fn();
    const rename = vi.fn(async (c: Category, name: string, sectionId: string | null) => ({ ...c, name, sectionId }));
    TestBed.configureTestingModule({
      imports: [CategoryDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
        { provide: CreateCategoryUseCase, useValue: { execute: create } },
        { provide: UpdateCategoryUseCase, useValue: { execute: rename } },
        { provide: ListSectionsUseCase, useValue: { execute: async () => SECTIONS } },
      ],
    });
    const fixture = TestBed.createComponent(CategoryDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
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
    const select = el.querySelector<HTMLSelectElement>('#category-section')!;
    const pick = (value: string) => {
      select.value = value;
      select.dispatchEvent(new Event('change'));
    };
    return { el, input, select, pick, type, submit, close, create, rename };
  }

  it('creates and returns the category on close', async () => {
    const { el, type, submit, close, create } = await setup({});
    expect(el.textContent).toContain('New category');
    type('Spray roses');
    await submit();
    expect(create).toHaveBeenCalledWith('Spray roses', null);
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

  it('a new category in a section: the section comes preselected and is sent', async () => {
    const { select, type, submit, create } = await setup({ sectionId: 's2' });
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(['No section', 'Roses', 'Fillers']);
    expect(select.value).toBe('s2');
    type('Statice');
    await submit();
    expect(create).toHaveBeenCalledWith('Statice', 's2');
  });

  it('with a category, edits its name and section, prefilled', async () => {
    const { el, input, select, pick, type, submit, rename, close } = await setup({ category: cat('Rosas', 's1') });
    expect(el.textContent).toContain('Edit category');
    expect(input.value).toBe('Rosas');
    expect(select.value).toBe('s1');
    type('Rosas premium');
    pick('');
    await submit();
    expect(rename).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), 'Rosas premium', null);
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rosas premium' }));
  });
});

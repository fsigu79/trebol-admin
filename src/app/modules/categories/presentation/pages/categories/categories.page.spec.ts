import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { of } from 'rxjs';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import {
  DeleteCategoryUseCase,
  DeleteSectionUseCase,
  ListCategoriesUseCase,
  ListSectionsUseCase,
  ReorderCategoriesUseCase,
  ReorderSectionsUseCase,
  SetCategoryActiveUseCase,
} from '../../../application/use-cases/categories.use-cases';
import { Category, CategorySection } from '../../../domain/models/category';
import { CategoriesPage } from './categories.page';

const cat = (id: string, name: string, productCount = 0, sectionId: string | null = null, position = 0): Category => ({
  id,
  name,
  isActive: true,
  sectionId,
  position,
  productCount,
  updatedAt: new Date(),
});
const sec = (id: string, name: string, position: number, categoryCount = 0): CategorySection => ({ id, name, position, categoryCount });

describe('CategoriesPage', () => {
  afterEach(() => vi.restoreAllMocks());

  /** `dialogResult`: what the category form returns when it closes. */
  async function setup(
    initial: Category[],
    dialogResult?: Category,
    can: (permission: string) => boolean = () => true,
    sections: CategorySection[] = [],
  ) {
    // MaterialModule (in the component's imports) brings its own MatDialog and MatSnackBar: we spy on
    // the methods. The real snackbar leaves a 3 s timer that makes whenStable wait.
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(dialogResult) } as never);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const remove = vi.fn(async (c: Category) => {
      if (c.productCount) throw new DomainError('Used by 1 product. Change their category before deleting it.', 'X');
    });
    const setActive = vi.fn(async (c: Category, isActive: boolean) => ({ ...c, isActive }));
    // The backend returns every category with the new positions of the section.
    const reorder = vi.fn(async (sectionId: string | null, ids: string[]) =>
      initial.map((c) => (c.sectionId === sectionId ? { ...c, position: ids.indexOf(c.id) } : c)),
    );
    const reorderSections = vi.fn(async (ids: string[]) => sections.map((s) => ({ ...s, position: ids.indexOf(s.id) })));
    const removeSection = vi.fn(async () => undefined);
    TestBed.configureTestingModule({
      imports: [CategoriesPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListCategoriesUseCase, useValue: { execute: async () => initial } },
        { provide: DeleteCategoryUseCase, useValue: { execute: remove } },
        { provide: SetCategoryActiveUseCase, useValue: { execute: setActive } },
        { provide: ListSectionsUseCase, useValue: { execute: async () => sections } },
        { provide: ReorderCategoriesUseCase, useValue: { execute: reorder } },
        { provide: ReorderSectionsUseCase, useValue: { execute: reorderSections } },
        { provide: DeleteSectionUseCase, useValue: { execute: removeSection } },
        { provide: CurrentSession, useValue: { hasPermission: can } },
      ],
    });
    const fixture = TestBed.createComponent(CategoriesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const names = () => [...el.querySelectorAll('.category-name')].map((s) => s.textContent!.trim());
    const sectionNames = () => [...el.querySelectorAll('.section-name')].map((s) => s.textContent!.trim());
    return { el, settle, names, sectionNames, open, snack, setActive, reorder, reorderSections, removeSection };
  }

  it('"New category" opens the form and adds the created one; without a section, by name', async () => {
    const { el, settle, names, open, snack } = await setup([cat('a', 'Rosas')], cat('new', 'Mix boxes'));
    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { sectionId: null } }));
    expect(names()).toEqual(['Mix boxes', 'Rosas']);
    expect(snack).toHaveBeenCalledWith('Category "Mix boxes" created', 'OK', expect.anything());
  });

  it('edit opens the same form with the category', async () => {
    const rosas = cat('a', 'Rosas');
    const { el, settle, names, open } = await setup([rosas], { ...rosas, name: 'Rosas premium' });
    el.querySelector<HTMLButtonElement>('button[aria-label="Edit Rosas"]')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { category: rosas } }));
    expect(names()).toEqual(['Rosas premium']);
  });

  it('canceling the form changes nothing', async () => {
    const { el, settle, names } = await setup([cat('a', 'Rosas')], undefined);
    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    expect(names()).toEqual(['Rosas']);
  });

  it('a category in use shows how many products use it and is not deleted', async () => {
    const { el, settle } = await setup([cat('a', 'Rosas', 1)]);
    expect(el.querySelector('#category-a')!.textContent).toContain('1 product');
    el.querySelector<HTMLButtonElement>('button[aria-label="Delete Rosas"]')!.click();
    await settle();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Used by 1 product');
    expect(el.querySelector('#category-a')).not.toBeNull();
  });

  it('the switch deactivates and activates the category', async () => {
    const rosas = cat('a', 'Rosas');
    const { el, settle, setActive, snack } = await setup([rosas, { ...cat('b', 'Spray'), isActive: false }]);
    expect(el.textContent).toContain('2 categories · 1 active');
    const toggle = () => el.querySelector<HTMLButtonElement>('#category-a .category-active button[role="switch"]')!;
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    toggle().click();
    await settle();
    expect(setActive).toHaveBeenCalledWith(rosas, false);
    expect(snack).toHaveBeenCalledWith('"Rosas" deactivated', 'OK', expect.anything());
    expect(el.querySelector('#category-a')!.textContent).toContain('Inactive');
    expect(el.textContent).toContain('2 categories · 0 active');
  });

  it('with categories.read only, the list is read-only', async () => {
    const { el } = await setup([cat('a', 'Rosas')], undefined, (p) => p === 'categories.read');
    expect(el.querySelector('#new-category')).toBeNull();
    expect(el.querySelector('[aria-label="Edit Rosas"]')).toBeNull();
    expect(el.querySelector('[aria-label="Delete Rosas"]')).toBeNull();
    expect(el.querySelector<HTMLButtonElement>('#category-a .category-active button[role="switch"]')!.disabled).toBe(true);
  });

  it('groups by menu section in order, then the ones without a section', async () => {
    const { el, names, sectionNames } = await setup(
      [cat('a', 'Spray Roses', 0, 'roses', 1), cat('b', 'Garden Roses', 0, 'roses', 0), cat('c', 'Statice', 0, 'fillers'), cat('d', 'Others')],
      undefined,
      () => true,
      [sec('fillers', 'Fillers', 1, 1), sec('roses', 'Roses', 0, 2)],
    );
    expect(sectionNames()).toEqual(['Roses', 'Fillers', 'No section']);
    expect(names()).toEqual(['Garden Roses', 'Spray Roses', 'Statice', 'Others']);
    expect(el.querySelector('#categories-summary')!.textContent).toContain('2 sections · 4 categories');
  });

  it('moves a category within its section and a section within the menu', async () => {
    const { el, settle, names, sectionNames, reorder, reorderSections } = await setup(
      [cat('a', 'Garden Roses', 0, 'roses', 0), cat('b', 'Spray Roses', 0, 'roses', 1), cat('c', 'Statice', 0, 'fillers')],
      undefined,
      () => true,
      [sec('roses', 'Roses', 0, 2), sec('fillers', 'Fillers', 1, 1)],
    );
    el.querySelector<HTMLButtonElement>('button[aria-label="Move Spray Roses up"]')!.click();
    await settle();
    expect(reorder).toHaveBeenCalledWith('roses', ['b', 'a']);
    expect(names()).toEqual(['Spray Roses', 'Garden Roses', 'Statice']);
    el.querySelector<HTMLButtonElement>('button[aria-label="Move section Fillers left"]')!.click();
    await settle();
    expect(reorderSections).toHaveBeenCalledWith(['fillers', 'roses']);
    expect(sectionNames()).toEqual(['Fillers', 'Roses']);
  });

  it('deleting a section asks and keeps its categories, without a section', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { el, settle, sectionNames, removeSection } = await setup(
      [cat('a', 'Garden Roses', 0, 'roses')],
      undefined,
      () => true,
      [sec('roses', 'Roses', 0, 1)],
    );
    el.querySelector<HTMLButtonElement>('button[aria-label="Delete section Roses"]')!.click();
    await settle();
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Its category stays, without a section'));
    expect(removeSection).toHaveBeenCalled();
    expect(sectionNames()).toEqual(['No section']);
    expect(el.querySelector('#category-a')).not.toBeNull();
  });

  it('"Add category" in a section opens the form with that section', async () => {
    const { el, settle, open } = await setup([], undefined, () => true, [sec('roses', 'Roses', 0)]);
    expect(el.textContent).toContain("it isn't shown in the menu yet");
    el.querySelector<HTMLButtonElement>('button[aria-label="Add category to Roses"]')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { sectionId: 'roses' } }));
  });
});

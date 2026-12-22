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
  ListCategoriesUseCase,
  SetCategoryActiveUseCase,
} from '../../../application/use-cases/categories.use-cases';
import { Category } from '../../../domain/models/category';
import { CategoriesPage } from './categories.page';

const cat = (id: string, name: string, productCount = 0): Category => ({ id, name, isActive: true, productCount, updatedAt: new Date() });

describe('CategoriesPage', () => {
  afterEach(() => vi.restoreAllMocks());

  /** `dialogResult`: what the category form returns when it closes. */
  async function setup(initial: Category[], dialogResult?: Category, can: (permission: string) => boolean = () => true) {
    // MaterialModule (in the component's imports) brings its own MatDialog and MatSnackBar: we spy on
    // the methods. The real snackbar leaves a 3 s timer that makes whenStable wait.
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(dialogResult) } as never);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const remove = vi.fn(async (c: Category) => {
      if (c.productCount) throw new DomainError('Used by 1 product. Change their category before deleting it.', 'X');
    });
    const setActive = vi.fn(async (c: Category, isActive: boolean) => ({ ...c, isActive }));
    TestBed.configureTestingModule({
      imports: [CategoriesPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListCategoriesUseCase, useValue: { execute: async () => initial } },
        { provide: DeleteCategoryUseCase, useValue: { execute: remove } },
        { provide: SetCategoryActiveUseCase, useValue: { execute: setActive } },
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
    return { el, settle, names, open, snack, setActive };
  }

  it('"New category" opens the form and adds the created one, by name', async () => {
    const { el, settle, names, open, snack } = await setup([cat('a', 'Rosas')], cat('new', 'Mix boxes'));
    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: {} }));
    expect(names()).toEqual(['Mix boxes', 'Rosas']);
    expect(snack).toHaveBeenCalledWith('Category "Mix boxes" created', 'OK', expect.anything());
  });

  it('rename opens the same form with the category', async () => {
    const rosas = cat('a', 'Rosas');
    const { el, settle, names, open } = await setup([rosas], { ...rosas, name: 'Rosas premium' });
    el.querySelector<HTMLButtonElement>('button[aria-label="Rename Rosas"]')!.click();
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
    expect(el.querySelector('[aria-label="Rename Rosas"]')).toBeNull();
    expect(el.querySelector('[aria-label="Delete Rosas"]')).toBeNull();
    expect(el.querySelector<HTMLButtonElement>('#category-a .category-active button[role="switch"]')!.disabled).toBe(true);
  });
});

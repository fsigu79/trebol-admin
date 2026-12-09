import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { of } from 'rxjs';
import { TABLER_ICONS } from '@core/config/tabler-icons';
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

  /** `dialogResult`: lo que devuelve el formulario de categoría al cerrarse. */
  async function setup(initial: Category[], dialogResult?: Category) {
    // MaterialModule (en los imports del componente) trae sus propios MatDialog y MatSnackBar: se espían
    // los métodos. El aviso real deja un temporizador de 3 s que hace esperar a whenStable.
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(dialogResult) } as never);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const remove = vi.fn(async (c: Category) => {
      if (c.productCount) throw new DomainError('Un producto la usa. Cámbiales la categoría antes de borrarla.', 'X');
    });
    const setActive = vi.fn(async (c: Category, isActive: boolean) => ({ ...c, isActive }));
    TestBed.configureTestingModule({
      imports: [CategoriesPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListCategoriesUseCase, useValue: { execute: async () => initial } },
        { provide: DeleteCategoryUseCase, useValue: { execute: remove } },
        { provide: SetCategoryActiveUseCase, useValue: { execute: setActive } },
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

  it('"Nueva categoría" abre el formulario y agrega la creada, por nombre', async () => {
    const { el, settle, names, open, snack } = await setup([cat('a', 'Rosas')], cat('new', 'Mix boxes'));
    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: {} }));
    expect(names()).toEqual(['Mix boxes', 'Rosas']);
    expect(snack).toHaveBeenCalledWith('Categoría "Mix boxes" creada', 'OK', expect.anything());
  });

  it('renombrar abre el mismo formulario con la categoría', async () => {
    const rosas = cat('a', 'Rosas');
    const { el, settle, names, open } = await setup([rosas], { ...rosas, name: 'Rosas premium' });
    el.querySelector<HTMLButtonElement>('button[aria-label="Renombrar Rosas"]')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { category: rosas } }));
    expect(names()).toEqual(['Rosas premium']);
  });

  it('cancelar el formulario no cambia nada', async () => {
    const { el, settle, names } = await setup([cat('a', 'Rosas')], undefined);
    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    expect(names()).toEqual(['Rosas']);
  });

  it('una categoría en uso muestra cuántos productos la usan y no se borra', async () => {
    const { el, settle } = await setup([cat('a', 'Rosas', 1)]);
    expect(el.querySelector('#category-a')!.textContent).toContain('1 producto');
    el.querySelector<HTMLButtonElement>('button[aria-label="Borrar Rosas"]')!.click();
    await settle();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Un producto la usa');
    expect(el.querySelector('#category-a')).not.toBeNull();
  });

  it('el switch desactiva y activa la categoría', async () => {
    const rosas = cat('a', 'Rosas');
    const { el, settle, setActive, snack } = await setup([rosas, { ...cat('b', 'Spray'), isActive: false }]);
    expect(el.textContent).toContain('2 categorías · 1 activas');
    const toggle = () => el.querySelector<HTMLButtonElement>('#category-a .category-active button[role="switch"]')!;
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    toggle().click();
    await settle();
    expect(setActive).toHaveBeenCalledWith(rosas, false);
    expect(snack).toHaveBeenCalledWith('"Rosas" desactivada', 'OK', expect.anything());
    expect(el.querySelector('#category-a')!.textContent).toContain('Desactivada');
    expect(el.textContent).toContain('2 categorías · 0 activas');
  });
});

import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { CurrentSession } from '@core/session/current-session';
import { ListCategoriesUseCase } from '@modules/categories/public-api';
import { BoxTypesUseCase, ColorsUseCase, StemLengthsUseCase } from '@modules/product-options/public-api';
import { GetProductUseCase, SaveProductUseCase } from '../../../application/use-cases/products.use-cases';
import { Product } from '../../../domain/models/product';
import { ProductEditorPage } from './product-editor.page';

const existing: Product = {
  id: 'p1',
  name: 'Freedom Rose',
  isActive: true,
  isBestSeller: true,
  categoryId: 'c1',
  category: { id: 'c1', name: 'Rosas' },
  position: 0,
  images: [
    { id: 'a', url: 'http://x/a.png' },
    { id: 'b', url: 'http://x/b.png' },
  ],
  colors: [
    { id: 'white', name: 'Blanco', hex: '#FFFFFF', isActive: true },
    { id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false },
  ],
  stemLengths: [{ id: 's50', label: '50 CM', detail: '20 inches', isActive: true }],
  boxes: [{ boxTypeId: 'eb', name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100 }],
  updatedAt: new Date(),
};

const option = { productCount: 0, updatedAt: new Date() };
const CATALOGS = {
  colors: [
    { id: 'white', name: 'Blanco', hex: '#FFFFFF', isActive: true, ...option },
    { id: 'pink', name: 'Rosado', hex: '#F4A6C0', isActive: true, ...option },
    { id: 'red', name: 'Rojo', hex: '#C8102E', isActive: false, ...option },
    { id: 'black', name: 'Negro', hex: '#000000', isActive: false, ...option },
  ],
  stemLengths: [
    { id: 's40', label: '40 CM', detail: null, isActive: true, ...option },
    { id: 's50', label: '50 CM', detail: '20 inches', isActive: true, ...option },
    { id: 's60', label: '50-60 CM', detail: null, isActive: true, ...option },
  ],
  boxTypes: [
    { id: 'eb', name: 'EB 90CM', detail: 'Eight box', isActive: true, ...option },
    { id: 'qb', name: 'QB', detail: 'Quarter box', isActive: true, ...option },
  ],
};

describe('ProductEditorPage', () => {
  const CATEGORIES = [
    { id: 'c2', name: 'Mix boxes', isActive: true, productCount: 0, updatedAt: new Date() },
    { id: 'c1', name: 'Rosas', isActive: true, productCount: 1, updatedAt: new Date() },
  ];

  afterEach(() => vi.restoreAllMocks());

  async function setup(id: string, categories = CATEGORIES, catalogs: Partial<typeof CATALOGS> = CATALOGS) {
    const save = vi.fn(async () => ({ product: existing }));
    TestBed.configureTestingModule({
      imports: [ProductEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetProductUseCase, useValue: { execute: async () => existing } },
        { provide: SaveProductUseCase, useValue: { execute: save } },
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        {
          provide: ListCategoriesUseCase,
          useValue: { execute: async () => categories },
        },
        { provide: ColorsUseCase, useValue: { list: async () => catalogs.colors ?? [] } },
        { provide: StemLengthsUseCase, useValue: { list: async () => catalogs.stemLengths ?? [] } },
        { provide: BoxTypesUseCase, useValue: { list: async () => catalogs.boxTypes ?? [] } },
      ],
    });
    const fixture = TestBed.createComponent(ProductEditorPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, button, settle, save, fixture };
  }

  it('muestra las fotos guardadas con la principal primero', async () => {
    const { el } = await setup('p1');
    const items = el.querySelectorAll('ol li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Principal');
    expect(el.querySelector('#product-photo-count')!.textContent).toContain('2 de 8 fotos');
  });

  it('hacer principal la segunda foto habilita publicar y envía el nuevo orden', async () => {
    const { el, button, settle, save } = await setup('p1');
    expect(button('Publicar cambios').disabled).toBe(true);
    el.querySelectorAll('ol li')[1].querySelector<HTMLButtonElement>('button[aria-label="Hacer principal"]')!.click();
    await settle();
    expect(button('Publicar cambios').disabled).toBe(false);
    button('Publicar cambios').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        gallery: [expect.objectContaining({ id: 'b' }), expect.objectContaining({ id: 'a' })],
      }),
    );
  });

  it('un producto nuevo activo sin fotos no se puede crear', async () => {
    const { el, button } = await setup('new');
    expect(el.textContent).toContain('Agrega al menos una foto');
    expect(button('Crear producto').disabled).toBe(true);
  });

  it('muestra la categoría guardada y envía la nueva elegida en el desplegable', async () => {
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();
    expect(el.querySelector('#product-category')!.textContent).toContain('Rosas');

    (el.querySelector('#product-category .mat-mdc-select-trigger') as HTMLElement).click();
    await settle();
    const options = [...document.querySelectorAll('mat-option')].map((o) => o.textContent!.trim());
    expect(options).toEqual(['Sin categoría', 'Mix boxes', 'Rosas']);
    ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('Mix boxes')) as HTMLElement).click();
    await settle();

    expect(button('Publicar cambios').disabled).toBe(false);
    button('Publicar cambios').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c2' } }),
    );
    fixture.destroy();
  });

  it('el switch Best seller cambia el aviso y se envía al publicar', async () => {
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();
    expect(el.querySelector('#product-best-seller-hint')!.textContent).toContain('Sale en la sección Best Sellers');
    expect(el.querySelector('#product-preview-status')!.textContent).toContain('En Best Sellers al publicar');
    el.querySelector<HTMLButtonElement>('#product-best-seller button[role="switch"]')!.click();
    await settle();
    expect(el.querySelector('#product-best-seller-hint')!.textContent).toContain('No sale en la sección');
    expect(el.querySelector('#product-preview-status')!.textContent).toContain('Activo, fuera de Best Sellers');
    button('Publicar cambios').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.objectContaining({ isActive: true, isBestSeller: false }) }),
    );
    fixture.destroy();
  });

  it('solo ofrece categorías activas, salvo la que el producto ya tiene', async () => {
    const { el, settle, fixture } = await setup('p1', [
      CATEGORIES[0],
      { ...CATEGORIES[1], isActive: false },
      { id: 'c3', name: 'Spray', isActive: false, productCount: 0, updatedAt: new Date() },
    ]);
    await settle();
    expect(el.querySelector('#product-category-hint')!.textContent).toContain('Está desactivada');
    expect(el.querySelector('#product-preview figcaption')!.textContent).toContain('Sin categoría');

    (el.querySelector('#product-category .mat-mdc-select-trigger') as HTMLElement).click();
    await settle();
    const options = [...document.querySelectorAll('mat-option')].map((o) => o.textContent!.replace(/\s+/g, ' ').trim());
    expect(options).toEqual(['Sin categoría', 'Mix boxes', 'Rosas (desactivada)']);
    fixture.destroy();
  });

  it('"Nueva categoría" abre el formulario de categorías, la agrega al desplegable y la elige', async () => {
    const created = { id: 'c9', name: 'Spray roses', isActive: true, productCount: 0, updatedAt: new Date() };
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(created) } as never);
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();

    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    await settle(); // la opción nueva se dibuja y luego mat-select muestra la elegida
    expect(open).toHaveBeenCalledTimes(1);
    expect(el.querySelector('#product-category')!.textContent).toContain('Spray roses');

    button('Publicar cambios').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c9' } }),
    );
    vi.restoreAllMocks();
    fixture.destroy();
  });

  describe('Variaciones', () => {
    const chips = (el: HTMLElement, group: string) =>
      [...el.querySelectorAll<HTMLButtonElement>(`#${group} button`)].map((b) =>
        [...b.children].map((c) => c.textContent!.trim()).filter(Boolean).join(' '),
      );
    const chip = (el: HTMLElement, group: string, text: string) =>
      [...el.querySelectorAll<HTMLButtonElement>(`#${group} button`)].find((b) => b.textContent!.includes(text))!;

    it('muestra las opciones activas y las que ya tiene (aunque estén desactivadas), con lo guardado elegido', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      // Negro está desactivado y el producto no lo tiene: no se ofrece. Rojo sí, marcado inactivo.
      expect(chips(el, 'variation-colors')).toEqual(['Blanco 1', 'Rosado', 'Rojo (inactivo) 2']);
      expect(chip(el, 'variation-colors', 'Rojo').getAttribute('aria-pressed')).toBe('true');
      expect(chip(el, 'variation-stem-lengths', '50 CM').getAttribute('aria-pressed')).toBe('true');
      expect(chip(el, 'variation-stem-lengths', '40 CM').getAttribute('aria-pressed')).toBe('false');
      const rows = el.querySelectorAll('#variation-boxes .variation-box');
      expect(rows).toHaveLength(1);
      expect(rows[0].textContent).toContain('EB 90CM');
      expect(rows[0].querySelector<HTMLInputElement>('.box-stems')!.value).toBe('100');
      expect(el.textContent).toContain('Administrar colores');
      fixture.destroy();
    });

    it('envía colores en el orden elegido, longitudes en el del catálogo y las cajas; el contenido no cambia', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      chip(el, 'variation-colors', 'Blanco').click(); // quita Blanco: queda Rojo
      chip(el, 'variation-colors', 'Rosado').click(); // Rojo, Rosado
      chip(el, 'variation-stem-lengths', '40 CM').click();
      await settle();
      expect(chips(el, 'variation-colors')).toEqual(['Blanco', 'Rosado 2', 'Rojo (inactivo) 1']);

      // Otra caja EB con otra cantidad de tallos: se permite.
      el.querySelector<HTMLButtonElement>('#add-box')!.click();
      await settle();
      (el.querySelector('#box-type-1 .mat-mdc-select-trigger') as HTMLElement).click();
      await settle();
      ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('EB 90CM')) as HTMLElement).click();
      const stems = el.querySelectorAll<HTMLInputElement>('.box-stems')[1];
      stems.value = '120';
      stems.dispatchEvent(new Event('input'));
      await settle();

      expect(button('Publicar cambios').disabled).toBe(false);
      button('Publicar cambios').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c1' },
          variations: {
            colorIds: ['red', 'pink'],
            stemLengthIds: ['s40', 's50'],
            boxes: [
              { boxTypeId: 'eb', stemsPerBox: 100 },
              { boxTypeId: 'eb', stemsPerBox: 120 },
            ],
          },
        }),
      );
      fixture.destroy();
    });

    it('valida las cajas: tallos enteros de 1 a 10000 y sin repetir caja y cantidad', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      const stems = () => el.querySelectorAll<HTMLInputElement>('.box-stems');
      const errors = () => [...el.querySelectorAll('.box-error')].map((e) => e.textContent!.trim());

      stems()[0].value = '0';
      stems()[0].dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual(['La cantidad de tallos debe ser un número entero entre 1 y 10000.']);

      stems()[0].value = '100';
      stems()[0].dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('#add-box')!.click();
      await settle();
      button('Publicar cambios').click(); // la fila nueva está vacía
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(errors()).toEqual(['Elige el tipo de caja.']);

      (el.querySelector('#box-type-1 .mat-mdc-select-trigger') as HTMLElement).click();
      await settle();
      ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('EB 90CM')) as HTMLElement).click();
      stems()[1].value = '100';
      stems()[1].dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual(['Esta caja ya está con esa cantidad de tallos.']);
      button('Publicar cambios').click();
      await settle();
      expect(save).not.toHaveBeenCalled();

      el.querySelector<HTMLButtonElement>('button[aria-label="Quitar caja 2"]')!.click();
      await settle();
      expect(errors()).toEqual([]);
      fixture.destroy();
    });

    it('descartar vuelve a las variaciones guardadas', async () => {
      const { el, button, settle, fixture } = await setup('p1');
      await settle();
      chip(el, 'variation-colors', 'Rosado').click();
      el.querySelector<HTMLButtonElement>('button[aria-label="Quitar caja 1"]')!.click();
      await settle();
      expect(el.querySelector('#product-status')!.textContent).toContain('Cambios sin publicar');
      button('Descartar').click();
      await settle();
      expect(chips(el, 'variation-colors')).toEqual(['Blanco 1', 'Rosado', 'Rojo (inactivo) 2']);
      expect(el.querySelectorAll('#variation-boxes .variation-box')).toHaveLength(1);
      expect(button('Publicar cambios').disabled).toBe(true);
      fixture.destroy();
    });

    it('con catálogos vacíos lo avisa; un producto nuevo envía variaciones vacías', async () => {
      const { el, button, settle, save, fixture } = await setup('new', CATEGORIES, {});
      await settle();
      expect(el.textContent).toContain('Aún no hay colores activos.');
      expect(el.textContent).toContain('Aún no hay longitudes activas.');
      expect(el.textContent).toContain('Aún no hay cajas activas.');
      expect(el.querySelector('#add-box')).toBeNull();

      el.querySelector<HTMLButtonElement>('#product-active-label')?.closest('div')?.parentElement
        ?.querySelector<HTMLButtonElement>('button[role="switch"]')!.click(); // inactivo: no exige fotos
      const name = el.querySelector<HTMLInputElement>('#product-name')!;
      name.value = 'Nuevo';
      name.dispatchEvent(new Event('input'));
      await settle();
      button('Crear producto').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ variations: { colorIds: [], stemLengthIds: [], boxes: [] } }),
      );
      fixture.destroy();
    });
  });
});

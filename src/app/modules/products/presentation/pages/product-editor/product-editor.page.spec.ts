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
import { DomainError } from '@shared/domain/domain-error';
import {
  CheckProductSlugUseCase,
  GetProductUseCase,
  SaveProductUseCase,
} from '../../../application/use-cases/products.use-cases';
import { PRODUCT_SLUG_TAKEN, Product } from '../../../domain/models/product';
import { ProductEditorPage, SLUG_CHECK_DELAY_MS } from './product-editor.page';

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
  slug: 'freedom-rose',
  subtitle: 'From Ecuador',
  description: 'Uno.\n\nDos.',
  specs: [
    { label: 'Type', value: 'Rose' },
    { label: 'Vase Life', value: '15 days' },
    { label: 'Role', value: 'Focal' },
  ],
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
    const save = vi.fn<(input: unknown) => Promise<{ product: Product }>>(async () => ({ product: existing }));
    const check = vi.fn(async (slug: string) => ({ slug, valid: true, available: slug !== 'cupid-love' }));
    TestBed.configureTestingModule({
      imports: [ProductEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetProductUseCase, useValue: { execute: async () => existing } },
        { provide: SaveProductUseCase, useValue: { execute: save } },
        { provide: CheckProductSlugUseCase, useValue: { execute: check } },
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
    return { el, button, settle, save, check, fixture };
  }

  it('muestra las fotos guardadas con la principal primero', async () => {
    const { el } = await setup('p1');
    const items = el.querySelectorAll('#product-gallery li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Principal');
    expect(el.querySelector('#product-photo-count')!.textContent).toContain('2 de 8 fotos');
  });

  it('hacer principal la segunda foto habilita publicar y envía el nuevo orden', async () => {
    const { el, button, settle, save } = await setup('p1');
    expect(button('Publicar cambios').disabled).toBe(true);
    el.querySelectorAll('#product-gallery li')[1].querySelector<HTMLButtonElement>('button[aria-label="Hacer principal"]')!.click();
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
    /** Lo que tiene el producto: texto de cada opción agregada. */
    const added = (el: HTMLElement, group: string) =>
      [...el.querySelectorAll<HTMLElement>(`#${group} .added-option`)].map((li) =>
        [...li.children].map((c) => c.textContent!.trim()).filter(Boolean).join(' '),
      );
    const remove = (el: HTMLElement, name: string) =>
      el.querySelector<HTMLButtonElement>(`button[aria-label="Quitar ${name}"]`)!.click();
    /** Abre "Agregar…" y elige una opción del catálogo general. */
    const add = async (el: HTMLElement, trigger: string, group: string, text: string, settle: () => Promise<void>) => {
      if (!el.querySelector(`#${group}-options`)) el.querySelector<HTMLButtonElement>(`#${trigger}`)!.click();
      await settle();
      [...el.querySelectorAll<HTMLButtonElement>(`#${group}-options button`)].find((b) => b.textContent!.includes(text))!.click();
      await settle();
    };
    const offered = (el: HTMLElement, group: string) =>
      [...el.querySelectorAll<HTMLButtonElement>(`#${group}-options button`)].map((b) => b.textContent!.replace(/\s+/g, ' ').trim());

    it('muestra la configuración propia del producto y ofrece para agregar solo las activas que no tiene', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      // Lo guardado, en su orden; Rojo está desactivado en el catálogo pero el producto lo conserva.
      expect(added(el, 'variation-colors')).toEqual(['1 Blanco', '2 Rojo (inactivo)']);
      expect(added(el, 'variation-stem-lengths')).toEqual(['50 CM · 20 inches']);
      // El catálogo general no se muestra hasta pedir "Agregar color"; ahí no están Blanco, Rojo ni Negro (inactivo).
      expect(el.querySelector('#variation-colors-options')).toBeNull();
      el.querySelector<HTMLButtonElement>('#add-color')!.click();
      await settle();
      expect(offered(el, 'variation-colors')).toEqual(['Rosado']);
      el.querySelector<HTMLButtonElement>('#add-stem-length')!.click();
      await settle();
      expect(offered(el, 'variation-stem-lengths').map((t) => t.split(' ·')[0])).toEqual(['40 CM', '50-60 CM']);
      const rows = el.querySelectorAll('#variation-boxes .variation-box');
      expect(rows).toHaveLength(1);
      expect(rows[0].textContent).toContain('EB 90CM');
      expect(rows[0].querySelector<HTMLInputElement>('.box-stems')!.value).toBe('100');
      expect(el.textContent).not.toContain('Administrar');
      expect(el.querySelector('#variation-summary')!.textContent).toContain('2 colores · 1 longitud · 1 caja');
      fixture.destroy();
    });

    it('envía colores en el orden elegido, longitudes en el del catálogo y las cajas; el contenido no cambia', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      remove(el, 'Blanco'); // queda Rojo
      await settle();
      await add(el, 'add-color', 'variation-colors', 'Rosado', settle); // Rojo, Rosado
      await add(el, 'add-stem-length', 'variation-stem-lengths', '40 CM', settle);
      expect(added(el, 'variation-colors')).toEqual(['1 Rojo (inactivo)', '2 Rosado']);
      expect(added(el, 'variation-stem-lengths')).toEqual(['40 CM', '50 CM · 20 inches']); // orden del catálogo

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
      await add(el, 'add-color', 'variation-colors', 'Rosado', settle);
      el.querySelector<HTMLButtonElement>('button[aria-label="Quitar caja 1"]')!.click();
      await settle();
      expect(el.querySelector('#product-status')!.textContent).toContain('Cambios sin publicar');
      button('Descartar').click();
      await settle();
      expect(added(el, 'variation-colors')).toEqual(['1 Blanco', '2 Rojo (inactivo)']);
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
  describe('Página del producto', () => {
    const input = (el: HTMLElement, selector: string) => el.querySelector<HTMLInputElement>(selector)!;
    const type = (el: HTMLElement, selector: string, value: string) => {
      const field = input(el, selector);
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    const blur = (el: HTMLElement, selector: string) => input(el, selector).dispatchEvent(new Event('blur'));
    const specs = (el: HTMLElement) =>
      [...el.querySelectorAll('#product-specs .spec-row')].map(
        (row) => `${row.querySelector<HTMLInputElement>('.spec-label')!.value}=${row.querySelector<HTMLInputElement>('.spec-value')!.value}`,
      );
    /** Espera la consulta de disponibilidad (con su pausa tras la última tecla). */
    const waitCheck = async (settle: () => Promise<void>) => {
      await new Promise((resolve) => setTimeout(resolve, SLUG_CHECK_DELAY_MS + 50));
      await settle();
    };
    const sentPage = (save: { mock: { calls: unknown[][] } }) =>
      (save.mock.calls.at(-1)![0] as { page: { slug: string; subtitle: string; description: string; specs: unknown[] } }).page;

    it('carga la URL, el subtítulo, la descripción y los detalles guardados', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      expect(input(el, '#product-subtitle').value).toBe('From Ecuador');
      expect(el.querySelector<HTMLTextAreaElement>('#product-description')!.value).toBe('Uno.\n\nDos.');
      expect(specs(el)).toEqual(['Type=Rose', 'Vase Life=15 days', 'Role=Focal']);
      expect(el.querySelector('#specs-count')!.textContent).toContain('3 / 20');
      fixture.destroy();
    });

    it('el inicio de la URL sigue a la categoría elegida (o /shop-all/ sin categoría)', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      const prefix = () => el.querySelector('#product-slug-prefix')!.textContent!.trim();
      expect(prefix()).toBe('/rosas/');
      const choose = async (text: string) => {
        (el.querySelector('#product-category .mat-mdc-select-trigger') as HTMLElement).click();
        await settle();
        ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes(text)) as HTMLElement).click();
        await settle();
      };
      await choose('Mix boxes');
      expect(prefix()).toBe('/mix-boxes/');
      await choose('Sin categoría');
      expect(prefix()).toBe('/shop-all/');
      fixture.destroy();
    });

    it('producto nuevo: la URL sigue al nombre hasta que se escribe a mano', async () => {
      const { el, settle, fixture } = await setup('new');
      await settle();
      type(el, '#product-name', 'Rosa Ñandú & Co');
      await settle();
      expect(input(el, '#product-slug').value).toBe('rosa-nandu-and-co');
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Se arma con el nombre');

      type(el, '#product-slug', '  Mi Rosa  ');
      blur(el, '#product-slug');
      await settle();
      expect(input(el, '#product-slug').value).toBe('mi-rosa'); // ordenada al salir del campo
      type(el, '#product-name', 'Otro nombre');
      await settle();
      expect(input(el, '#product-slug').value).toBe('mi-rosa'); // ya no sigue al nombre
      fixture.destroy();
    });

    it('producto guardado: cambiar el nombre no cambia la URL', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      type(el, '#product-name', 'Freedom Rose XL');
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      fixture.destroy();
    });

    it('un slug que ya usa otro producto se avisa y no deja publicar', async () => {
      const { el, button, settle, save, check, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'cupid-love');
      fixture.detectChanges(); // sin esperar la consulta
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Comprobando');
      expect(button('Publicar cambios').disabled).toBe(true); // mientras se consulta
      await waitCheck(settle);
      expect(check).toHaveBeenLastCalledWith('cupid-love', 'p1');
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Ese slug ya lo usa otro producto.');
      expect(input(el, '#product-slug').getAttribute('aria-invalid')).toBe('true');
      expect(button('Publicar cambios').disabled).toBe(true);

      type(el, '#product-slug', 'freedom-rose-ecuador');
      await waitCheck(settle);
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('dejarán de funcionar');
      expect(button('Publicar cambios').disabled).toBe(false);
      button('Publicar cambios').click();
      await settle();
      expect(sentPage(save).slug).toBe('freedom-rose-ecuador');
      fixture.destroy();
    });

    it('formato inválido: se avisa en el campo y no se guarda', async () => {
      const { el, button, settle, save, check, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'rosa_roja');
      await settle();
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Solo minúsculas, números y guiones');
      button('Publicar cambios').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(check).not.toHaveBeenCalled(); // con formato inválido no se consulta
      fixture.destroy();
    });

    it('un 409 al guardar se marca en el campo de la URL', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      save.mockRejectedValueOnce(new DomainError('Ese slug ya lo usa otro producto.', PRODUCT_SLUG_TAKEN));
      type(el, '#product-subtitle', 'Otro subtítulo');
      await settle();
      button('Publicar cambios').click();
      await settle();
      expect(save).toHaveBeenCalledTimes(1);
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Ese slug ya lo usa otro producto.');
      expect(input(el, '#product-slug').getAttribute('aria-invalid')).toBe('true');
      expect(button('Publicar cambios').disabled).toBe(true);
      fixture.destroy();
    });

    it('detalles: agregar, quitar y reordenar; se envían en orden junto con los textos', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      el.querySelector<HTMLButtonElement>('button[aria-label="Quitar detalle 2"]')!.click(); // sin Vase Life
      await settle();
      el.querySelector<HTMLButtonElement>('button[aria-label="Subir detalle 2"]')!.click(); // Role antes que Type
      await settle();
      el.querySelector<HTMLButtonElement>('#add-spec')!.click();
      await settle();
      type(el, '#spec-label-2', 'Bud Size');
      type(el, '#spec-value-2', '5 cm');
      type(el, '#product-subtitle', 'Nuevo subtítulo');
      type(el, '#product-description', '');
      await settle();
      expect(specs(el)).toEqual(['Role=Focal', 'Type=Rose', 'Bud Size=5 cm']);
      button('Publicar cambios').click();
      await settle();
      expect(sentPage(save)).toEqual({
        slug: 'freedom-rose',
        subtitle: 'Nuevo subtítulo',
        description: '',
        specs: [
          { label: 'Role', value: 'Focal' },
          { label: 'Type', value: 'Rose' },
          { label: 'Bud Size', value: '5 cm' },
        ],
      });
      fixture.destroy();
    });

    it('sin detalles ofrece los habituales; cada fila exige detalle y valor', async () => {
      const { el, button, settle, save, fixture } = await setup('new');
      await settle();
      expect(el.querySelector('#specs-empty')).not.toBeNull();
      el.querySelector<HTMLButtonElement>('#specs-usual')!.click();
      await settle();
      expect(specs(el)).toEqual(['Type=', 'Vase Life=', 'Bud Size=', 'Bud Diameter=', 'Petal Count=', 'Role=']);

      el.querySelector<HTMLButtonElement>('#product-active-label')?.closest('div')?.parentElement
        ?.querySelector<HTMLButtonElement>('button[role="switch"]')!.click(); // inactivo: no exige fotos
      type(el, '#product-name', 'Nueva rosa');
      await settle();
      button('Crear producto').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      const errors = [...el.querySelectorAll('.spec-error')].map((e) => e.textContent!.trim());
      expect(errors).toHaveLength(6);
      expect(errors[0]).toBe('Escribe el valor del detalle.');
      fixture.destroy();
    });

    it('descartar vuelve a la URL, los textos y los detalles guardados', async () => {
      const { el, button, settle, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'otra-url');
      type(el, '#product-subtitle', 'Otro');
      el.querySelector<HTMLButtonElement>('button[aria-label="Quitar detalle 1"]')!.click();
      el.querySelector<HTMLButtonElement>('button[aria-label="Bajar detalle 1"]')!.click();
      await settle();
      expect(el.querySelector('#product-status')!.textContent).toContain('Cambios sin publicar');
      button('Descartar').click();
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      expect(input(el, '#product-subtitle').value).toBe('From Ecuador');
      expect(specs(el)).toEqual(['Type=Rose', 'Vase Life=15 days', 'Role=Focal']);
      expect(button('Publicar cambios').disabled).toBe(true);
      fixture.destroy();
    });
  });
});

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
  boxes: [{ boxTypeId: 'eb', name: 'EB 90CM', detail: 'Eight box', isActive: true, stemsPerBox: 100, stemsPerBunch: null }],
  slug: 'freedom-rose',
  subtitle: 'From Ecuador',
  description: 'Uno.\n\nDos.',
  longDescription: 'Largo uno.\n\nLargo dos.',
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

  async function setup(
    id: string,
    categories = CATEGORIES,
    catalogs: Partial<typeof CATALOGS> = CATALOGS,
    can: (permission: string) => boolean = () => true,
  ) {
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
        { provide: CurrentSession, useValue: { hasPermission: can } },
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

  it('with products.read only, a saved product is view only', async () => {
    const { el } = await setup(existing.id, CATEGORIES, CATALOGS, (p) => p === 'products.read');
    expect(el.querySelector('#product-read-only')).not.toBeNull();
    expect([...el.querySelectorAll('button')].some((b) => b.textContent!.includes('Publish changes'))).toBe(false);
    expect([...el.querySelectorAll('button')].some((b) => b.textContent!.includes('Add photos'))).toBe(false);
    expect(el.querySelector<HTMLInputElement>('#product-name')!.disabled).toBe(true);
    // Inside a disabled fieldset: the button's own `disabled` stays false, but it can't be used.
    expect(el.querySelector('#add-spec, #specs-usual')!.matches(':disabled')).toBe(true);
  });

  it('shows the saved photos with the main one first', async () => {
    const { el } = await setup('p1');
    const items = el.querySelectorAll('#product-gallery li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Main');
    expect(el.querySelector('#product-photo-count')!.textContent).toContain('2 of 8 photos');
  });

  it('making the second photo main enables publish and sends the new order', async () => {
    const { el, button, settle, save } = await setup('p1');
    expect(button('Publish changes').disabled).toBe(true);
    el.querySelectorAll('#product-gallery li')[1].querySelector<HTMLButtonElement>('button[aria-label="Make main"]')!.click();
    await settle();
    expect(button('Publish changes').disabled).toBe(false);
    button('Publish changes').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        gallery: [expect.objectContaining({ id: 'b' }), expect.objectContaining({ id: 'a' })],
      }),
    );
  });

  it('a new active product without photos cannot be created', async () => {
    const { el, button } = await setup('new');
    expect(el.textContent).toContain('Add at least one photo');
    expect(button('Create product').disabled).toBe(true);
  });

  it('shows the saved category and sends the new one chosen in the dropdown', async () => {
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();
    expect(el.querySelector('#product-category')!.textContent).toContain('Rosas');

    (el.querySelector('#product-category .mat-mdc-select-trigger') as HTMLElement).click();
    await settle();
    const options = [...document.querySelectorAll('mat-option')].map((o) => o.textContent!.trim());
    expect(options).toEqual(['No category', 'Mix boxes', 'Rosas']);
    ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('Mix boxes')) as HTMLElement).click();
    await settle();

    expect(button('Publish changes').disabled).toBe(false);
    button('Publish changes').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c2' } }),
    );
    fixture.destroy();
  });

  it('the Best seller switch changes the hint and is sent on publish', async () => {
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();
    expect(el.querySelector('#product-best-seller-hint')!.textContent).toContain('Appears in the home page Best Sellers section');
    expect(el.querySelector('#product-preview-status')!.textContent).toContain('In Best Sellers when published');
    el.querySelector<HTMLButtonElement>('#product-best-seller button[role="switch"]')!.click();
    await settle();
    expect(el.querySelector('#product-best-seller-hint')!.textContent).toContain('Not in the home page Best Sellers section');
    expect(el.querySelector('#product-preview-status')!.textContent).toContain('Active, not in Best Sellers');
    button('Publish changes').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.objectContaining({ isActive: true, isBestSeller: false }) }),
    );
    fixture.destroy();
  });

  it('only offers active categories, except the one the product already has', async () => {
    const { el, settle, fixture } = await setup('p1', [
      CATEGORIES[0],
      { ...CATEGORIES[1], isActive: false },
      { id: 'c3', name: 'Spray', isActive: false, productCount: 0, updatedAt: new Date() },
    ]);
    await settle();
    expect(el.querySelector('#product-category-hint')!.textContent).toContain("It's inactive");
    expect(el.querySelector('#product-preview figcaption')!.textContent).toContain('No category');

    (el.querySelector('#product-category .mat-mdc-select-trigger') as HTMLElement).click();
    await settle();
    const options = [...document.querySelectorAll('mat-option')].map((o) => o.textContent!.replace(/\s+/g, ' ').trim());
    expect(options).toEqual(['No category', 'Mix boxes', 'Rosas (inactive)']);
    fixture.destroy();
  });

  it('"New category" opens the category form, adds it to the dropdown and selects it', async () => {
    const created = { id: 'c9', name: 'Spray roses', isActive: true, productCount: 0, updatedAt: new Date() };
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(created) } as never);
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const { el, button, settle, save, fixture } = await setup('p1');
    await settle();

    el.querySelector<HTMLButtonElement>('#new-category')!.click();
    await settle();
    await settle(); // the new option renders and then mat-select shows the selected one
    expect(open).toHaveBeenCalledTimes(1);
    expect(el.querySelector('#product-category')!.textContent).toContain('Spray roses');

    button('Publish changes').click();
    await settle();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c9' } }),
    );
    vi.restoreAllMocks();
    fixture.destroy();
  });

  describe('Variations', () => {
    /** What the product has: the text of each added option. */
    const added = (el: HTMLElement, group: string) =>
      [...el.querySelectorAll<HTMLElement>(`#${group} .added-option`)].map((li) =>
        [...li.children].map((c) => c.textContent!.trim()).filter(Boolean).join(' '),
      );
    const remove = (el: HTMLElement, name: string) =>
      el.querySelector<HTMLButtonElement>(`button[aria-label="Remove ${name}"]`)!.click();
    /** Opens "Add…" and picks an option from the general catalog. */
    const add = async (el: HTMLElement, trigger: string, group: string, text: string, settle: () => Promise<void>) => {
      if (!el.querySelector(`#${group}-options`)) el.querySelector<HTMLButtonElement>(`#${trigger}`)!.click();
      await settle();
      [...el.querySelectorAll<HTMLButtonElement>(`#${group}-options button`)].find((b) => b.textContent!.includes(text))!.click();
      await settle();
    };
    const offered = (el: HTMLElement, group: string) =>
      [...el.querySelectorAll<HTMLButtonElement>(`#${group}-options button`)].map((b) => b.textContent!.replace(/\s+/g, ' ').trim());

    it('shows the product\'s own configuration and only offers active ones it does not have', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      // The saved ones, in order; Rojo is inactive in the catalog but the product keeps it.
      expect(added(el, 'variation-colors')).toEqual(['1 Blanco', '2 Rojo (inactive)']);
      expect(added(el, 'variation-stem-lengths')).toEqual(['50 CM · 20 inches']);
      // The general catalog is hidden until "Add color" is pressed; Blanco, Rojo and Negro (inactive) aren't there.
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
      expect(el.querySelector('#variation-summary')!.textContent).toContain('2 colors · 1 stem length · 1 box');
      fixture.destroy();
    });

    it('sends colors in the chosen order, stem lengths in catalog order and the boxes; content is unchanged', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      remove(el, 'Blanco'); // Rojo remains
      await settle();
      await add(el, 'add-color', 'variation-colors', 'Rosado', settle); // Rojo, Rosado
      await add(el, 'add-stem-length', 'variation-stem-lengths', '40 CM', settle);
      expect(added(el, 'variation-colors')).toEqual(['1 Rojo (inactive)', '2 Rosado']);
      expect(added(el, 'variation-stem-lengths')).toEqual(['40 CM', '50 CM · 20 inches']); // catalog order

      // Another EB box with a different stem count: allowed.
      el.querySelector<HTMLButtonElement>('#add-box')!.click();
      await settle();
      (el.querySelector('#box-type-1 .mat-mdc-select-trigger') as HTMLElement).click();
      await settle();
      ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('EB 90CM')) as HTMLElement).click();
      const stems = el.querySelectorAll<HTMLInputElement>('.box-stems')[1];
      stems.value = '120';
      stems.dispatchEvent(new Event('input'));
      await settle();

      expect(button('Publish changes').disabled).toBe(false);
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: { name: 'Freedom Rose', isActive: true, isBestSeller: true, categoryId: 'c1' },
          variations: {
            colorIds: ['red', 'pink'],
            stemLengthIds: ['s40', 's50'],
            boxes: [
              { boxTypeId: 'eb', stemsPerBox: 100, stemsPerBunch: null },
              { boxTypeId: 'eb', stemsPerBox: 120, stemsPerBunch: null },
            ],
          },
        }),
      );
      fixture.destroy();
    });

    it('validates boxes: whole stems from 1 to 10000 and no repeated box and count', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      const stems = () => el.querySelectorAll<HTMLInputElement>('.box-stems');
      const errors = () => [...el.querySelectorAll('.box-error')].map((e) => e.textContent!.trim());

      stems()[0].value = '0';
      stems()[0].dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual(['Stem count must be a whole number between 1 and 10000.']);

      stems()[0].value = '100';
      stems()[0].dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('#add-box')!.click();
      await settle();
      button('Publish changes').click(); // the new row is empty
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(errors()).toEqual(['Choose the box type.']);

      (el.querySelector('#box-type-1 .mat-mdc-select-trigger') as HTMLElement).click();
      await settle();
      ([...document.querySelectorAll('mat-option')].find((o) => o.textContent!.includes('EB 90CM')) as HTMLElement).click();
      stems()[1].value = '100';
      stems()[1].dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual(['This box is already listed with that stem count.']);
      button('Publish changes').click();
      await settle();
      expect(save).not.toHaveBeenCalled();

      el.querySelector<HTMLButtonElement>('button[aria-label="Remove box 2"]')!.click();
      await settle();
      expect(errors()).toEqual([]);
      fixture.destroy();
    });

    it('stems per bunch: optional, it must divide the stems per box and it is sent', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      const bunch = el.querySelector<HTMLInputElement>('.box-bunch')!;
      const errors = () => [...el.querySelectorAll('.box-error')].map((e) => e.textContent!.trim());

      bunch.value = '30'; // 100 stems don't split into bunches of 30
      bunch.dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual(['Stems per bunch must be a whole number that divides the stems per box.']);
      button('Publish changes').click();
      await settle();
      expect(save).not.toHaveBeenCalled();

      bunch.value = '25';
      bunch.dispatchEvent(new Event('input'));
      await settle();
      expect(errors()).toEqual([]);
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          variations: expect.objectContaining({ boxes: [{ boxTypeId: 'eb', stemsPerBox: 100, stemsPerBunch: 25 }] }),
        }),
      );
      fixture.destroy();
    });

    it('discard goes back to the saved variations', async () => {
      const { el, button, settle, fixture } = await setup('p1');
      await settle();
      await add(el, 'add-color', 'variation-colors', 'Rosado', settle);
      el.querySelector<HTMLButtonElement>('button[aria-label="Remove box 1"]')!.click();
      await settle();
      expect(el.querySelector('#product-status')!.textContent).toContain('Unpublished changes');
      button('Discard').click();
      await settle();
      expect(added(el, 'variation-colors')).toEqual(['1 Blanco', '2 Rojo (inactive)']);
      expect(el.querySelectorAll('#variation-boxes .variation-box')).toHaveLength(1);
      expect(button('Publish changes').disabled).toBe(true);
      fixture.destroy();
    });

    it('with empty catalogs it says so; a new product sends empty variations', async () => {
      const { el, button, settle, save, fixture } = await setup('new', CATEGORIES, {});
      await settle();
      expect(el.textContent).toContain('No active colors yet.');
      expect(el.textContent).toContain('No active stem lengths yet.');
      expect(el.textContent).toContain('No active boxes yet.');
      expect(el.querySelector('#add-box')).toBeNull();

      el.querySelector<HTMLButtonElement>('#product-active-label')?.closest('div')?.parentElement
        ?.querySelector<HTMLButtonElement>('button[role="switch"]')!.click(); // inactive: no photos required
      const name = el.querySelector<HTMLInputElement>('#product-name')!;
      name.value = 'New';
      name.dispatchEvent(new Event('input'));
      await settle();
      button('Create product').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ variations: { colorIds: [], stemLengthIds: [], boxes: [] } }),
      );
      fixture.destroy();
    });
  });
  describe('Product page', () => {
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
    /** Waits for the availability check (with its pause after the last keystroke). */
    const waitCheck = async (settle: () => Promise<void>) => {
      await new Promise((resolve) => setTimeout(resolve, SLUG_CHECK_DELAY_MS + 50));
      await settle();
    };
    const sentPage = (save: { mock: { calls: unknown[][] } }) =>
      (save.mock.calls.at(-1)![0] as { page: { slug: string; subtitle: string; description: string; specs: unknown[] } }).page;

    it('loads the saved URL, subtitle, description and details', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      expect(input(el, '#product-subtitle').value).toBe('From Ecuador');
      expect(el.querySelector<HTMLTextAreaElement>('#product-description')!.value).toBe('Uno.\n\nDos.');
      expect(el.querySelector<HTMLTextAreaElement>('#product-long-description')!.value).toBe('Largo uno.\n\nLargo dos.');
      expect(specs(el)).toEqual(['Type=Rose', 'Vase Life=15 days', 'Role=Focal']);
      expect(el.querySelector('#specs-count')!.textContent).toContain('3 / 20');
      fixture.destroy();
    });

    it('the URL prefix follows the chosen category (or /shop-all/ without one)', async () => {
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
      await choose('No category');
      expect(prefix()).toBe('/shop-all/');
      fixture.destroy();
    });

    it('new product: the URL follows the name until typed by hand', async () => {
      const { el, settle, fixture } = await setup('new');
      await settle();
      type(el, '#product-name', 'Rosa Ñandú & Co');
      await settle();
      expect(input(el, '#product-slug').value).toBe('rosa-nandu-and-co');
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Built from the name');

      type(el, '#product-slug', '  Mi Rosa  ');
      blur(el, '#product-slug');
      await settle();
      expect(input(el, '#product-slug').value).toBe('mi-rosa'); // tidied on leaving the field
      type(el, '#product-name', 'Another name');
      await settle();
      expect(input(el, '#product-slug').value).toBe('mi-rosa'); // no longer follows the name
      fixture.destroy();
    });

    it('saved product: changing the name does not change the URL', async () => {
      const { el, settle, fixture } = await setup('p1');
      await settle();
      type(el, '#product-name', 'Freedom Rose XL');
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      fixture.destroy();
    });

    it('a slug used by another product is flagged and blocks publishing', async () => {
      const { el, button, settle, save, check, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'cupid-love');
      fixture.detectChanges(); // without waiting for the check
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Checking');
      expect(button('Publish changes').disabled).toBe(true); // while checking
      await waitCheck(settle);
      expect(check).toHaveBeenLastCalledWith('cupid-love', 'p1');
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Another product already uses that slug.');
      expect(input(el, '#product-slug').getAttribute('aria-invalid')).toBe('true');
      expect(button('Publish changes').disabled).toBe(true);

      type(el, '#product-slug', 'freedom-rose-ecuador');
      await waitCheck(settle);
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('will stop working');
      expect(button('Publish changes').disabled).toBe(false);
      button('Publish changes').click();
      await settle();
      expect(sentPage(save).slug).toBe('freedom-rose-ecuador');
      fixture.destroy();
    });

    it('invalid format: flagged on the field and not saved', async () => {
      const { el, button, settle, save, check, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'rosa_roja');
      await settle();
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Lowercase letters, numbers and hyphens');
      button('Publish changes').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(check).not.toHaveBeenCalled(); // with an invalid format it isn't checked
      fixture.destroy();
    });

    it('a 409 on save is flagged on the URL field', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      save.mockRejectedValueOnce(new DomainError('Another product already uses that slug.', PRODUCT_SLUG_TAKEN));
      type(el, '#product-subtitle', 'Another subtitle');
      await settle();
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledTimes(1);
      expect(el.querySelector('#product-slug-hint')!.textContent).toContain('Another product already uses that slug.');
      expect(input(el, '#product-slug').getAttribute('aria-invalid')).toBe('true');
      expect(button('Publish changes').disabled).toBe(true);
      fixture.destroy();
    });

    it('details: add, remove and reorder; sent in order along with the texts', async () => {
      const { el, button, settle, save, fixture } = await setup('p1');
      await settle();
      el.querySelector<HTMLButtonElement>('button[aria-label="Remove detail 2"]')!.click(); // without Vase Life
      await settle();
      el.querySelector<HTMLButtonElement>('button[aria-label="Move detail 2 up"]')!.click(); // Role before Type
      await settle();
      el.querySelector<HTMLButtonElement>('#add-spec')!.click();
      await settle();
      type(el, '#spec-label-2', 'Bud Size');
      type(el, '#spec-value-2', '5 cm');
      type(el, '#product-subtitle', 'New subtitle');
      type(el, '#product-description', '');
      type(el, '#product-long-description', 'New long text.');
      await settle();
      expect(specs(el)).toEqual(['Role=Focal', 'Type=Rose', 'Bud Size=5 cm']);
      button('Publish changes').click();
      await settle();
      expect(sentPage(save)).toEqual({
        slug: 'freedom-rose',
        subtitle: 'New subtitle',
        description: '',
        longDescription: 'New long text.',
        specs: [
          { label: 'Role', value: 'Focal' },
          { label: 'Type', value: 'Rose' },
          { label: 'Bud Size', value: '5 cm' },
        ],
      });
      fixture.destroy();
    });

    it('without details offers the usual ones; each row requires a detail and a value', async () => {
      const { el, button, settle, save, fixture } = await setup('new');
      await settle();
      expect(el.querySelector('#specs-empty')).not.toBeNull();
      el.querySelector<HTMLButtonElement>('#specs-usual')!.click();
      await settle();
      expect(specs(el)).toEqual(['Type=', 'Vase Life=', 'Bud Size=', 'Bud Diameter=', 'Petal Count=', 'Role=']);

      el.querySelector<HTMLButtonElement>('#product-active-label')?.closest('div')?.parentElement
        ?.querySelector<HTMLButtonElement>('button[role="switch"]')!.click(); // inactive: no photos required
      type(el, '#product-name', 'New rose');
      await settle();
      button('Create product').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      const errors = [...el.querySelectorAll('.spec-error')].map((e) => e.textContent!.trim());
      expect(errors).toHaveLength(6);
      expect(errors[0]).toBe('Enter the detail value.');
      fixture.destroy();
    });

    it('discard goes back to the saved URL, texts and details', async () => {
      const { el, button, settle, fixture } = await setup('p1');
      await settle();
      type(el, '#product-slug', 'otra-url');
      type(el, '#product-subtitle', 'Other');
      el.querySelector<HTMLButtonElement>('button[aria-label="Remove detail 1"]')!.click();
      el.querySelector<HTMLButtonElement>('button[aria-label="Move detail 1 down"]')!.click();
      await settle();
      expect(el.querySelector('#product-status')!.textContent).toContain('Unpublished changes');
      button('Discard').click();
      await settle();
      expect(input(el, '#product-slug').value).toBe('freedom-rose');
      expect(input(el, '#product-subtitle').value).toBe('From Ecuador');
      expect(specs(el)).toEqual(['Type=Rose', 'Vase Life=15 days', 'Role=Focal']);
      expect(button('Publish changes').disabled).toBe(true);
      fixture.destroy();
    });
  });
});

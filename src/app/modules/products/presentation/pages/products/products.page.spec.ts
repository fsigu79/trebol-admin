import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { Provider, importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import {
  DeleteProductUseCase,
  ListProductsUseCase,
  MoveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
  SetProductsActiveUseCase,
} from '../../../application/use-cases/products.use-cases';
import { Product } from '../../../domain/models/product';
import { ProductsPage } from './products.page';

const product = (id: string, name: string, isActive: boolean, category: string | null, isBestSeller = isActive): Product => ({
  id,
  name,
  isActive,
  isBestSeller,
  categoryId: category ? `c-${category}` : null,
  category: category ? { id: `c-${category}`, name: category } : null,
  position: 0,
  images: [{ id: `${id}-img`, url: `http://x/${id}.png` }],
  colors: [],
  stemLengths: [],
  boxes: [],
  slug: id,
  subtitle: null,
  description: null,
  longDescription: null,
  specs: [],
  updatedAt: new Date('2026-12-09T10:00:00Z'),
});

const LIST = [
  product('a', 'Red Mix Box', true, 'Mix boxes'),
  product('b', 'Freedom Rosé', false, 'Rosas'),
  product('c', 'Cupid Love', true, null),
];

describe('ProductsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(list: Product[] = LIST, url = '/', extra: Provider[] = []) {
    const setBestSeller = vi.fn(async (p: Product, isBestSeller: boolean) => ({ ...p, isBestSeller }));
    const move = vi.fn(async (products: readonly Product[], from: number, to: number) => {
      const next = [...products];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
    const remove = vi.fn(async () => undefined);
    const setManyActive = vi.fn();
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListProductsUseCase, useValue: { execute: async () => list } },
        { provide: SetProductActiveUseCase, useValue: { execute: vi.fn() } },
        { provide: SetProductBestSellerUseCase, useValue: { execute: setBestSeller } },
        { provide: SetProductsActiveUseCase, useValue: { execute: setManyActive } },
        { provide: MoveProductUseCase, useValue: { execute: move } },
        { provide: DeleteProductUseCase, useValue: { execute: remove } },
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        ...extra,
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(ProductsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('tbody tr[id]')];
    const names = () => rows().map((r) => r.querySelector('.product-name')!.textContent!.trim());
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const click = async (selector: string) => {
      el.querySelector<HTMLElement>(selector)!.click();
      await settle();
    };
    return { el, fixture, router, rows, names, settle, click, setBestSeller, move, remove, setManyActive, snack };
  }

  it('shows one row per product, in order, with its category and table headers', async () => {
    const { el, rows, names } = await setup();
    expect([...el.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toEqual([
      'Select', 'Order', 'Product', 'Category', 'Photos', 'Status', 'Best seller', 'Updated', 'Actions',
    ]);
    expect(names()).toEqual(['Red Mix Box', 'Freedom Rosé', 'Cupid Love']);
    expect(rows().map((r) => r.querySelector('.product-category')!.textContent!.trim())).toEqual([
      'Mix boxes', 'Rosas', 'No category',
    ]);
    // Narrow tables hide the Category column and show it under the name instead.
    expect(rows().map((r) => r.querySelector('.product-category-compact')!.textContent!.trim())).toEqual([
      'Mix boxes', 'Rosas', 'No category',
    ]);
  });

  it('filters by name or category (accent-insensitive) and by status; no reordering while filtered', async () => {
    const { el, names, settle } = await setup();
    const input = el.querySelector<HTMLInputElement>('#products-filter')!;
    input.value = 'rose';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(names()).toEqual(['Freedom Rosé']);
    expect(el.querySelector<HTMLButtonElement>('button[aria-label="Move Freedom Rosé up"]')!.disabled).toBe(true);
    expect(el.textContent).toContain("The order can't be changed while a filter or sort is active");

    input.value = 'mix';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(names()).toEqual(['Red Mix Box']);

    input.value = '';
    input.dispatchEvent(new Event('input'));
    [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Status"] button')].find((b) => b.textContent!.includes('Active'))!.click();
    await settle();
    expect(names()).toEqual(['Red Mix Box', 'Cupid Love']);
  });

  it('pages by 25: shows "1–25 of 27", page 2 has the rest and filtering goes back to page 1', async () => {
    const many = Array.from({ length: 27 }, (_, n) => product(`p${n}`, `Producto ${n + 1}`, true, null));
    const { el, rows, names, settle } = await setup(many);
    const summary = () => el.querySelector('ui-paginator [aria-live]')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(rows()).toHaveLength(25);
    expect(summary()).toBe('1–25 of 27');

    el.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')!.click();
    await settle();
    expect(names()).toEqual(['Producto 26', 'Producto 27']);
    expect(summary()).toBe('26–27 of 27');
    // The order shown is the real position on the site, not the row on the page.
    expect(rows()[0].querySelector<HTMLInputElement>('input.product-position')!.value).toBe('26');

    const input = el.querySelector<HTMLInputElement>('#products-filter')!;
    input.value = 'producto 1';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(summary()).toBe('1–11 of 11');
    expect(el.querySelector('button[aria-label="Page 1"]')!.getAttribute('aria-current')).toBe('page');
  });

  it('the Best seller column marks and unmarks; the "Best sellers" filter shows them', async () => {
    const list = [
      product('a', 'Red Mix Box', true, null, true),
      product('b', 'Cupid Love', true, null, false),
      product('c', 'Freedom', false, null, true),
    ];
    const { el, names, settle, setBestSeller } = await setup(list);
    expect(el.textContent).toContain('3 products · 2 active · 1 in Best Sellers');
    const sw = (id: string) => el.querySelector<HTMLButtonElement>(`#product-${id} .product-best-seller button[role="switch"]`)!;
    expect(['a', 'b', 'c'].map((id) => sw(id).getAttribute('aria-checked'))).toEqual(['true', 'false', 'true']);

    sw('b').click();
    await settle();
    expect(setBestSeller).toHaveBeenCalledWith(list[1], true);
    expect(el.textContent).toContain('2 in Best Sellers');

    [...el.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].find((b) => b.textContent!.includes('Best sellers'))!.click();
    await settle();
    expect(names()).toEqual(['Red Mix Box', 'Cupid Love', 'Freedom']);
  });

  it('flags products with fewer than 3 photos with an icon, a tooltip and an accessible text', async () => {
    const three = { ...product('d', 'Pink Floyd', true, null), images: [1, 2, 3].map((n) => ({ id: `d${n}`, url: `http://x/d${n}.png` })) };
    const { el } = await setup([product('a', 'Red Mix Box', true, null), three]);
    const low = el.querySelector('#product-a .product-photos-low')!;
    expect(low.querySelector('i-tabler')).not.toBeNull();
    expect(low.getAttribute('aria-label')).toBe('1 of 8 photos, fewer than the 3 recommended');
    expect(el.querySelector('#product-d .product-photos-low')).toBeNull();
    expect(el.querySelector('#product-d')!.textContent).toContain('3 / 8');
  });

  it('switches and buttons say which product they act on', async () => {
    const { el } = await setup();
    const labels = [...el.querySelectorAll('#product-b [aria-label]')].map((e) => e.getAttribute('aria-label'));
    expect(labels).toEqual(expect.arrayContaining([
      'Active: Freedom Rosé', 'Best seller: Freedom Rosé', 'Move Freedom Rosé up', 'Move Freedom Rosé down',
      'Edit Freedom Rosé', 'More actions for Freedom Rosé', 'Select Freedom Rosé', 'Position of Freedom Rosé, 1 to 3',
    ]));
  });

  describe('reordering', () => {
    it('moves with the position field and saves the whole order', async () => {
      const { el, names, settle, move } = await setup();
      const input = el.querySelector<HTMLInputElement>('#product-a input.product-position')!;
      input.value = '3';
      input.dispatchEvent(new Event('change'));
      await settle();
      expect(move).toHaveBeenCalledWith(LIST, 0, 2);
      expect(names()).toEqual(['Freedom Rosé', 'Cupid Love', 'Red Mix Box']);
    });

    it('an out-of-range position puts the current one back without saving', async () => {
      const { el, move } = await setup();
      const input = el.querySelector<HTMLInputElement>('#product-a input.product-position')!;
      input.value = '9';
      input.dispatchEvent(new Event('change'));
      expect(input.value).toBe('1');
      expect(move).not.toHaveBeenCalled();
    });

    it('drag and drop moves to the row it was dropped on', async () => {
      const { fixture, names, settle, move } = await setup();
      const page = [...LIST];
      await (fixture.componentInstance as unknown as { dropped: (e: unknown) => Promise<void> }).dropped({
        previousIndex: 2, currentIndex: 0, item: { data: LIST[2] }, container: { data: page },
      });
      await settle();
      expect(move).toHaveBeenCalledWith(LIST, 2, 0);
      expect(names()).toEqual(['Cupid Love', 'Red Mix Box', 'Freedom Rosé']);
    });

    it('if saving fails, the previous order comes back with a message', async () => {
      const { el, names, settle, click, move } = await setup();
      let fail!: (e: unknown) => void;
      move.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
      await click('button[aria-label="Move Freedom Rosé up"]');
      // Moved on screen at once…
      expect(names()).toEqual(['Freedom Rosé', 'Red Mix Box', 'Cupid Love']);
      fail(new DomainError('The order could not be saved.', 'X'));
      await settle();
      // …and back when saving fails.
      expect(names()).toEqual(['Red Mix Box', 'Freedom Rosé', 'Cupid Love']);
      expect(el.querySelector('[role="alert"]')!.textContent).toContain('the previous order is back');
    });

    it('locked while sorting: no position field and the arrows are disabled; "Show site order" unlocks', async () => {
      const { el, names, settle } = await setup();
      const sort = el.querySelector<HTMLSelectElement>('#products-sort')!;
      sort.value = 'name';
      sort.dispatchEvent(new Event('change'));
      await settle();
      expect(names()).toEqual(['Cupid Love', 'Freedom Rosé', 'Red Mix Box']);
      expect(el.querySelector('input.product-position')).toBeNull();
      expect(el.querySelector<HTMLButtonElement>('button[aria-label="Move Freedom Rosé up"]')!.disabled).toBe(true);
      expect(el.querySelector('#product-b .product-position')!.textContent!.trim()).toBe('2');

      [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes('Show site order'))!.click();
      await settle();
      expect(names()).toEqual(['Red Mix Box', 'Freedom Rosé', 'Cupid Love']);
      expect(el.querySelector('input.product-position')).not.toBeNull();
    });
  });

  describe('delete', () => {
    const openMenu = async (el: HTMLElement, settle: () => Promise<void>, name: string) => {
      el.querySelector<HTMLButtonElement>(`button[aria-label="More actions for ${name}"]`)!.click();
      await settle();
      return document.querySelector<HTMLButtonElement>(`.mat-mdc-menu-panel button[aria-label="Delete ${name}"]`)!;
    };

    it('is in the "⋯" menu and asks first, naming the product; cancelling deletes nothing', async () => {
      const { el, names, settle, remove } = await setup();
      const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(false) } as never);
      (await openMenu(el, settle, 'Freedom Rosé')).click();
      await settle();
      expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { product: LIST[1] } }));
      expect(remove).not.toHaveBeenCalled();
      expect(names()).toHaveLength(3);
    });

    it('confirmed: deletes it and takes it off the list', async () => {
      const { el, names, settle, remove } = await setup();
      vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(true) } as never);
      (await openMenu(el, settle, 'Freedom Rosé')).click();
      await settle();
      expect(remove).toHaveBeenCalledWith('b');
      expect(names()).toEqual(['Red Mix Box', 'Cupid Love']);
    });
  });

  describe('selection and bulk actions', () => {
    const check = (el: HTMLElement, label: string) =>
      el.querySelector<HTMLInputElement>(`mat-checkbox input[aria-label="${label}"]`)!.click();

    it('selects rows or the whole page and shows the bar with the count', async () => {
      const { el, settle } = await setup();
      expect(el.querySelector('#products-bulk-bar')).toBeNull();
      check(el, 'Select Freedom Rosé');
      await settle();
      expect(el.querySelector('#products-bulk-bar')!.textContent).toContain('1 selected');

      check(el, 'Select all products on this page');
      await settle();
      expect(el.querySelector('#products-bulk-bar')!.textContent).toContain('3 selected');

      [...el.querySelectorAll<HTMLButtonElement>('#products-bulk-bar button')].find((b) => b.textContent!.includes('Clear selection'))!.click();
      await settle();
      expect(el.querySelector('#products-bulk-bar')).toBeNull();
    });

    it('changing the filter clears the selection (it only acts on what is on screen)', async () => {
      const { el, settle } = await setup();
      check(el, 'Select Freedom Rosé');
      await settle();
      const input = el.querySelector<HTMLInputElement>('#products-filter')!;
      input.value = 'cupid';
      input.dispatchEvent(new Event('input'));
      await settle();
      expect(el.querySelector('#products-bulk-bar')).toBeNull();
    });

    it('activates the selected ones and reports which failed and why; those stay selected', async () => {
      const { el, settle, setManyActive } = await setup();
      setManyActive.mockResolvedValue({
        updated: [{ ...LIST[1], isActive: true }],
        unchanged: [LIST[0]],
        failed: [{ product: LIST[2], message: 'Add at least one photo before activating the product' }],
      });
      check(el, 'Select all products on this page');
      await settle();
      [...el.querySelectorAll<HTMLButtonElement>('#products-bulk-bar button')].find((b) => b.textContent!.includes('Activate'))!.click();
      await settle();

      expect(setManyActive).toHaveBeenCalledWith(LIST, true);
      const report = el.querySelector('#products-bulk-report')!.textContent!.replace(/\s+/g, ' ');
      expect(report).toContain('1 of 3 activated · 1 already active · 1 failed.');
      expect(report).toContain('Cupid Love: Add at least one photo before activating the product');
      expect(el.querySelector('#product-b mat-slide-toggle button[role="switch"]')!.getAttribute('aria-checked')).toBe('true');
      expect(el.querySelector('#products-bulk-bar')!.textContent).toContain('1 selected');
    });

    it('without failures it just confirms', async () => {
      const { el, settle, setManyActive, snack } = await setup();
      setManyActive.mockResolvedValue({ updated: [{ ...LIST[0], isActive: false }], unchanged: [], failed: [] });
      check(el, 'Select Red Mix Box');
      await settle();
      [...el.querySelectorAll<HTMLButtonElement>('#products-bulk-bar button')].find((b) => b.textContent!.includes('Deactivate'))!.click();
      await settle();
      expect(setManyActive).toHaveBeenCalledWith([LIST[0]], false);
      expect(snack).toHaveBeenCalledWith('1 of 1 deactivated', 'OK', expect.anything());
      expect(el.querySelector('#products-bulk-report')).toBeNull();
      expect(el.querySelector('#products-bulk-bar')).toBeNull();
    });
  });

  describe('filters, sort and the URL', () => {
    it('filters by category, or the ones without one', async () => {
      const { el, names, settle } = await setup();
      const select = el.querySelector<HTMLSelectElement>('#products-category')!;
      expect([...select.options].map((o) => o.textContent!.trim())).toEqual(['All categories', 'Mix boxes', 'Rosas', 'No category']);
      select.value = 'c-Rosas';
      select.dispatchEvent(new Event('change'));
      await settle();
      expect(names()).toEqual(['Freedom Rosé']);
      select.value = 'none';
      select.dispatchEvent(new Event('change'));
      await settle();
      expect(names()).toEqual(['Cupid Love']);
    });

    it('opens with the search, filters, sort and page from the URL', async () => {
      const many = Array.from({ length: 27 }, (_, n) => product(`p${n}`, `Producto ${n + 1}`, n % 2 === 0, null));
      const { el, names } = await setup(many, '/?q=producto&status=active&sort=name-desc&page=1&pageSize=10');
      expect(el.querySelector<HTMLInputElement>('#products-filter')!.value).toBe('producto');
      expect(el.querySelector<HTMLSelectElement>('#products-sort')!.value).toBe('name-desc');
      expect(names()[0]).toBe('Producto 9');
      expect(names()).toHaveLength(10);
    });

    it('writes the state to the URL (defaults left out)', async () => {
      const { el, router, settle } = await setup();
      const input = el.querySelector<HTMLInputElement>('#products-filter')!;
      input.value = 'rose';
      input.dispatchEvent(new Event('input'));
      const sort = el.querySelector<HTMLSelectElement>('#products-sort')!;
      sort.value = 'photos';
      sort.dispatchEvent(new Event('change'));
      await settle();
      await settle();
      expect(router.url).toBe('/?q=rose&sort=photos');
    });
  });

  describe('on phones (below 768 px)', () => {
    const phone: Provider = {
      provide: BreakpointObserver,
      useValue: { observe: () => of({ matches: true, breakpoints: {} }), isMatched: () => true },
    };
    const cards = (el: HTMLElement) => [...el.querySelectorAll('li.product-card')];

    it('shows cards instead of the table: photo, name, category, status, best seller, edit and "⋯"', async () => {
      const { el } = await setup(LIST, '/', [phone]);
      expect(el.querySelector('table')).toBeNull();
      expect(cards(el).map((c) => c.querySelector('.product-name')!.textContent!.trim())).toEqual(['Red Mix Box', 'Freedom Rosé', 'Cupid Love']);
      const card = el.querySelector('#product-card-b')!;
      expect(card.querySelector('img')!.getAttribute('src')).toBe('http://x/b.png');
      expect(card.querySelector('.product-category-compact')!.textContent!.trim()).toBe('Rosas');
      const labels = [...card.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'));
      expect(labels).toEqual(expect.arrayContaining([
        'Active: Freedom Rosé', 'Best seller: Freedom Rosé', 'Edit Freedom Rosé', 'More actions for Freedom Rosé',
      ]));
      // 44×44 px touch targets.
      for (const button of card.querySelectorAll('.ui-icon-btn')) expect(button.classList).toContain('size-11');
      // No selection on cards.
      expect(card.querySelector('mat-checkbox')).toBeNull();
    });

    it('reorders and deletes from the card menu', async () => {
      const { el, settle, move, remove } = await setup(LIST, '/', [phone]);
      el.querySelector<HTMLButtonElement>('button[aria-label="More actions for Freedom Rosé"]')!.click();
      await settle();
      [...document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel button')].find((b) => b.textContent!.includes('Move up'))!.click();
      await settle();
      expect(move).toHaveBeenCalledWith(LIST, 1, 0);
      expect(cards(el)[0].querySelector('.product-name')!.textContent!.trim()).toBe('Freedom Rosé');

      vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(true) } as never);
      el.querySelector<HTMLButtonElement>('button[aria-label="More actions for Cupid Love"]')!.click();
      await settle();
      document.querySelector<HTMLButtonElement>('.mat-mdc-menu-panel button[aria-label="Delete Cupid Love"]')!.click();
      await settle();
      expect(remove).toHaveBeenCalledWith('c');
      expect(cards(el)).toHaveLength(2);
    });
  });

  it('with products.read only: no New, no switches, no reordering, no delete', async () => {
    const readOnly = { provide: CurrentSession, useValue: { hasPermission: (p: string) => p === 'products.read' } };
    const { el, rows } = await setup(LIST, '/', [readOnly]);
    expect(el.querySelector('#new-product')).toBeNull();
    const first = rows()[0];
    for (const toggle of first.querySelectorAll<HTMLButtonElement>('button[role="switch"]')) expect(toggle.disabled).toBe(true);
    expect(first.querySelector('.product-drag-handle')!.classList).toContain('invisible');
    expect(first.querySelector<HTMLButtonElement>('[aria-label^="Move"][aria-label$="down"]')!.disabled).toBe(true);
    first.querySelector<HTMLButtonElement>('.product-more')!.click();
    expect(document.querySelector('.product-delete')).toBeNull();
  });
});

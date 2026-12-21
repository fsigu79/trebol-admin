import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import {
  DeleteProductUseCase,
  ListProductsUseCase,
  MoveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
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

  async function setup(list: Product[] = LIST) {
    const setBestSeller = vi.fn(async (p: Product, isBestSeller: boolean) => ({ ...p, isBestSeller }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListProductsUseCase, useValue: { execute: async () => list } },
        { provide: SetProductActiveUseCase, useValue: { execute: vi.fn() } },
        { provide: SetProductBestSellerUseCase, useValue: { execute: setBestSeller } },
        { provide: MoveProductUseCase, useValue: { execute: vi.fn() } },
        { provide: DeleteProductUseCase, useValue: { execute: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(ProductsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('tbody tr[id]')];
    const names = () => rows().map((r) => r.querySelector('td:nth-child(2)')!.textContent!.trim());
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, rows, names, settle, setBestSeller };
  }

  it('shows one row per product, in order, with its category and table headers', async () => {
    const { el, rows, names } = await setup();
    expect([...el.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toEqual([
      'Order', 'Product', 'Category', 'Photos', 'Status', 'Best seller', 'Updated', 'Actions',
    ]);
    expect(names()).toEqual(['Red Mix Box', 'Freedom Rosé', 'Cupid Love']);
    expect(rows().map((r) => r.querySelector('.product-category')!.textContent!.trim())).toEqual([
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
    expect(el.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.disabled).toBe(true);
    expect(el.textContent).toContain("The order can't be changed while a filter is active");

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

  it('pages by 10: shows "1–10 of 12", page 2 has the rest and filtering goes back to page 1', async () => {
    const many = Array.from({ length: 12 }, (_, n) => product(`p${n}`, `Producto ${n + 1}`, true, null));
    const { el, rows, names, settle } = await setup(many);
    const summary = () => el.querySelector('ui-paginator [aria-live]')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(rows()).toHaveLength(10);
    expect(summary()).toBe('1–10 of 12');

    el.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')!.click();
    await settle();
    expect(names()).toEqual(['Producto 11', 'Producto 12']);
    expect(summary()).toBe('11–12 of 12');
    // The order shown is the real position on the site, not the row on the page.
    expect(rows()[0].querySelector('td')!.textContent!.trim()).toBe('11');

    const input = el.querySelector<HTMLInputElement>('#products-filter')!;
    input.value = 'producto 1';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(summary()).toBe('1–4 of 4');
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
});

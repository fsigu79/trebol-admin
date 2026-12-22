import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import {
  DeleteProductLineUseCase,
  GetProductLinesHeaderUseCase,
  ListProductLinesUseCase,
  MoveProductLineUseCase,
  SaveProductLinesHeaderUseCase,
  SetProductLineActiveUseCase,
} from '../../../application/use-cases/product-lines.use-cases';
import { GRID_SLOTS, ProductLine } from '../../../domain/models/product-line';
import { ProductLinesPage } from './product-lines.page';

const line = (id: string, name: string, isActive = true): ProductLine => ({
  id,
  name,
  position: 0,
  isActive,
  href: '#product-lines',
  linkLabel: 'View products',
  imageUrl: null,
  updatedAt: new Date(),
});

describe('ProductLinesPage', () => {
  async function setup(lines: ProductLine[]) {
    const saveHeader = vi.fn(async (h) => h);
    TestBed.configureTestingModule({
      imports: [ProductLinesPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        {
          provide: GetProductLinesHeaderUseCase,
          useValue: { execute: async () => ({ title: 'Explore Our Product Lines', text: 'Roses and more.' }) },
        },
        { provide: SaveProductLinesHeaderUseCase, useValue: { execute: saveHeader } },
        { provide: ListProductLinesUseCase, useValue: { execute: async () => lines } },
        { provide: SetProductLineActiveUseCase, useValue: { execute: vi.fn() } },
        { provide: MoveProductLineUseCase, useValue: { execute: vi.fn() } },
        { provide: DeleteProductLineUseCase, useValue: { execute: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(ProductLinesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, settle, saveHeader };
  }

  it('lists the lines with their grid slot (inactive ones take no slot)', async () => {
    const { el } = await setup([line('a', 'Fresh-Cut Roses'), line('b', 'Hidden', false), line('c', 'Bouquets')]);
    const slots = [...el.querySelectorAll('tbody tr .product-line-slot')].map((td) => td.textContent!.trim());
    expect(slots).toEqual([GRID_SLOTS[0], 'No slot', GRID_SLOTS[1]]);
    expect(el.querySelector('#product-lines-count')!.textContent).toContain('3 of 4 · 2 active');
  });

  it('loads and publishes the section title and description', async () => {
    const { el, settle, saveHeader } = await setup([line('a', 'Roses')]);
    const title = el.querySelector<HTMLInputElement>('input[formcontrolname=title]')!;
    expect(title.value).toBe('Explore Our Product Lines');
    const publish = [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Publish title'))!;
    expect(publish.disabled).toBe(true);

    title.value = 'Our Lines';
    title.dispatchEvent(new Event('input'));
    await settle();
    expect(publish.disabled).toBe(false);
    publish.click();
    await settle();
    expect(saveHeader).toHaveBeenCalledWith({ title: 'Our Lines', text: 'Roses and more.' });
  });

  it('with fewer than 4 lines it links to the editor for a new one', async () => {
    const { el } = await setup([line('a', 'A')]);
    const create = el.querySelector<HTMLAnchorElement>('#new-product-line')!;
    expect(create.tagName).toBe('A');
    expect(create.getAttribute('href')).toBe('/new');
  });

  it('with 4 lines it does not allow creating more', async () => {
    const { el } = await setup([line('a', 'A'), line('b', 'B'), line('c', 'C'), line('d', 'D')]);
    const create = el.querySelector<HTMLButtonElement>('#new-product-line')!;
    expect(create.tagName).toBe('BUTTON');
    expect(create.disabled).toBe(true);
  });
});

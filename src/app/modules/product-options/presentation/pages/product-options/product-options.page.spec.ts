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
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from '../../../application/use-cases/option-catalog.use-cases';
import {
  BOX_TYPE_SPEC,
  BoxType,
  COLOR_SPEC,
  Color,
  OptionKind,
  STEM_LENGTH_SPEC,
  StemLength,
} from '../../../domain/models/product-option';
import { AnyOption } from '../../option-kinds';
import { ProductOptionsPage } from './product-options.page';

const base = { isActive: true, productCount: 0, updatedAt: new Date() };
const color = (id: string, name: string, hex: string, productCount = 0): Color => ({ ...base, id, name, hex, productCount });
const stem = (id: string, label: string, detail: string | null = null): StemLength => ({ ...base, id, label, detail });
const box = (id: string, name: string, detail: string | null = null, productCount = 0): BoxType => ({
  ...base,
  id,
  name,
  detail,
  productCount,
});

describe('ProductOptionsPage (Colors, Stem lengths, Boxes)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** `dialogResult`: what the option form returns when it closes. */
  async function setup(
    kind: OptionKind,
    initial: AnyOption[],
    dialogResult?: AnyOption,
    can: (permission: string) => boolean = () => true,
  ) {
    // MaterialModule brings its own MatDialog and MatSnackBar: we spy on the methods.
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(dialogResult) } as never);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const catalog = (spec: unknown) => ({
      spec,
      list: vi.fn(async () => initial),
      setActive: vi.fn(async (o: AnyOption, isActive: boolean) => ({ ...o, isActive })),
      remove: vi.fn(async (o: AnyOption) => {
        if (o.productCount) throw new DomainError('This option is used by 2 products.', 'HTTP_409');
      }),
    });
    const catalogs = {
      colors: catalog(COLOR_SPEC),
      'stem-lengths': catalog(STEM_LENGTH_SPEC),
      'box-types': catalog(BOX_TYPE_SPEC),
    };
    TestBed.configureTestingModule({
      imports: [ProductOptionsPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ColorsUseCase, useValue: catalogs.colors },
        { provide: StemLengthsUseCase, useValue: catalogs['stem-lengths'] },
        { provide: BoxTypesUseCase, useValue: catalogs['box-types'] },
        { provide: CurrentSession, useValue: { hasPermission: can } },
      ],
    });
    const fixture = TestBed.createComponent(ProductOptionsPage);
    fixture.componentRef.setInput('kind', kind);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const titles = () => [...el.querySelectorAll('.option-title')].map((s) => s.textContent!.trim());
    return { el, settle, titles, open, snack, catalog: catalogs[kind] };
  }

  it('colors: shows the swatch, the name, the hex and how many products use it', async () => {
    const { el } = await setup('colors', [color('red', 'Rojo', '#C8102E', 2), color('white', 'Blanco', '#FFFFFF')]);
    expect(el.querySelector('h1')!.textContent).toContain('Colors');
    const row = el.querySelector<HTMLElement>('#option-red')!;
    expect(row.querySelector<HTMLElement>('.option-swatch')!.style.backgroundColor).toBe('rgb(200, 16, 46)');
    expect(row.querySelector('.option-secondary')!.textContent).toContain('#C8102E');
    expect(row.textContent).toContain('2 products');
    expect(el.querySelector('#option-white')!.textContent).toContain('No products');
    expect(el.querySelector('#options-summary')!.textContent).toContain('2 colors · 2 active · 1 in use');
  });

  it('stem lengths: "New stem length" opens the form and adds the created one in natural order', async () => {
    const created = stem('s4', '40 CM', '16 inches');
    const { el, settle, titles, open, snack } = await setup('stem-lengths', [stem('s5', '50 CM'), stem('s10', '100 CM')], created);
    expect(el.querySelector('thead')!.textContent).toContain('Detail');
    el.querySelector<HTMLButtonElement>('#new-option')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { kind: 'stem-lengths' } }));
    expect(titles()).toEqual(['40 CM', '50 CM', '100 CM']);
    expect(snack).toHaveBeenCalledWith('"40 CM" created', 'OK', expect.anything());
  });

  it('boxes: edit opens the form with the box and replaces the row', async () => {
    const eb = box('eb', 'EB 90CM', 'Eight box');
    const { el, settle, titles, open } = await setup('box-types', [eb], { ...eb, name: 'EB 100CM' });
    expect(el.querySelector('#option-eb')!.textContent).toContain('Eight box');
    el.querySelector<HTMLButtonElement>('button[aria-label="Edit EB 90CM"]')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { kind: 'box-types', option: eb } }));
    expect(titles()).toEqual(['EB 100CM']);
  });

  it('deleting an option in use shows the reason (409) and keeps it', async () => {
    const { el, settle } = await setup('box-types', [box('eb', 'EB 90CM', null, 2)]);
    el.querySelector<HTMLButtonElement>('button[aria-label="Delete EB 90CM"]')!.click();
    await settle();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('This option is used by 2 products.');
    expect(el.querySelector('#option-eb')).not.toBeNull();
  });

  it('deleting an unused one asks for confirmation and removes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { el, settle, titles, catalog } = await setup('colors', [color('red', 'Rojo', '#C8102E')]);
    el.querySelector<HTMLButtonElement>('button[aria-label="Delete Rojo"]')!.click();
    await settle();
    expect(catalog.remove).toHaveBeenCalled();
    expect(titles()).toEqual([]);
    expect(el.textContent).toContain('No colors yet.');
  });

  it('the switch deactivates the option', async () => {
    const qb = box('qb', 'QB');
    const { el, settle, catalog, snack } = await setup('box-types', [qb]);
    el.querySelector<HTMLButtonElement>('#option-qb .option-active button[role="switch"]')!.click();
    await settle();
    expect(catalog.setActive).toHaveBeenCalledWith(qb, false);
    expect(snack).toHaveBeenCalledWith('"QB" deactivated', 'OK', expect.anything());
    expect(el.querySelector('#option-qb')!.textContent).toContain('Inactive');
  });

  it('shows only the actions the kind allows: box-types.read alone is read-only', async () => {
    const { el } = await setup('box-types', [box('qb', 'QB')], undefined, (p) => p === 'box-types.read');
    expect(el.querySelector('#new-option')).toBeNull();
    expect(el.querySelector('#option-qb [aria-label="Edit QB"]')).toBeNull();
    expect(el.querySelector('#option-qb [aria-label="Delete QB"]')).toBeNull();
    expect(el.querySelector<HTMLButtonElement>('#option-qb .option-active button[role="switch"]')!.disabled).toBe(true);
  });

  it('permissions of another kind do not count', async () => {
    const { el } = await setup('colors', [color('red', 'Rojo', '#C8102E')], undefined, (p) => p.startsWith('box-types.'));
    expect(el.querySelector('#new-option')).toBeNull();
  });
});

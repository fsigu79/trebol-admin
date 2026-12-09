import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { of } from 'rxjs';
import { TABLER_ICONS } from '@core/config/tabler-icons';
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

describe('ProductOptionsPage (Colores, Longitudes, Cajas)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** `dialogResult`: lo que devuelve el formulario de la opción al cerrarse. */
  async function setup(kind: OptionKind, initial: AnyOption[], dialogResult?: AnyOption) {
    // MaterialModule trae sus propios MatDialog y MatSnackBar: se espían los métodos.
    const open = vi.spyOn(MatDialog.prototype, 'open').mockReturnValue({ afterClosed: () => of(dialogResult) } as never);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const catalog = (spec: unknown) => ({
      spec,
      list: vi.fn(async () => initial),
      setActive: vi.fn(async (o: AnyOption, isActive: boolean) => ({ ...o, isActive })),
      remove: vi.fn(async (o: AnyOption) => {
        if (o.productCount) throw new DomainError('Esta opción la usan 2 productos.', 'HTTP_409');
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

  it('colores: muestra la muestra, el nombre, el hex y cuántos productos lo usan', async () => {
    const { el } = await setup('colors', [color('red', 'Rojo', '#C8102E', 2), color('white', 'Blanco', '#FFFFFF')]);
    expect(el.querySelector('h1')!.textContent).toContain('Colores');
    const row = el.querySelector<HTMLElement>('#option-red')!;
    expect(row.querySelector<HTMLElement>('.option-swatch')!.style.backgroundColor).toBe('rgb(200, 16, 46)');
    expect(row.querySelector('.option-secondary')!.textContent).toContain('#C8102E');
    expect(row.textContent).toContain('2 productos');
    expect(el.querySelector('#option-white')!.textContent).toContain('Sin productos');
    expect(el.querySelector('#options-summary')!.textContent).toContain('2 colores · 2 activos · 1 en uso');
  });

  it('longitudes: "Nueva longitud" abre el formulario y agrega la creada en orden natural', async () => {
    const created = stem('s4', '40 CM', '16 inches');
    const { el, settle, titles, open, snack } = await setup('stem-lengths', [stem('s5', '50 CM'), stem('s10', '100 CM')], created);
    expect(el.querySelector('thead')!.textContent).toContain('Detalle');
    el.querySelector<HTMLButtonElement>('#new-option')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { kind: 'stem-lengths' } }));
    expect(titles()).toEqual(['40 CM', '50 CM', '100 CM']);
    expect(snack).toHaveBeenCalledWith('"40 CM" creada', 'OK', expect.anything());
  });

  it('cajas: editar abre el formulario con la caja y reemplaza la fila', async () => {
    const eb = box('eb', 'EB 90CM', 'Eight box');
    const { el, settle, titles, open } = await setup('box-types', [eb], { ...eb, name: 'EB 100CM' });
    expect(el.querySelector('#option-eb')!.textContent).toContain('Eight box');
    el.querySelector<HTMLButtonElement>('button[aria-label="Editar EB 90CM"]')!.click();
    await settle();
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ data: { kind: 'box-types', option: eb } }));
    expect(titles()).toEqual(['EB 100CM']);
  });

  it('borrar una opción en uso muestra el motivo (409) y la conserva', async () => {
    const { el, settle } = await setup('box-types', [box('eb', 'EB 90CM', null, 2)]);
    el.querySelector<HTMLButtonElement>('button[aria-label="Borrar EB 90CM"]')!.click();
    await settle();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Esta opción la usan 2 productos.');
    expect(el.querySelector('#option-eb')).not.toBeNull();
  });

  it('borrar una sin uso pide confirmación y la quita', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { el, settle, titles, catalog } = await setup('colors', [color('red', 'Rojo', '#C8102E')]);
    el.querySelector<HTMLButtonElement>('button[aria-label="Borrar Rojo"]')!.click();
    await settle();
    expect(catalog.remove).toHaveBeenCalled();
    expect(titles()).toEqual([]);
    expect(el.textContent).toContain('Aún no hay colores.');
  });

  it('el switch desactiva la opción', async () => {
    const qb = box('qb', 'QB');
    const { el, settle, catalog, snack } = await setup('box-types', [qb]);
    el.querySelector<HTMLButtonElement>('#option-qb .option-active button[role="switch"]')!.click();
    await settle();
    expect(catalog.setActive).toHaveBeenCalledWith(qb, false);
    expect(snack).toHaveBeenCalledWith('"QB" desactivada', 'OK', expect.anything());
    expect(el.querySelector('#option-qb')!.textContent).toContain('Desactivada');
  });
});

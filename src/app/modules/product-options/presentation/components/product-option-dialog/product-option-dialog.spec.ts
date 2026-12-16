import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DomainError } from '@shared/domain/domain-error';
import {
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from '../../../application/use-cases/option-catalog.use-cases';
import { Color, StemLength } from '../../../domain/models/product-option';
import { ProductOptionDialog, ProductOptionDialogData } from './product-option-dialog';

const base = { isActive: true, productCount: 0, updatedAt: new Date() };

describe('ProductOptionDialog (color, stem length or box form)', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(data: ProductOptionDialogData, fail?: string) {
    const close = vi.fn();
    const saved = (input: object) => {
      if (fail) throw new DomainError(fail, 'HTTP_409');
      return { id: 'x', ...base, ...input };
    };
    const catalog = () => ({
      create: vi.fn(async (input: object) => saved(input)),
      update: vi.fn(async (o: object, input: object) => saved({ ...o, ...input })),
    });
    const catalogs = { colors: catalog(), 'stem-lengths': catalog(), 'box-types': catalog() };
    TestBed.configureTestingModule({
      imports: [ProductOptionDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
        { provide: ColorsUseCase, useValue: catalogs.colors },
        { provide: StemLengthsUseCase, useValue: catalogs['stem-lengths'] },
        { provide: BoxTypesUseCase, useValue: catalogs['box-types'] },
      ],
    });
    const fixture = TestBed.createComponent(ProductOptionDialog);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string, event = 'input') => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event(event));
      fixture.detectChanges();
    };
    const submit = async () => {
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, type, submit, close, catalog: catalogs[data.kind] };
  }

  it('color: the picker and the hex text stay in sync; creates with name and hex', async () => {
    const { el, type, submit, close, catalog } = await setup({ kind: 'colors' });
    expect(el.textContent).toContain('New color');
    type('#option-main', 'Rosado');
    type('#option-hex-picker', '#f4a6c0');
    expect(el.querySelector<HTMLInputElement>('#option-hex')!.value).toBe('#F4A6C0');
    type('#option-hex', '#00ff00');
    expect(el.querySelector<HTMLInputElement>('#option-hex-picker')!.value).toBe('#00ff00');
    await submit();
    expect(catalog.create).toHaveBeenCalledWith({ name: 'Rosado', hex: '#00ff00' });
    expect(close).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rosado' }));
  });

  it('color: an invalid hex flags the field and does not submit', async () => {
    const { el, type, submit, catalog } = await setup({ kind: 'colors' });
    type('#option-main', 'Rojo');
    type('#option-hex', '#12');
    await submit();
    expect(catalog.create).not.toHaveBeenCalled();
    expect(el.querySelector('#option-hex')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('Use the #RRGGBB format');
  });

  it('without a name, does not submit and says so', async () => {
    const { el, type, submit, catalog } = await setup({ kind: 'box-types' });
    type('#option-main', '   ');
    await submit();
    expect(catalog.create).not.toHaveBeenCalled();
    expect(el.querySelector('#option-main')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('Enter the box name');
  });

  it('stem length: edits with the saved values prefilled, with the range hint', async () => {
    const s50: StemLength = { id: 's50', label: '50 CM', detail: null, ...base };
    const { el, type, submit, catalog } = await setup({ kind: 'stem-lengths', option: s50 });
    expect(el.textContent).toContain('Edit stem length');
    expect(el.textContent).toContain('Can be a range, e.g. 50-60 CM');
    expect(el.querySelector<HTMLInputElement>('#option-main')!.value).toBe('50 CM');
    expect(el.querySelector('#option-hex')).toBeNull();
    type('#option-detail', '20 inches');
    await submit();
    expect(catalog.update).toHaveBeenCalledWith(s50, { label: '50 CM', detail: '20 inches' });
  });

  it('editing without changes closes without submitting', async () => {
    const red: Color = { id: 'red', name: 'Rojo', hex: '#C8102E', ...base };
    const { submit, close, catalog } = await setup({ kind: 'colors', option: red });
    await submit();
    expect(catalog.update).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith(red);
  });

  it('a duplicate (409) shows the message and stays open', async () => {
    const { el, type, submit, close } = await setup({ kind: 'box-types' }, 'A box with that name already exists');
    type('#option-main', 'EB 90CM');
    type('#option-detail', 'Eight box');
    await submit();
    expect(el.querySelector('[role=alert]')!.textContent).toContain('A box with that name already exists');
    expect(close).not.toHaveBeenCalled();
  });
});

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TablerIconsModule } from 'angular-tabler-icons';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { BoxTypeOption, ProductColor, ProductStemLength, STEMS_PER_BOX } from '../../../domain/models/product';
import { VariationsForm, boxRowError, createBoxRow } from './variations-form';

/** Qué selector "Agregar…" está abierto. */
type Picker = 'colors' | 'stemLengths';

const CHIP = 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors';
const CHIP_ON = `${CHIP} border-brand bg-brand-soft text-brand`;
const CHIP_OFF = `${CHIP} border-dashed border-line bg-surface text-ink hover:border-brand hover:text-brand`;

/**
 * Tarjeta "Variaciones" del editor de productos: la configuración propia del producto.
 * Se agregan (o quitan) colores y longitudes tomados de los catálogos generales, y cajas con su
 * cantidad de tallos. Juntos forman las opciones que el cliente elige en el detalle del producto.
 * Edita el grupo `variations` del formulario; las opciones las carga el editor.
 */
@Component({
  selector: 'app-product-variations',
  imports: [ReactiveFormsModule, MaterialModule, TablerIconsModule, UiCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-variations.html',
})
export class ProductVariationsCard implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = input.required<VariationsForm>();
  /** Opciones elegibles: las activas y las que el producto ya tiene. */
  readonly colors = input.required<ProductColor[]>();
  readonly stemLengths = input.required<ProductStemLength[]>();
  readonly boxTypes = input.required<BoxTypeOption[]>();
  /** No cargaron los catálogos: se puede editar igual con lo que ya tiene. */
  readonly loadError = input<string | null>(null);
  readonly retry = output<void>();

  protected readonly stems = STEMS_PER_BOX;
  protected readonly chipOn = CHIP_ON;
  protected readonly chipOff = CHIP_OFF;

  /** Cambia con cada evento del grupo: los computed de abajo leen el formulario de nuevo. */
  private readonly version = signal(0);
  private readonly value = computed(() => (this.version(), this.form().getRawValue()));

  protected readonly picker = signal<Picker | null>(null);

  /** Los colores del producto, en el orden en que se agregaron. */
  protected readonly addedColors = computed(() => pick(this.colors(), this.value().colorIds));
  /** Los del catálogo general que se pueden agregar: activos y que aún no tiene. */
  protected readonly availableColors = computed(() => {
    const added = new Set(this.value().colorIds);
    return this.colors().filter((c) => c.isActive && !added.has(c.id));
  });
  /** Las longitudes del producto, en el orden del catálogo. */
  protected readonly addedStemLengths = computed(() => {
    const added = new Set(this.value().stemLengthIds);
    return this.stemLengths().filter((s) => added.has(s.id));
  });
  protected readonly availableStemLengths = computed(() => {
    const added = new Set(this.value().stemLengthIds);
    return this.stemLengths().filter((s) => s.isActive && !added.has(s.id));
  });

  /** Lo que verá el cliente en el detalle: cuántas opciones de cada una y cuántas combinaciones dan. */
  protected readonly summary = computed(() => {
    const { colorIds, stemLengthIds } = this.value();
    const boxes = this.boxRows().filter((row) => row.controls.boxTypeId.value).length;
    const parts = [
      count(colorIds.length, 'color', 'colores'),
      count(stemLengthIds.length, 'longitud', 'longitudes'),
      count(boxes, 'caja', 'cajas'),
    ];
    const used = [colorIds.length, stemLengthIds.length, boxes].filter((n) => n > 0);
    return { parts, combinations: used.length ? used.reduce((a, b) => a * b, 1) : 0 };
  });
  protected readonly boxRows = computed(() => (this.version(), this.form().controls.boxes.controls));
  protected readonly boxErrors = computed(() => {
    this.version();
    const boxes = this.form().controls.boxes;
    return boxes.controls.map((_, i) => boxRowError(boxes, i));
  });

  ngOnInit(): void {
    this.form()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.version.update((n) => n + 1));
  }

  protected togglePicker(which: Picker): void {
    this.picker.update((open) => (open === which ? null : which));
  }

  protected addColor(id: string): void {
    const control = this.form().controls.colorIds;
    if (control.value.includes(id)) return;
    control.setValue([...control.value, id]);
    control.markAsDirty();
    if (!this.availableColors().length) this.picker.set(null);
  }

  protected removeColor(id: string): void {
    const control = this.form().controls.colorIds;
    control.setValue(control.value.filter((c) => c !== id));
    control.markAsDirty();
  }

  protected addStemLength(id: string): void {
    this.setStemLengths([...this.form().controls.stemLengthIds.value, id]);
    if (!this.availableStemLengths().length) this.picker.set(null);
  }

  protected removeStemLength(id: string): void {
    this.setStemLengths(this.form().controls.stemLengthIds.value.filter((s) => s !== id));
  }

  /** Siempre en el orden del catálogo. */
  private setStemLengths(ids: string[]): void {
    const control = this.form().controls.stemLengthIds;
    const order = this.stemLengths().map((s) => s.id);
    const rank = (x: string) => (order.includes(x) ? order.indexOf(x) : order.length);
    control.setValue([...new Set(ids)].sort((a, b) => rank(a) - rank(b)));
    control.markAsDirty();
  }

  protected addBox(): void {
    const boxes = this.form().controls.boxes;
    boxes.push(createBoxRow(this.fb));
    boxes.markAsDirty();
  }

  protected removeBox(index: number): void {
    const boxes = this.form().controls.boxes;
    boxes.removeAt(index);
    boxes.markAsDirty();
  }
}

/** Las opciones con esos ids, en ese orden (las que no están en el catálogo se omiten). */
function pick<T extends { id: string }>(options: T[], ids: string[]): T[] {
  const byId = new Map(options.map((o) => [o.id, o]));
  return ids.map((id) => byId.get(id)).filter((o): o is T => !!o);
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

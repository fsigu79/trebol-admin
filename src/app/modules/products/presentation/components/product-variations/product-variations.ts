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
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { BoxTypeOption, ProductColor, ProductStemLength, STEMS_PER_BOX } from '../../../domain/models/product';
import { VariationsForm, boxRowError, createBoxRow } from './variations-form';

/** Enlaces a las páginas de cada catálogo (null: sin permiso para verlas). */
export interface VariationLinks {
  colors: string;
  stemLengths: string;
  boxTypes: string;
}

const CHIP = 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors';
const CHIP_ON = `${CHIP} border-brand bg-brand-soft text-brand`;
const CHIP_OFF = `${CHIP} border-line bg-surface text-ink hover:bg-surface-muted`;

/**
 * Tarjeta "Variaciones" del editor de productos: colores (en el orden en que se eligen), longitudes
 * (en el orden del catálogo) y cajas con su cantidad de tallos. Edita el grupo `variations` del
 * formulario del producto; las opciones las carga el editor.
 */
@Component({
  selector: 'app-product-variations',
  imports: [ReactiveFormsModule, MaterialModule, RouterLink, TablerIconsModule, UiCardComponent],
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
  readonly links = input<VariationLinks | null>(null);
  readonly retry = output<void>();

  protected readonly stems = STEMS_PER_BOX;
  protected readonly chipOn = CHIP_ON;
  protected readonly chipOff = CHIP_OFF;

  /** Cambia con cada evento del grupo: los computed de abajo leen el formulario de nuevo. */
  private readonly version = signal(0);
  private readonly value = computed(() => (this.version(), this.form().getRawValue()));

  /** Posición (1, 2…) de cada color elegido. */
  protected readonly colorPositions = computed(() => new Map(this.value().colorIds.map((id, i) => [id, i + 1])));
  protected readonly selectedStemLengths = computed(() => new Set(this.value().stemLengthIds));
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

  protected toggleColor(id: string): void {
    const control = this.form().controls.colorIds;
    const ids = control.value;
    control.setValue(ids.includes(id) ? ids.filter((c) => c !== id) : [...ids, id]);
    control.markAsDirty();
  }

  protected toggleStemLength(id: string): void {
    const control = this.form().controls.stemLengthIds;
    const selected = new Set(control.value);
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    // En el orden del catálogo.
    const order = this.stemLengths().map((s) => s.id);
    const rank = (x: string) => (order.includes(x) ? order.indexOf(x) : order.length);
    control.setValue([...selected].sort((a, b) => rank(a) - rank(b)));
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

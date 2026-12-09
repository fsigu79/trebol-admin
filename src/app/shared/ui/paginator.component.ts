import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { TablerIconsModule } from 'angular-tabler-icons';

let nextId = 0;

/** Páginas a mostrar como botones: una ventana de `max` alrededor de la actual (índices desde 0). */
export function pageWindow(current: number, pageCount: number, max = 5): number[] {
  const size = Math.min(max, pageCount);
  const start = Math.min(Math.max(0, current - Math.floor(size / 2)), pageCount - size);
  return Array.from({ length: size }, (_, i) => start + i);
}

/** Cuántas páginas hay (al menos una, aunque no haya elementos). */
export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Paginación de tablas: filas por página, "1–10 de 24" y botones de página.
 * `pageIndex` y `pageSize` son enlazables: [(pageIndex)]="page" [(pageSize)]="size".
 */
@Component({
  selector: 'ui-paginator',
  imports: [TablerIconsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <nav class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-muted" [attr.aria-label]="label()">
      <div class="flex items-center gap-2">
        <label [for]="sizeId">Filas por página</label>
        <select [id]="sizeId" class="h-8 cursor-pointer rounded-md border border-line bg-surface px-2 text-xs text-ink"
          [value]="pageSize()" (change)="setSize($any($event.target).value)">
          @for (size of pageSizes(); track size) {
            <option [value]="size" [selected]="size === pageSize()">{{ size }}</option>
          }
        </select>
      </div>

      <span class="font-mono" aria-live="polite">
        @if (total()) { {{ from() }}–{{ to() }} de {{ total() }} } @else { 0 de 0 }
      </span>

      <div class="flex items-center gap-1">
        <button type="button" class="ui-icon-btn size-8" [disabled]="current() === 0" (click)="go(current() - 1)"
          aria-label="Página anterior">
          <i-tabler name="chevron-left" class="icon-16"></i-tabler>
        </button>
        @for (page of pages(); track page) {
          <button type="button" class="h-8 min-w-8 cursor-pointer rounded-md px-2 font-mono text-xs font-semibold transition-colors"
            [class]="page === current() ? 'bg-brand text-white' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'"
            [attr.aria-current]="page === current() ? 'page' : null" [attr.aria-label]="'Página ' + (page + 1)"
            (click)="go(page)">
            {{ page + 1 }}
          </button>
        }
        <button type="button" class="ui-icon-btn size-8" [disabled]="current() >= pageCount() - 1"
          (click)="go(current() + 1)" aria-label="Página siguiente">
          <i-tabler name="chevron-right" class="icon-16"></i-tabler>
        </button>
      </div>
    </nav>
  `,
})
export class UiPaginatorComponent {
  readonly total = input.required<number>();
  readonly pageIndex = model(0);
  readonly pageSize = model(10);
  readonly pageSizes = input<readonly number[]>([10, 25, 50]);
  readonly label = input('Paginación');

  protected readonly sizeId = `ui-paginator-size-${++nextId}`;
  protected readonly pageCount = computed(() => pageCountOf(this.total(), this.pageSize()));
  /** La página pedida, dentro del rango (p. ej. si un filtro dejó menos elementos). */
  protected readonly current = computed(() => Math.min(this.pageIndex(), this.pageCount() - 1));
  protected readonly from = computed(() => this.current() * this.pageSize() + 1);
  protected readonly to = computed(() => Math.min(this.total(), (this.current() + 1) * this.pageSize()));
  protected readonly pages = computed(() => pageWindow(this.current(), this.pageCount()));

  protected go(page: number): void {
    this.pageIndex.set(Math.max(0, Math.min(page, this.pageCount() - 1)));
  }

  protected setSize(value: string): void {
    const size = Number(value);
    // Mantiene a la vista el primer elemento que se estaba viendo.
    const firstShown = this.current() * this.pageSize();
    this.pageSize.set(size);
    this.pageIndex.set(Math.floor(firstShown / size));
  }
}

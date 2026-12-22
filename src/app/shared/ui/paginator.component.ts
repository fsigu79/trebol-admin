import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { TablerIconsModule } from 'angular-tabler-icons';

let nextId = 0;

/** A page button (0-based index) or a gap ("…") between non-consecutive pages. */
export type PageItem = number | 'gap';

/**
 * Pages to show as buttons, always with the first and the last: "1 2 3 4 5 … 9", "1 … 4 5 6 … 9",
 * "1 … 5 6 7 8 9". At most 7 items, so the bar keeps the same width while paging.
 */
export function pageItems(current: number, pageCount: number): PageItem[] {
  const all = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const last = pageCount - 1;
  if (pageCount <= 7) return all(0, last);
  if (current <= 3) return [...all(0, 4), 'gap', last];
  if (current >= last - 3) return [0, 'gap', ...all(last - 4, last)];
  return [0, 'gap', current - 1, current, current + 1, 'gap', last];
}

/** How many pages there are (at least one, even with no items). */
export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Table pagination: rows per page, "1–10 of 24" and page buttons.
 * `pageIndex` and `pageSize` are bindable: [(pageIndex)]="page" [(pageSize)]="size".
 */
@Component({
  selector: 'ui-paginator',
  imports: [TablerIconsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <nav class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-muted" [attr.aria-label]="label()">
      <div class="flex items-center gap-2">
        <label [for]="sizeId">Rows per page</label>
        <select [id]="sizeId" class="h-8 cursor-pointer rounded-md border border-line bg-surface px-2 text-xs text-ink"
          [value]="pageSize()" (change)="setSize($any($event.target).value)">
          @for (size of pageSizes(); track size) {
            <option [value]="size" [selected]="size === pageSize()">{{ size }}</option>
          }
        </select>
      </div>

      <span class="font-mono" aria-live="polite">
        @if (total()) { {{ from() }}–{{ to() }} of {{ total() }} } @else { 0 of 0 }
      </span>

      <div class="flex items-center gap-1">
        <button type="button" class="ui-icon-btn size-8" [disabled]="current() === 0" (click)="go(current() - 1)"
          aria-label="Previous page">
          <i-tabler name="chevron-left" class="icon-16"></i-tabler>
        </button>
        @for (page of pages(); track $index) {
          @if (page === 'gap') {
            <span class="min-w-6 text-center font-mono" aria-hidden="true">…</span>
          } @else {
            <button type="button" class="h-8 min-w-8 cursor-pointer rounded-md px-2 font-mono text-xs font-semibold transition-colors"
              [class]="page === current() ? 'bg-brand text-white' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'"
              [attr.aria-current]="page === current() ? 'page' : null" [attr.aria-label]="'Page ' + (page + 1)"
              (click)="go(page)">
              {{ page + 1 }}
            </button>
          }
        }
        <button type="button" class="ui-icon-btn size-8" [disabled]="current() >= pageCount() - 1"
          (click)="go(current() + 1)" aria-label="Next page">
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
  readonly label = input('Pagination');

  protected readonly sizeId = `ui-paginator-size-${++nextId}`;
  protected readonly pageCount = computed(() => pageCountOf(this.total(), this.pageSize()));
  /** The requested page, clamped to range (e.g. if a filter left fewer items). */
  protected readonly current = computed(() => Math.min(this.pageIndex(), this.pageCount() - 1));
  protected readonly from = computed(() => this.current() * this.pageSize() + 1);
  protected readonly to = computed(() => Math.min(this.total(), (this.current() + 1) * this.pageSize()));
  protected readonly pages = computed(() => pageItems(this.current(), this.pageCount()));

  protected go(page: number): void {
    this.pageIndex.set(Math.max(0, Math.min(page, this.pageCount() - 1)));
  }

  protected setSize(value: string): void {
    const size = Number(value);
    // Keeps the first item that was being viewed in view.
    const firstShown = this.current() * this.pageSize();
    this.pageSize.set(size);
    this.pageIndex.set(Math.floor(firstShown / size));
  }
}

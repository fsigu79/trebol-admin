import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDragPreview, CdkDropList } from '@angular/cdk/drag-drop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { map } from 'rxjs';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPaginatorComponent, pageCountOf } from '@shared/ui/paginator.component';
import { UiPillComponent } from '@shared/ui/pill.component';
import {
  DeleteProductUseCase,
  ListProductsUseCase,
  MoveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
  SetProductsActiveUseCase,
} from '../../../application/use-cases/products.use-cases';
import { MAX_PRODUCT_IMAGES, MIN_RECOMMENDED_PHOTOS, Product, showsInBestSellers } from '../../../domain/models/product';
import { confirmDeleteProduct } from '../../components/delete-product-dialog/delete-product-dialog';
import {
  CategoryFilter,
  PRODUCT_PAGE_SIZES,
  ProductListState,
  ProductSort,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  StatusFilter,
  categoryOptions,
  parseProductListState,
  productListQueryParams,
  visibleProducts,
} from './product-list';

export type { StatusFilter } from './product-list';

/** Below 768 px the list is cards instead of a table. */
const PHONE = '(max-width: 767.98px)';

/** What a bulk action left to report: the products it couldn't change, and why. */
interface BulkReport {
  summary: string;
  failed: { name: string; message: string }[];
}

/**
 * Catalog › Products: the general catalog, in site order, with search, status and category filters and sorting
 * (all kept in the URL). The Best seller column picks which ones appear in that home page section (if also active).
 * Activating, marking as best seller, reordering and deleting apply instantly; reordering (drag, position or arrows)
 * is only possible in site order without filters, where the rows are the real order.
 * On phones (below 768 px) each product is a card instead of a row: reorder and delete from its "⋯" menu, no bulk actions.
 */
@Component({
  selector: 'app-products-page',
  imports: [
    MaterialModule,
    RouterLink,
    TablerIconsModule,
    DatePipe,
    UiCardComponent,
    UiPillComponent,
    UiPaginatorComponent,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPreview,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './products.page.html',
})
export class ProductsPage implements OnInit {
  private readonly listProducts = inject(ListProductsUseCase);
  private readonly setActive = inject(SetProductActiveUseCase);
  private readonly setManyActive = inject(SetProductsActiveUseCase);
  private readonly setBestSeller = inject(SetProductBestSellerUseCase);
  private readonly moveProduct = inject(MoveProductUseCase);
  private readonly deleteProduct = inject(DeleteProductUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly session = inject(CurrentSession);

  protected readonly canCreate = this.session.hasPermission('products.create');
  /** Edit covers the switches, the bulk actions and the site order. */
  protected readonly canUpdate = this.session.hasPermission('products.update');
  protected readonly canDelete = this.session.hasPermission('products.delete');

  /** Only one of the two layouts is rendered (no hidden duplicate controls). */
  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((state) => state.matches)), {
    initialValue: this.breakpoints.isMatched(PHONE),
  });

  protected readonly products = signal<Product[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** What is being saved: a product id, 'order' or 'bulk'. */
  protected readonly busy = signal<string | null>(null);

  protected readonly maxImages = MAX_PRODUCT_IMAGES;
  protected readonly minPhotos = MIN_RECOMMENDED_PHOTOS;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly pageSizes = PRODUCT_PAGE_SIZES;
  protected readonly activeCount = computed(() => this.products()?.filter((p) => p.isActive).length ?? 0);
  /** The ones currently in Best Sellers (active and marked). */
  protected readonly bestSellerCount = computed(() => this.products()?.filter(showsInBestSellers).length ?? 0);
  protected readonly categories = computed(() => categoryOptions(this.products() ?? []));

  // The list state starts from the URL and is written back to it (replacing the entry, so typing doesn't fill the history).
  private readonly initial = parseProductListState(this.route.snapshot.queryParamMap);
  protected readonly query = signal(this.initial.query);
  protected readonly status = signal<StatusFilter>(this.initial.status);
  protected readonly category = signal<CategoryFilter>(this.initial.category);
  protected readonly sort = signal<ProductSort>(this.initial.sort);
  /** Counted from 0, as the paginator does (the URL counts from 1). */
  protected readonly page = signal(this.initial.page - 1);
  protected readonly pageSize = signal(this.initial.pageSize);

  protected readonly filtering = computed(
    () => !!this.query().trim() || this.status() !== 'all' || this.category() !== 'all',
  );
  /** Reordering needs the real order on screen: no filter and the site order. */
  protected readonly reorderLocked = computed(() => this.filtering() || this.sort() !== 'order');
  protected readonly canReorder = computed(() => this.canUpdate && !this.reorderLocked());
  protected readonly visible = computed(() =>
    visibleProducts(this.products() ?? [], {
      query: this.query(),
      status: this.status(),
      category: this.category(),
      sort: this.sort(),
    }),
  );
  /** The page shown, kept within range when the list shrinks. */
  protected readonly currentPage = computed(() =>
    Math.min(this.page(), pageCountOf(this.visible().length, this.pageSize()) - 1),
  );
  /** The ones on the current page (of those that pass the filter). */
  protected readonly paged = computed(() => {
    const start = this.currentPage() * this.pageSize();
    return this.visible().slice(start, start + this.pageSize());
  });
  /** Site position (from 0) of each product. */
  protected readonly positions = computed(() => new Map((this.products() ?? []).map((p, i) => [p.id, i])));

  // Selection (for bulk actions): only products on the current page; changing page, filter or sort clears it.
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedProducts = computed(() => this.paged().filter((p) => this.selected().has(p.id)));
  protected readonly allOnPageSelected = computed(
    () => this.paged().length > 0 && this.selectedProducts().length === this.paged().length,
  );
  protected readonly someOnPageSelected = computed(() => this.selectedProducts().length > 0 && !this.allOnPageSelected());
  protected readonly bulkReport = signal<BulkReport | null>(null);

  constructor() {
    // Cards have no checkboxes: a selection made on a wider screen isn't kept out of sight.
    effect(() => {
      if (this.isPhone()) untracked(() => this.clearSelection());
    });
    effect(() => {
      // Until the list loads the page can't be checked against the total: the URL stays as it came.
      if (this.products() === null) return;
      const state: ProductListState = {
        query: this.query(),
        status: this.status(),
        category: this.category(),
        sort: this.sort(),
        page: this.currentPage() + 1,
        pageSize: this.pageSize(),
      };
      untracked(() => this.writeUrl(state));
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.products.set(await this.listProducts.execute());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  // Changing what's shown goes back to the first page and clears the selection.
  protected setQuery(value: string): void {
    this.query.set(value);
    this.resetView();
  }

  protected setStatus(value: StatusFilter): void {
    this.status.set(value);
    this.resetView();
  }

  protected setCategory(value: CategoryFilter): void {
    this.category.set(value);
    this.resetView();
  }

  protected setSort(value: ProductSort): void {
    this.sort.set(value);
    this.resetView();
  }

  protected setPage(page: number): void {
    this.page.set(page);
    this.clearSelection();
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(size);
    this.clearSelection();
  }

  /** Back to the full list in site order (to be able to reorder). */
  protected showSiteOrder(): void {
    this.query.set('');
    this.status.set('all');
    this.category.set('all');
    this.sort.set('order');
    this.resetView();
  }

  protected toggleActive(product: Product, isActive: boolean): Promise<void> {
    return this.run(product.id, async () => {
      const updated = await this.setActive.execute(product, isActive);
      this.replace([updated]);
      this.notify(isActive ? 'Product activated' : 'Product deactivated: no longer shown on the site');
    });
  }

  protected toggleBestSeller(product: Product, isBestSeller: boolean): Promise<void> {
    return this.run(product.id, async () => {
      const updated = await this.setBestSeller.execute(product, isBestSeller);
      this.replace([updated]);
      this.notify(
        !isBestSeller
          ? 'Removed from Best Sellers'
          : updated.isActive
            ? 'Added to Best Sellers'
            : 'Marked as best seller: it will appear once you activate it',
      );
    });
  }

  // ── Order ────────────────────────────────────────────────────────────────────

  protected dropped(event: CdkDragDrop<Product[]>): Promise<void> {
    const page = event.container.data;
    const target = page[event.currentIndex];
    if (event.previousIndex === event.currentIndex || !target) return Promise.resolve();
    return this.moveTo(event.item.data as Product, this.positions().get(target.id)!);
  }

  /** From the position field: a number from 1 to the total. Anything else puts the current one back. */
  protected moveToPosition(product: Product, input: HTMLInputElement): Promise<void> {
    const total = this.products()?.length ?? 0;
    const position = Number(input.value);
    const current = this.positions().get(product.id)!;
    if (!Number.isInteger(position) || position < 1 || position > total) {
      input.value = String(current + 1);
      return Promise.resolve();
    }
    return this.moveTo(product, position - 1);
  }

  protected moveBy(product: Product, delta: number): Promise<void> {
    return this.moveTo(product, this.positions().get(product.id)! + delta);
  }

  /**
   * Moves at once on screen and saves the whole order. If saving fails, the previous order comes back.
   * `to` is the site position (from 0).
   */
  protected async moveTo(product: Product, to: number): Promise<void> {
    const before = this.products();
    const from = this.positions().get(product.id);
    if (!before || from === undefined || from === to || to < 0 || to >= before.length || !this.canReorder()) return;
    const moved = [...before];
    moved.splice(to, 0, ...moved.splice(from, 1));
    this.products.set(moved);
    this.busy.set('order');
    this.errorMessage.set(null);
    try {
      this.products.set(await this.moveProduct.execute(before, from, to));
      this.notify(`“${product.name}” moved to position ${to + 1}`);
    } catch (error) {
      this.products.set(before);
      this.errorMessage.set(`${this.messageOf(error)} The order wasn't saved; the previous order is back.`);
    } finally {
      this.busy.set(null);
    }
  }

  // ── Delete ───────────────────────────────────────────────────────────────────

  protected async remove(product: Product): Promise<void> {
    if (!(await confirmDeleteProduct(this.dialog, product))) return;
    await this.run(product.id, async () => {
      await this.deleteProduct.execute(product.id);
      this.products.update((list) => list?.filter((p) => p.id !== product.id) ?? null);
      this.selected.update((set) => without(set, [product.id]));
      this.notify(`“${product.name}” deleted`);
    });
  }

  // ── Selection and bulk actions ───────────────────────────────────────────────

  protected toggleSelected(product: Product, checked: boolean): void {
    this.selected.update((set) => (checked ? new Set([...set, product.id]) : without(set, [product.id])));
  }

  protected toggleAllOnPage(checked: boolean): void {
    this.selected.set(checked ? new Set(this.paged().map((p) => p.id)) : new Set());
  }

  protected clearSelection(): void {
    if (this.selected().size) this.selected.set(new Set());
  }

  protected async setSelectedActive(isActive: boolean): Promise<void> {
    const targets = this.selectedProducts();
    if (!targets.length || this.busy()) return;
    this.busy.set('bulk');
    this.errorMessage.set(null);
    this.bulkReport.set(null);
    try {
      const { updated, unchanged, failed } = await this.setManyActive.execute(targets, isActive);
      this.replace(updated);
      // The ones that failed stay selected, to retry after fixing them.
      this.selected.set(new Set(failed.map((f) => f.product.id)));
      const verb = isActive ? 'activated' : 'deactivated';
      const parts = [`${updated.length} of ${targets.length} ${verb}`];
      if (unchanged.length) parts.push(`${unchanged.length} already ${isActive ? 'active' : 'inactive'}`);
      if (failed.length) {
        parts.push(`${failed.length} failed`);
        this.bulkReport.set({
          summary: `${parts.join(' · ')}.`,
          failed: failed.map((f) => ({ name: f.product.name, message: f.message })),
        });
      } else {
        this.notify(`${parts.join(' · ')}`);
      }
    } finally {
      this.busy.set(null);
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private resetView(): void {
    this.page.set(0);
    this.clearSelection();
  }

  private replace(updated: readonly Product[]): void {
    if (!updated.length) return;
    const byId = new Map(updated.map((p) => [p.id, p]));
    this.products.update((list) => list?.map((p) => byId.get(p.id) ?? p) ?? null);
  }

  private writeUrl(state: ProductListState): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: productListQueryParams(state),
      replaceUrl: true,
    });
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.errorMessage.set(null);
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      this.products.set(await this.listProducts.execute().catch(() => this.products()));
    } finally {
      this.busy.set(null);
    }
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

function without(set: ReadonlySet<string>, ids: readonly string[]): Set<string> {
  const next = new Set(set);
  for (const id of ids) next.delete(id);
  return next;
}

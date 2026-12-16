import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { normalizeText } from '@core/navigation/nav-index';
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
} from '../../../application/use-cases/products.use-cases';
import { MAX_PRODUCT_IMAGES, Product, showsInBestSellers } from '../../../domain/models/product';

export type StatusFilter = 'all' | 'active' | 'inactive' | 'bestSeller';

/**
 * Catalog › Products: the general catalog, in order, with a filter by name or category and by status.
 * The Best seller column picks which ones appear in that home page section (if also active).
 * Activating, marking as best seller, reordering and deleting apply instantly.
 */
@Component({
  selector: 'app-products-page',
  imports: [MaterialModule, RouterLink, TablerIconsModule, DatePipe, UiCardComponent, UiPillComponent, UiPaginatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './products.page.html',
})
export class ProductsPage implements OnInit {
  private readonly listProducts = inject(ListProductsUseCase);
  private readonly setActive = inject(SetProductActiveUseCase);
  private readonly setBestSeller = inject(SetProductBestSellerUseCase);
  private readonly moveProduct = inject(MoveProductUseCase);
  private readonly deleteProduct = inject(DeleteProductUseCase);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly products = signal<Product[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);

  protected readonly maxImages = MAX_PRODUCT_IMAGES;
  protected readonly activeCount = computed(() => this.products()?.filter((p) => p.isActive).length ?? 0);
  /** The ones currently in Best Sellers (active and marked). */
  protected readonly bestSellerCount = computed(() => this.products()?.filter(showsInBestSellers).length ?? 0);

  protected readonly statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'bestSeller', label: 'Best sellers' },
  ];
  protected readonly query = signal('');
  protected readonly status = signal<StatusFilter>('all');
  protected readonly page = signal(0);
  protected readonly pageSize = signal(10);
  /** The ones on the current page (of those that pass the filter). */
  protected readonly paged = computed(() => {
    const list = this.visible();
    const page = Math.min(this.page(), pageCountOf(list.length, this.pageSize()) - 1);
    return list.slice(page * this.pageSize(), (page + 1) * this.pageSize());
  });

  /** No reordering while filtered: the order is the full list's. */
  protected readonly filtering = computed(() => !!this.query().trim() || this.status() !== 'all');
  protected readonly visible = computed(() => {
    const text = normalizeText(this.query());
    const status = this.status();
    return (this.products() ?? []).filter(
      (p) =>
        matchesStatus(p, status) &&
        (!text || normalizeText(`${p.name} ${p.category?.name ?? ''}`).includes(text)),
    );
  });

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

  /** Changing the filter goes back to the first page. */
  protected setQuery(value: string): void {
    this.query.set(value);
    this.page.set(0);
  }

  protected setStatus(value: StatusFilter): void {
    this.status.set(value);
    this.page.set(0);
  }

  protected toggleActive(product: Product, isActive: boolean): Promise<void> {
    return this.run(product.id, async () => {
      const updated = await this.setActive.execute(product, isActive);
      this.products.update((list) => list?.map((p) => (p.id === updated.id ? updated : p)) ?? null);
      this.notify(isActive ? 'Product activated' : 'Product deactivated: no longer shown on the site');
    });
  }

  protected toggleBestSeller(product: Product, isBestSeller: boolean): Promise<void> {
    return this.run(product.id, async () => {
      const updated = await this.setBestSeller.execute(product, isBestSeller);
      this.products.update((list) => list?.map((p) => (p.id === updated.id ? updated : p)) ?? null);
      this.notify(
        !isBestSeller
          ? 'Removed from Best Sellers'
          : updated.isActive
            ? 'Added to Best Sellers'
            : 'Marked as best seller: it will appear once you activate it',
      );
    });
  }

  protected move(from: number, to: number): Promise<void> {
    const list = this.products();
    if (!list) return Promise.resolve();
    return this.run('order', async () => {
      this.products.set(await this.moveProduct.execute(list, from, to));
    });
  }

  protected remove(product: Product): Promise<void> {
    if (!confirm(`Delete the product "${product.name}"? Its photos are deleted too.`)) return Promise.resolve();
    return this.run(product.id, async () => {
      await this.deleteProduct.execute(product.id);
      this.products.update((list) => list?.filter((p) => p.id !== product.id) ?? null);
      this.notify('Product deleted');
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

function matchesStatus(product: Product, status: StatusFilter): boolean {
  switch (status) {
    case 'all':
      return true;
    case 'active':
      return product.isActive;
    case 'inactive':
      return !product.isActive;
    case 'bestSeller':
      return product.isBestSeller;
  }
}

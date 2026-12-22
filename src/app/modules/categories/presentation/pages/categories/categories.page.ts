import { ChangeDetectionStrategy, Component, Injector, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPillComponent } from '@shared/ui/pill.component';
import {
  DeleteCategoryUseCase,
  ListCategoriesUseCase,
  SetCategoryActiveUseCase,
} from '../../../application/use-cases/categories.use-cases';
import { Category } from '../../../domain/models/category';
import { openCategoryDialog } from '../../components/category-dialog/category-dialog';

/**
 * Catalog › Categories: the list with how many products use each one. Create and rename open the
 * category form (the same one the product editor uses). A category in use can't be deleted,
 * but it can be deactivated: it's no longer offered when assigning and the site hides its name.
 */
@Component({
  selector: 'app-categories-page',
  imports: [MaterialModule, TablerIconsModule, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categories.page.html',
})
export class CategoriesPage implements OnInit {
  private readonly listCategories = inject(ListCategoriesUseCase);
  private readonly deleteCategory = inject(DeleteCategoryUseCase);
  private readonly setCategoryActive = inject(SetCategoryActiveUseCase);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);
  private readonly session = inject(CurrentSession);

  protected readonly canCreate = this.session.hasPermission('categories.create');
  protected readonly canUpdate = this.session.hasPermission('categories.update');
  protected readonly canDelete = this.session.hasPermission('categories.delete');

  protected readonly categories = signal<Category[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id of the category being deleted or toggled. */
  protected readonly busy = signal<string | null>(null);

  protected readonly activeCount = computed(() => this.categories()?.filter((c) => c.isActive).length ?? 0);
  protected readonly usedCount = computed(() => this.categories()?.filter((c) => c.productCount > 0).length ?? 0);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.categories.set(await this.listCategories.execute());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async create(): Promise<void> {
    const created = await openCategoryDialog(this.dialog, this.injector);
    if (!created) return;
    this.categories.update((list) => sortByName([...(list ?? []), created]));
    this.notify(`Category "${created.name}" created`);
  }

  protected async rename(category: Category): Promise<void> {
    const renamed = await openCategoryDialog(this.dialog, this.injector, { category });
    if (!renamed || renamed.name === category.name) return;
    this.categories.update((list) => sortByName((list ?? []).map((c) => (c.id === renamed.id ? renamed : c))));
    this.notify('Category renamed');
  }

  protected async toggleActive(category: Category, isActive: boolean): Promise<void> {
    this.busy.set(category.id);
    this.errorMessage.set(null);
    try {
      const saved = await this.setCategoryActive.execute(category, isActive);
      this.categories.update((list) => list?.map((c) => (c.id === saved.id ? saved : c)) ?? null);
      this.notify(isActive ? `"${saved.name}" activated` : `"${saved.name}" deactivated`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      // The switch already flipped on screen: redraw it with the saved state.
      this.categories.update((list) => (list ? [...list] : list));
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(category: Category): Promise<void> {
    if (category.productCount === 0 && !confirm(`Delete the category "${category.name}"?`)) return;
    this.busy.set(category.id);
    this.errorMessage.set(null);
    try {
      await this.deleteCategory.execute(category);
      this.categories.update((list) => list?.filter((c) => c.id !== category.id) ?? null);
      this.notify('Category deleted');
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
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

function sortByName(list: Category[]): Category[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

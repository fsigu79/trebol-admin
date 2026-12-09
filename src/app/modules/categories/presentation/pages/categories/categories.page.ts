import { ChangeDetectionStrategy, Component, Injector, OnInit, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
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
 * Catálogo › Categorías: la lista con cuántos productos usa cada una. Crear y renombrar abren el
 * formulario de categoría (el mismo que usa el editor de productos). Una categoría en uso no se borra,
 * pero se puede desactivar: deja de ofrecerse al asignar y el sitio no muestra su nombre.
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

  protected readonly categories = signal<Category[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id de la categoría que se está borrando o activando. */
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
    this.notify(`Categoría "${created.name}" creada`);
  }

  protected async rename(category: Category): Promise<void> {
    const renamed = await openCategoryDialog(this.dialog, this.injector, { category });
    if (!renamed || renamed.name === category.name) return;
    this.categories.update((list) => sortByName((list ?? []).map((c) => (c.id === renamed.id ? renamed : c))));
    this.notify('Categoría renombrada');
  }

  protected async toggleActive(category: Category, isActive: boolean): Promise<void> {
    this.busy.set(category.id);
    this.errorMessage.set(null);
    try {
      const saved = await this.setCategoryActive.execute(category, isActive);
      this.categories.update((list) => list?.map((c) => (c.id === saved.id ? saved : c)) ?? null);
      this.notify(isActive ? `"${saved.name}" activada` : `"${saved.name}" desactivada`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      // El switch ya cambió en pantalla: se vuelve a dibujar con el estado guardado.
      this.categories.update((list) => (list ? [...list] : list));
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(category: Category): Promise<void> {
    if (category.productCount === 0 && !confirm(`¿Borrar la categoría "${category.name}"?`)) return;
    this.busy.set(category.id);
    this.errorMessage.set(null);
    try {
      await this.deleteCategory.execute(category);
      this.categories.update((list) => list?.filter((c) => c.id !== category.id) ?? null);
      this.notify('Categoría borrada');
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

function sortByName(list: Category[]): Category[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

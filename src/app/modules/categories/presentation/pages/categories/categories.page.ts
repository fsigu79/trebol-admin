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
  DeleteSectionUseCase,
  ListCategoriesUseCase,
  ListSectionsUseCase,
  ReorderCategoriesUseCase,
  ReorderSectionsUseCase,
  SetCategoryActiveUseCase,
} from '../../../application/use-cases/categories.use-cases';
import { Category, CategoryGroup, CategorySection, groupCategories, moveId } from '../../../domain/models/category';
import { openCategoryDialog } from '../../components/category-dialog/category-dialog';
import { openSectionDialog } from '../../components/section-dialog/section-dialog';

/**
 * Catalog › Categories, grouped like the site's "Products" menu: each menu section (in order) with
 * its categories (in order), then the categories without a section, which aren't in the menu.
 * Sections and categories are created, renamed, moved and reordered here; the category form is
 * the same one the product editor uses. A category in use can't be deleted, but it can be
 * deactivated: it's no longer offered when assigning and the site hides it. Deleting a section
 * keeps its categories, without one.
 */
@Component({
  selector: 'app-categories-page',
  imports: [MaterialModule, TablerIconsModule, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categories.page.html',
})
export class CategoriesPage implements OnInit {
  private readonly listCategories = inject(ListCategoriesUseCase);
  private readonly listSections = inject(ListSectionsUseCase);
  private readonly deleteCategory = inject(DeleteCategoryUseCase);
  private readonly setCategoryActive = inject(SetCategoryActiveUseCase);
  private readonly reorderCategories = inject(ReorderCategoriesUseCase);
  private readonly deleteSection = inject(DeleteSectionUseCase);
  private readonly reorderSections = inject(ReorderSectionsUseCase);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);
  private readonly session = inject(CurrentSession);

  protected readonly canCreate = this.session.hasPermission('categories.create');
  protected readonly canUpdate = this.session.hasPermission('categories.update');
  protected readonly canDelete = this.session.hasPermission('categories.delete');

  protected readonly categories = signal<Category[] | null>(null);
  protected readonly sections = signal<CategorySection[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id of the category or section being changed. */
  protected readonly busy = signal<string | null>(null);

  protected readonly groups = computed<CategoryGroup[]>(() => groupCategories(this.sections(), this.categories() ?? []));
  protected readonly activeCount = computed(() => this.categories()?.filter((c) => c.isActive).length ?? 0);
  protected readonly usedCount = computed(() => this.categories()?.filter((c) => c.productCount > 0).length ?? 0);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const [categories, sections] = await Promise.all([this.listCategories.execute(), this.listSections.execute()]);
      this.sections.set(sections);
      this.categories.set(categories);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  // ---- Categories ----

  protected async create(sectionId: string | null = null): Promise<void> {
    const created = await openCategoryDialog(this.dialog, this.injector, { sectionId });
    if (!created) return;
    this.categories.update((list) => [...(list ?? []), created]);
    this.refreshSectionCounts();
    this.notify(`Category "${created.name}" created`);
  }

  protected async edit(category: Category): Promise<void> {
    const saved = await openCategoryDialog(this.dialog, this.injector, { category });
    if (!saved || saved === category) return;
    this.categories.update((list) => (list ?? []).map((c) => (c.id === saved.id ? saved : c)));
    this.refreshSectionCounts();
    this.notify('Category saved');
  }

  /** Moves a category within its section (or within those without one). */
  protected async moveCategory(group: CategoryGroup, from: number, to: number): Promise<void> {
    const ids = moveId(group.categories.map((c) => c.id), from, to);
    await this.run(group.categories[from].id, async () => {
      this.categories.set(await this.reorderCategories.execute(group.section?.id ?? null, ids));
    });
  }

  protected async toggleActive(category: Category, isActive: boolean): Promise<void> {
    const done = await this.run(category.id, async () => {
      const saved = await this.setCategoryActive.execute(category, isActive);
      this.categories.update((list) => list?.map((c) => (c.id === saved.id ? saved : c)) ?? null);
      this.notify(isActive ? `"${saved.name}" activated` : `"${saved.name}" deactivated`);
    });
    // The switch already flipped on screen: redraw it with the saved state.
    if (!done) this.categories.update((list) => (list ? [...list] : list));
  }

  protected async remove(category: Category): Promise<void> {
    if (category.productCount === 0 && !confirm(`Delete the category "${category.name}"?`)) return;
    await this.run(category.id, async () => {
      await this.deleteCategory.execute(category);
      this.categories.update((list) => list?.filter((c) => c.id !== category.id) ?? null);
      this.refreshSectionCounts();
      this.notify('Category deleted');
    });
  }

  // ---- Menu sections ----

  protected async createSection(): Promise<void> {
    const created = await openSectionDialog(this.dialog, this.injector);
    if (!created) return;
    this.sections.update((list) => [...list, created]);
    this.notify(`Section "${created.name}" created`);
  }

  protected async renameSection(section: CategorySection): Promise<void> {
    const saved = await openSectionDialog(this.dialog, this.injector, { section });
    if (!saved || saved === section) return;
    this.sections.update((list) => list.map((s) => (s.id === saved.id ? saved : s)));
    this.notify('Section renamed');
  }

  protected async moveSection(from: number, to: number): Promise<void> {
    const ordered = [...this.sections()].sort((a, b) => a.position - b.position);
    const ids = moveId(ordered.map((s) => s.id), from, to);
    await this.run(ordered[from].id, async () => this.sections.set(await this.reorderSections.execute(ids)));
  }

  protected async removeSection(section: CategorySection): Promise<void> {
    const count = section.categoryCount;
    const keeps = count ? ` Its ${count === 1 ? 'category stays' : `${count} categories stay`}, without a section.` : '';
    if (!confirm(`Delete the section "${section.name}"?${keeps}`)) return;
    await this.run(section.id, async () => {
      await this.deleteSection.execute(section);
      this.sections.update((list) => list.filter((s) => s.id !== section.id));
      this.categories.update(
        (list) => list?.map((c) => (c.sectionId === section.id ? { ...c, sectionId: null } : c)) ?? null,
      );
      this.notify('Section deleted');
    });
  }

  /** Category counts of the sections, from the loaded categories (after creating, moving or deleting). */
  private refreshSectionCounts(): void {
    const categories = this.categories() ?? [];
    this.sections.update((list) =>
      list.map((s) => ({ ...s, categoryCount: categories.filter((c) => c.sectionId === s.id).length })),
    );
  }

  /** Runs a change marking `id` as busy; shows the error if it fails. True if it went through. */
  private async run(id: string, action: () => Promise<void>): Promise<boolean> {
    this.busy.set(id);
    this.errorMessage.set(null);
    try {
      await action();
      return true;
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return false;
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

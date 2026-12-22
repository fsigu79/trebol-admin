import { ChangeDetectionStrategy, Component, Injector, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPillComponent } from '@shared/ui/pill.component';
import { OptionKind, sortOptions } from '../../../domain/models/product-option';
import { openProductOptionDialog } from '../../components/product-option-dialog/product-option-dialog';
import { AnyOption, OPTION_KIND_UI, OptionView, catalogOf, viewOf } from '../../option-kinds';

interface OptionRow extends OptionView {
  option: AnyOption;
}

/**
 * Catalog › Colors, Stem lengths and Boxes: the same page for all three catalogs (the route says which, in `kind`).
 * Lists how many products use each option; create and edit open the option's form.
 * An option in use can't be deleted, but it can be deactivated: it's no longer offered in the product editor.
 * Create, edit (and activate) and delete are shown only with the kind's permission.
 */
@Component({
  selector: 'app-product-options-page',
  imports: [MaterialModule, TablerIconsModule, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-options.page.html',
})
export class ProductOptionsPage implements OnInit {
  private readonly injector = inject(Injector);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly session = inject(CurrentSession);

  /** Route data (withComponentInputBinding). */
  readonly kind = input.required<OptionKind>();

  protected readonly ui = computed(() => OPTION_KIND_UI[this.kind()]);
  /** Each kind has its own permissions (colors.create, box-types.delete…). */
  protected readonly canCreate = computed(() => this.session.hasPermission(`${this.kind()}.create`));
  protected readonly canUpdate = computed(() => this.session.hasPermission(`${this.kind()}.update`));
  protected readonly canDelete = computed(() => this.session.hasPermission(`${this.kind()}.delete`));
  private readonly catalog = computed(() => catalogOf(this.injector, this.kind()));

  protected readonly options = signal<AnyOption[] | null>(null);
  protected readonly rows = computed<OptionRow[] | null>(
    () => this.options()?.map((option) => ({ option, ...viewOf(option) })) ?? null,
  );
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id of the option being deleted or toggled. */
  protected readonly busy = signal<string | null>(null);

  protected readonly activeCount = computed(() => this.options()?.filter((o) => o.isActive).length ?? 0);
  protected readonly usedCount = computed(() => this.options()?.filter((o) => o.productCount > 0).length ?? 0);
  protected readonly summary = computed(() => {
    const noun = this.catalog().spec.noun;
    const total = this.options()?.length ?? 0;
    return `${total} ${total === 1 ? noun.one : noun.many} · ${this.activeCount()} active · ${this.usedCount()} in use`;
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.options.set(await this.catalog().list());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async create(): Promise<void> {
    const created = await openProductOptionDialog(this.dialog, this.injector, { kind: this.kind() });
    if (!created) return;
    this.options.update((list) => this.sorted([...(list ?? []), created]));
    this.notify(`"${viewOf(created).title}" created`);
  }

  protected async edit(option: AnyOption): Promise<void> {
    const saved = await openProductOptionDialog(this.dialog, this.injector, { kind: this.kind(), option });
    if (!saved || saved === option) return;
    this.options.update((list) => this.sorted((list ?? []).map((o) => (o.id === saved.id ? saved : o))));
    this.notify('Changes saved');
  }

  protected async toggleActive(option: AnyOption, isActive: boolean): Promise<void> {
    this.busy.set(option.id);
    this.errorMessage.set(null);
    try {
      const saved = await this.catalog().setActive(option, isActive);
      this.options.update((list) => list?.map((o) => (o.id === saved.id ? saved : o)) ?? null);
      const title = viewOf(saved).title;
      this.notify(isActive ? `"${title}" activated` : `"${title}" deactivated`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      // The switch already flipped on screen: redraw it with the saved state.
      this.options.update((list) => (list ? [...list] : list));
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(option: AnyOption): Promise<void> {
    const title = viewOf(option).title;
    if (option.productCount === 0 && !confirm(`Delete "${title}"?`)) return;
    this.busy.set(option.id);
    this.errorMessage.set(null);
    try {
      await this.catalog().remove(option);
      this.options.update((list) => list?.filter((o) => o.id !== option.id) ?? null);
      this.notify(`"${title}" deleted`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  private sorted(list: AnyOption[]): AnyOption[] {
    return sortOptions(this.catalog().spec, list);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

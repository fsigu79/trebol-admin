import { ChangeDetectionStrategy, Component, Injector, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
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
 * Catálogo › Colores, Longitudes y Cajas: la misma página para los tres catálogos (la ruta dice cuál, en `kind`).
 * Lista con cuántos productos usa cada opción; crear y editar abren el formulario de la opción.
 * Una opción en uso no se borra, pero se puede desactivar: deja de ofrecerse en el editor de productos.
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

  /** Dato de la ruta (withComponentInputBinding). */
  readonly kind = input.required<OptionKind>();

  protected readonly ui = computed(() => OPTION_KIND_UI[this.kind()]);
  private readonly catalog = computed(() => catalogOf(this.injector, this.kind()));
  /** "o" / "a": "creado" o "creada". */
  protected readonly ending = computed(() => (this.catalog().spec.noun.feminine ? 'a' : 'o'));

  protected readonly options = signal<AnyOption[] | null>(null);
  protected readonly rows = computed<OptionRow[] | null>(
    () => this.options()?.map((option) => ({ option, ...viewOf(option) })) ?? null,
  );
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id de la opción que se está borrando o activando. */
  protected readonly busy = signal<string | null>(null);

  protected readonly activeCount = computed(() => this.options()?.filter((o) => o.isActive).length ?? 0);
  protected readonly usedCount = computed(() => this.options()?.filter((o) => o.productCount > 0).length ?? 0);
  protected readonly summary = computed(() => {
    const noun = this.catalog().spec.noun;
    const e = this.ending();
    const total = this.options()?.length ?? 0;
    return `${total} ${total === 1 ? noun.one : noun.many} · ${this.activeCount()} activ${e}s · ${this.usedCount()} en uso`;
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
    this.notify(`"${viewOf(created).title}" cread${this.ending()}`);
  }

  protected async edit(option: AnyOption): Promise<void> {
    const saved = await openProductOptionDialog(this.dialog, this.injector, { kind: this.kind(), option });
    if (!saved || saved === option) return;
    this.options.update((list) => this.sorted((list ?? []).map((o) => (o.id === saved.id ? saved : o))));
    this.notify('Cambios guardados');
  }

  protected async toggleActive(option: AnyOption, isActive: boolean): Promise<void> {
    this.busy.set(option.id);
    this.errorMessage.set(null);
    try {
      const saved = await this.catalog().setActive(option, isActive);
      this.options.update((list) => list?.map((o) => (o.id === saved.id ? saved : o)) ?? null);
      const title = viewOf(saved).title;
      this.notify(isActive ? `"${title}" activad${this.ending()}` : `"${title}" desactivad${this.ending()}`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      // El switch ya cambió en pantalla: se vuelve a dibujar con el estado guardado.
      this.options.update((list) => (list ? [...list] : list));
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(option: AnyOption): Promise<void> {
    const title = viewOf(option).title;
    if (option.productCount === 0 && !confirm(`¿Borrar "${title}"?`)) return;
    this.busy.set(option.id);
    this.errorMessage.set(null);
    try {
      await this.catalog().remove(option);
      this.options.update((list) => list?.filter((o) => o.id !== option.id) ?? null);
      this.notify(`"${title}" borrad${this.ending()}`);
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
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

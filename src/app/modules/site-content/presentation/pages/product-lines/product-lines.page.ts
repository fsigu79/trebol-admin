import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import {
  DeleteProductLineUseCase,
  GetProductLinesHeaderUseCase,
  ListProductLinesUseCase,
  MoveProductLineUseCase,
  SaveProductLinesHeaderUseCase,
  SetProductLineActiveUseCase,
} from '../../../application/use-cases/product-lines.use-cases';
import {
  GRID_SLOTS,
  MAX_PRODUCT_LINES,
  PRODUCT_LINE_LIMITS,
  ProductLine,
  canAddProductLine,
} from '../../../domain/models/product-line';

/**
 * Home › Product lines: título y descripción de la sección, y las tarjetas de la grilla.
 * Activar, ordenar y borrar se publican al instante; cada tarjeta se edita en su editor.
 */
@Component({
  selector: 'app-product-lines-page',
  imports: [ReactiveFormsModule, MaterialModule, RouterLink, TablerIconsModule, UiCardComponent, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-lines.page.html',
})
export class ProductLinesPage implements OnInit {
  private readonly getHeader = inject(GetProductLinesHeaderUseCase);
  private readonly saveHeaderUseCase = inject(SaveProductLinesHeaderUseCase);
  private readonly listLines = inject(ListProductLinesUseCase);
  private readonly setActive = inject(SetProductLineActiveUseCase);
  private readonly moveLine = inject(MoveProductLineUseCase);
  private readonly deleteLine = inject(DeleteProductLineUseCase);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly max = MAX_PRODUCT_LINES;
  protected readonly limits = PRODUCT_LINE_LIMITS;
  protected readonly lines = signal<ProductLine[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly savingHeader = signal(false);

  protected readonly header = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(PRODUCT_LINE_LIMITS.title)]],
    text: ['', [Validators.required, Validators.maxLength(PRODUCT_LINE_LIMITS.text)]],
  });
  protected readonly headerDirty = toSignal(this.header.events.pipe(map(() => this.header.dirty)), {
    initialValue: false,
  });
  /** Valores en edición (para los contadores de caracteres). */
  protected readonly headerDraft = toSignal(
    this.header.valueChanges.pipe(
      startWith(null),
      map(() => this.header.getRawValue()),
    ),
    { initialValue: this.header.getRawValue() },
  );
  /** Campos obligatorios vacíos ya tocados: se marcan. */
  protected readonly titleError = toSignal(
    this.header.events.pipe(map(() => this.header.controls.title.invalid && this.header.controls.title.touched)),
    { initialValue: false },
  );
  protected readonly textError = toSignal(
    this.header.events.pipe(map(() => this.header.controls.text.invalid && this.header.controls.text.touched)),
    { initialValue: false },
  );

  protected readonly canAdd = computed(() => canAddProductLine(this.lines()?.length ?? 0));
  protected readonly activeCount = computed(() => this.lines()?.filter((l) => l.isActive).length ?? 0);

  /** Lugar en la grilla del sitio de cada línea activa (las inactivas no ocupan lugar). */
  protected readonly slotOf = computed(() => {
    const slots = new Map<string, string>();
    let next = 0;
    for (const line of this.lines() ?? []) {
      if (line.isActive) slots.set(line.id, GRID_SLOTS[next++] ?? '');
    }
    return slots;
  });

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const [header, lines] = await Promise.all([this.getHeader.execute(), this.listLines.execute()]);
      this.header.reset(header);
      this.lines.set(lines);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async saveHeader(): Promise<void> {
    if (this.header.invalid) {
      this.header.markAllAsTouched();
      return;
    }
    this.savingHeader.set(true);
    this.errorMessage.set(null);
    try {
      this.header.reset(await this.saveHeaderUseCase.execute(this.header.getRawValue()));
      this.notify('Título y descripción publicados');
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.savingHeader.set(false);
    }
  }

  protected toggleActive(line: ProductLine, isActive: boolean): Promise<void> {
    return this.run(line.id, async () => {
      const updated = await this.setActive.execute(line, isActive);
      this.lines.update((list) => list?.map((l) => (l.id === updated.id ? updated : l)) ?? null);
      this.notify(isActive ? 'Línea activada: ya se muestra en el sitio' : 'Línea desactivada: ya no se muestra');
    });
  }

  protected move(from: number, to: number): Promise<void> {
    const list = this.lines();
    if (!list) return Promise.resolve();
    return this.run('order', async () => {
      this.lines.set(await this.moveLine.execute(list, from, to));
    });
  }

  protected remove(line: ProductLine): Promise<void> {
    if (!confirm(`¿Borrar la línea "${line.name}"? También se borra su imagen.`)) return Promise.resolve();
    return this.run(line.id, async () => {
      await this.deleteLine.execute(line.id);
      this.lines.update((list) => list?.filter((l) => l.id !== line.id) ?? null);
      this.notify('Línea borrada');
    });
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.errorMessage.set(null);
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      this.lines.set(await this.listLines.execute().catch(() => this.lines()));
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

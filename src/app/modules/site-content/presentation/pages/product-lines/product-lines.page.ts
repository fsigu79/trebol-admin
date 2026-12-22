import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { Subject, merge } from 'rxjs';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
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
 * Home › Product lines: the section title and description, and the grid cards.
 * Activating, reordering and deleting publish right away; each card is edited in its own editor.
 */
@Component({
  selector: 'app-product-lines-page',
  imports: [ReactiveFormsModule, MaterialModule, RouterLink, TablerIconsModule, UiCardComponent, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'blurred.next()' },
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

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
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
  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  private readonly formEvents = merge(this.header.events, this.blurred);
  protected readonly headerDirty = toSignal(this.formEvents.pipe(map(() => this.header.dirty)), {
    initialValue: false,
  });
  /** Values being edited (for the character counters). */
  protected readonly headerDraft = toSignal(
    this.header.valueChanges.pipe(
      startWith(null),
      map(() => this.header.getRawValue()),
    ),
    { initialValue: this.header.getRawValue() },
  );
  /** Empty required fields already touched: they get flagged. */
  protected readonly titleError = toSignal(
    this.formEvents.pipe(map(() => this.header.controls.title.invalid && this.header.controls.title.touched)),
    { initialValue: false },
  );
  protected readonly textError = toSignal(
    this.formEvents.pipe(map(() => this.header.controls.text.invalid && this.header.controls.text.touched)),
    { initialValue: false },
  );

  protected readonly canAdd = computed(() => canAddProductLine(this.lines()?.length ?? 0));
  protected readonly activeCount = computed(() => this.lines()?.filter((l) => l.isActive).length ?? 0);

  /** Site grid slot of each active line (inactive ones don't take a slot). */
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
      if (!this.canEdit) this.header.disable();
      this.lines.set(lines);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async saveHeader(): Promise<void> {
    if (this.header.invalid) {
      this.header.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      return;
    }
    this.savingHeader.set(true);
    this.errorMessage.set(null);
    try {
      this.header.reset(await this.saveHeaderUseCase.execute(this.header.getRawValue()));
      this.notify('Title and description published');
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
      this.notify(isActive ? 'Line activated: now shown on the site' : 'Line deactivated: no longer shown');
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
    if (!confirm(`Delete the line "${line.name}"? Its image is deleted too.`)) return Promise.resolve();
    return this.run(line.id, async () => {
      await this.deleteLine.execute(line.id);
      this.lines.update((list) => list?.filter((l) => l.id !== line.id) ?? null);
      this.notify('Line deleted');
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
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

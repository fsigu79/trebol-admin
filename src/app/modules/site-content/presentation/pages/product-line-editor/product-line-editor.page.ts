import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { Subject, merge } from 'rxjs';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { PageDetail } from '@core/navigation/page-detail';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import {
  GetProductLineUseCase,
  ListProductLinesUseCase,
  SaveProductLineUseCase,
} from '../../../application/use-cases/product-lines.use-cases';
import {
  EMPTY_PRODUCT_LINE,
  GRID_SLOTS,
  PRODUCT_LINE_LIMITS,
  ProductLine,
  ProductLineContent,
} from '../../../domain/models/product-line';
import { SITE_IMAGE_RULES, assertValidSiteImage, isSafeHref } from '../../../domain/models/site-rules';
import { ProductLinePreview } from '../../components/product-line-preview/product-line-preview';

function safeHref(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isSafeHref(control.value) ? null : { unsafeHref: true };
}

function contentOf(line: ProductLineContent): ProductLineContent {
  return { name: line.name, href: line.href, linkLabel: line.linkLabel, isActive: line.isActive };
}

export const PRODUCT_LINES_URL = '/site/home/product-lines';

/** Creates (`/site/home/product-lines/new`) or edits (`/site/home/product-lines/:id`) a line. */
@Component({
  selector: 'app-product-line-editor-page',
  imports: [
    ReactiveFormsModule,
    MaterialModule,
    DatePipe,
    RouterLink,
    TablerIconsModule,
    ProductLinePreview,
    UiCardComponent,
    UiFieldComponent,
    UiPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'blurred.next()' },
  templateUrl: './product-line-editor.page.html',
})
export class ProductLineEditorPage implements OnInit {
  private readonly getLine = inject(GetProductLineUseCase);
  private readonly listLines = inject(ListProductLinesUseCase);
  private readonly saveLine = inject(SaveProductLineUseCase);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Route parameter (withComponentInputBinding): 'new' or the line id. */
  readonly id = input<string>('new');

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
  protected readonly listUrl = PRODUCT_LINES_URL;
  protected readonly limits = PRODUCT_LINE_LIMITS;
  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected readonly line = signal<ProductLine | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  /** Slot it takes (or would take) in the grid: decides whether the card is tall or short. */
  protected readonly slotIndex = signal(0);
  private lineCount = 0;

  protected readonly isNew = computed(() => !this.line());
  protected readonly slotName = computed(() => GRID_SLOTS[this.slotIndex()] ?? GRID_SLOTS[0]);
  protected readonly tall = computed(() => this.slotIndex() === 0 || this.slotIndex() === 3);

  protected readonly pendingImage = signal<{ file: File; previewUrl: string } | null>(null);
  protected readonly pendingRemoval = signal(false);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(PRODUCT_LINE_LIMITS.name)]],
    href: ['', [Validators.required, Validators.maxLength(PRODUCT_LINE_LIMITS.href), safeHref]],
    linkLabel: ['', [Validators.required, Validators.maxLength(PRODUCT_LINE_LIMITS.linkLabel)]],
    isActive: [true],
  });

  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  private readonly formEvents = merge(this.form.events, this.blurred);
  private readonly formDirty = toSignal(this.formEvents.pipe(map(() => this.form.dirty)), { initialValue: false });

  /** Invalid fields already touched: they get flagged. */
  protected readonly nameError = this.touchedError('name');
  protected readonly linkLabelError = this.touchedError('linkLabel');
  /** 'required' or 'unsafeHref' if the touched link is invalid. */
  protected readonly hrefError = toSignal(
    this.formEvents.pipe(
      map(() => {
        const href = this.form.controls.href;
        if (!href.touched) return null;
        if (href.hasError('required')) return 'required';
        return href.hasError('unsafeHref') ? 'unsafeHref' : null;
      }),
    ),
    { initialValue: null },
  );

  protected readonly imageUrl = computed(() => {
    if (this.pendingRemoval()) return null;
    return this.pendingImage()?.previewUrl ?? this.line()?.imageUrl ?? null;
  });
  protected readonly imageChanged = computed(() => !!this.pendingImage() || this.pendingRemoval());
  protected readonly formDirtyOrImage = computed(() => this.formDirty() || this.imageChanged());
  protected readonly hasChanges = computed(() => this.isNew() || this.formDirtyOrImage());

  /** Page title: the saved name (or the one being typed, if it's new). */
  protected readonly title = computed(() =>
    this.isNew() ? this.draft().name.trim() || 'New line' : (this.line()?.name ?? ''),
  );

  /** Status next to the title. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'New', tone: 'neutral' };
    if (this.formDirtyOrImage()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.line()?.isActive ? { label: 'Published', tone: 'positive' } : { label: 'Hidden', tone: 'neutral' };
  });

  constructor() {
    if (!this.canEdit) this.form.disable();
    inject(DestroyRef).onDestroy(() => this.setPendingImage(null));
    // Last breadcrumb in the top bar: Home › Product lines › <name>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'New line' : (this.line()?.name ?? null)) : null));
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const all = await this.listLines.execute();
      this.lineCount = all.length;
      if (this.id() === 'new') {
        this.slotIndex.set(Math.min(all.filter((l) => l.isActive).length, GRID_SLOTS.length - 1));
        this.form.reset(contentOf(EMPTY_PRODUCT_LINE));
      } else {
        const line = await this.getLine.execute(this.id());
        this.line.set(line);
        this.form.reset(contentOf(line));
        const active = all.filter((l) => l.isActive);
        const index = active.findIndex((l) => l.id === line.id);
        this.slotIndex.set(index >= 0 ? index : 0);
      }
      this.loaded.set(true);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    try {
      const pending = this.pendingImage();
      const image: ImageChange = pending
        ? { kind: 'replace', file: pending.file }
        : this.pendingRemoval()
          ? { kind: 'remove' }
          : { kind: 'keep' };
      const wasNew = this.isNew();
      const { line, imageError } = await this.saveLine.execute({
        id: this.line()?.id,
        content: this.form.getRawValue(),
        image,
        currentCount: this.lineCount,
      });

      if (imageError) {
        this.line.set(line);
        this.form.reset(contentOf(line));
        this.errorMessage.set(`The details were saved, but the image wasn't: ${imageError.message}`);
        if (wasNew) void this.router.navigate([PRODUCT_LINES_URL, line.id], { replaceUrl: true });
        return;
      }

      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.form.reset(contentOf(line));
      this.notify(wasNew ? 'Line created and published' : 'Changes published to the site');
      await this.router.navigateByUrl(PRODUCT_LINES_URL);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    this.form.reset(contentOf(this.line() ?? EMPTY_PRODUCT_LINE));
    this.setPendingImage(null);
    this.pendingRemoval.set(false);
    this.errorMessage.set(null);
  }

  protected onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      assertValidSiteImage(file);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return;
    }
    this.errorMessage.set(null);
    this.pendingRemoval.set(false);
    this.setPendingImage(file);
  }

  protected onRemoveImage(): void {
    this.setPendingImage(null);
    this.pendingRemoval.set(!!this.line()?.imageUrl);
  }

  private touchedError(name: 'name' | 'linkLabel') {
    const control = this.form.controls[name];
    return toSignal(this.formEvents.pipe(map(() => control.invalid && control.touched)), { initialValue: false });
  }

  private setPendingImage(file: File | null): void {
    const previous = this.pendingImage();
    if (previous) URL.revokeObjectURL(previous.previewUrl);
    this.pendingImage.set(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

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
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { PageDetail } from '@core/navigation/page-detail';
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

/** Crea (`/site/home/product-lines/new`) o edita (`/site/home/product-lines/:id`) una línea. */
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
  templateUrl: './product-line-editor.page.html',
})
export class ProductLineEditorPage implements OnInit {
  private readonly getLine = inject(GetProductLineUseCase);
  private readonly listLines = inject(ListProductLinesUseCase);
  private readonly saveLine = inject(SaveProductLineUseCase);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Parámetro de ruta (withComponentInputBinding): 'new' o el id de la línea. */
  readonly id = input<string>('new');

  protected readonly listUrl = PRODUCT_LINES_URL;
  protected readonly limits = PRODUCT_LINE_LIMITS;
  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected readonly line = signal<ProductLine | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  /** Lugar que ocupa (u ocuparía) en la grilla: define si la tarjeta es alta o baja. */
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

  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  /** Campos inválidos ya tocados: se marcan. */
  protected readonly nameError = this.touchedError('name');
  protected readonly linkLabelError = this.touchedError('linkLabel');
  /** 'required' o 'unsafeHref' si el destino ya tocado es inválido. */
  protected readonly hrefError = toSignal(
    this.form.events.pipe(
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

  /** Título de la página: el nombre guardado (o el que se escribe, si es nueva). */
  protected readonly title = computed(() =>
    this.isNew() ? this.draft().name.trim() || 'Nueva línea' : (this.line()?.name ?? ''),
  );

  /** Estado junto al título. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'Nueva', tone: 'neutral' };
    if (this.formDirtyOrImage()) return { label: 'Cambios sin publicar', tone: 'caution' };
    return this.line()?.isActive ? { label: 'Publicada', tone: 'positive' } : { label: 'Oculta', tone: 'neutral' };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPendingImage(null));
    // Último tramo de la ruta en la barra superior: Home › Product lines › <nombre>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'Nueva línea' : (this.line()?.name ?? null)) : null));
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
        this.errorMessage.set(`Se guardaron los datos, pero no la imagen: ${imageError.message}`);
        if (wasNew) void this.router.navigate([PRODUCT_LINES_URL, line.id], { replaceUrl: true });
        return;
      }

      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.form.reset(contentOf(line));
      this.notify(wasNew ? 'Línea creada y publicada' : 'Cambios publicados en el sitio');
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
    return toSignal(this.form.events.pipe(map(() => control.invalid && control.touched)), { initialValue: false });
  }

  private setPendingImage(file: File | null): void {
    const previous = this.pendingImage();
    if (previous) URL.revokeObjectURL(previous.previewUrl);
    this.pendingImage.set(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

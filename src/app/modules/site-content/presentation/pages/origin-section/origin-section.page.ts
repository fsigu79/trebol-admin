import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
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
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import {
  GetOriginSectionUseCase,
  SaveOriginSectionUseCase,
} from '../../../application/use-cases/origin-section.use-cases';
import { ORIGIN_LIMITS, OriginContent, OriginSection } from '../../../domain/models/origin-section';
import { SITE_IMAGE_RULES, assertValidSiteImage, isSafeHref } from '../../../domain/models/site-rules';

function safeHref(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isSafeHref(control.value) ? null : { unsafeHref: true };
}

function formValueOf(section: OriginContent) {
  return {
    eyebrow: section.eyebrow,
    title: section.title,
    text: section.text,
    ctaLabel: section.cta.label,
    ctaHref: section.cta.href,
  };
}

/** Home › Our Origin: etiqueta, título, texto, botón e imagen de la sección. */
@Component({
  selector: 'app-origin-section-page',
  imports: [
    ReactiveFormsModule,
    MaterialModule,
    DatePipe,
    TablerIconsModule,
    UiCardComponent,
    UiFieldComponent,
    UiPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './origin-section.page.html',
})
export class OriginSectionPage implements OnInit {
  private readonly getSection = inject(GetOriginSectionUseCase);
  private readonly saveSection = inject(SaveOriginSectionUseCase);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly limits = ORIGIN_LIMITS;
  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected readonly section = signal<OriginSection | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pendingImage = signal<{ file: File; previewUrl: string } | null>(null);
  protected readonly pendingRemoval = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    eyebrow: ['', [Validators.required, Validators.maxLength(ORIGIN_LIMITS.eyebrow)]],
    title: ['', [Validators.required, Validators.maxLength(ORIGIN_LIMITS.title)]],
    text: ['', [Validators.required, Validators.maxLength(ORIGIN_LIMITS.text)]],
    ctaLabel: ['', [Validators.required, Validators.maxLength(ORIGIN_LIMITS.ctaLabel)]],
    ctaHref: ['', [Validators.required, Validators.maxLength(ORIGIN_LIMITS.ctaHref), safeHref]],
  });

  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly imageUrl = computed(() => {
    if (this.pendingRemoval()) return null;
    return this.pendingImage()?.previewUrl ?? this.section()?.imageUrl ?? null;
  });
  protected readonly imageChanged = computed(() => !!this.pendingImage() || this.pendingRemoval());
  protected readonly hasChanges = computed(() => this.formDirty() || this.imageChanged());

  /** Errores visibles (campo obligatorio vacío ya tocado, o destino inválido). */
  protected readonly errors = toSignal(this.form.events.pipe(map(() => this.visibleErrors())), {
    initialValue: this.visibleErrors(),
  });

  /** Estado junto al título. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Cambios sin publicar', tone: 'caution' };
    return this.section()?.updatedAt ? { label: 'Publicado', tone: 'positive' } : { label: 'Por defecto', tone: 'neutral' };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPendingImage(null));
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      const section = await this.getSection.execute();
      this.section.set(section);
      this.form.reset(formValueOf(section));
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
      const value = this.form.getRawValue();
      const pending = this.pendingImage();
      const image: ImageChange = pending
        ? { kind: 'replace', file: pending.file }
        : this.pendingRemoval()
          ? { kind: 'remove' }
          : { kind: 'keep' };
      const { section, imageError } = await this.saveSection.execute({
        content: {
          eyebrow: value.eyebrow,
          title: value.title,
          text: value.text,
          cta: { label: value.ctaLabel, href: value.ctaHref },
        },
        image,
      });
      this.section.set(section);
      this.form.reset(formValueOf(section));
      if (imageError) {
        this.errorMessage.set(`Se publicó el texto, pero no la imagen: ${imageError.message}`);
        return;
      }
      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.snackBar.open('Cambios publicados en el sitio', 'OK', { duration: 3000 });
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    const section = this.section();
    if (section) this.form.reset(formValueOf(section));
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
    this.pendingRemoval.set(!!this.section()?.imageUrl);
  }

  private visibleErrors() {
    const c = this.form.controls;
    const missing = (control: AbstractControl) => control.touched && control.hasError('required');
    return {
      eyebrow: missing(c.eyebrow),
      title: missing(c.title),
      text: missing(c.text),
      ctaLabel: missing(c.ctaLabel),
      ctaHref: missing(c.ctaHref)
        ? 'El destino es obligatorio'
        : c.ctaHref.touched && c.ctaHref.hasError('unsafeHref')
          ? 'Debe empezar con #, /, http(s)://, mailto: o tel:'
          : null,
    };
  }

  private setPendingImage(file: File | null): void {
    const previous = this.pendingImage();
    if (previous) URL.revokeObjectURL(previous.previewUrl);
    this.pendingImage.set(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }
}

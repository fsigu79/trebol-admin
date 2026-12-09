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
  FormControl,
  FormGroup,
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
import {
  GetCertificationsSectionUseCase,
  SaveCertificationsSectionUseCase,
} from '../../../application/use-cases/certifications-section.use-cases';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import {
  CERTIFICATIONS_LIMITS,
  Certification,
  CertificationsSection,
  MAX_CERTIFICATIONS,
} from '../../../domain/models/certifications-section';
import { SITE_IMAGE_RULES, assertValidSiteImage, isSafeHref } from '../../../domain/models/site-rules';

type CertificationControls = { name: FormControl<string>; text: FormControl<string> };

function safeHref(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isSafeHref(control.value) ? null : { unsafeHref: true };
}

/** Home › Certificaciones: título, introducción, botón, imagen de fondo y la lista de certificaciones. */
@Component({
  selector: 'app-certifications-section-page',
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
  templateUrl: './certifications-section.page.html',
})
export class CertificationsSectionPage implements OnInit {
  private readonly getSection = inject(GetCertificationsSectionUseCase);
  private readonly saveSection = inject(SaveCertificationsSectionUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly limits = CERTIFICATIONS_LIMITS;
  protected readonly max = MAX_CERTIFICATIONS;
  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected readonly section = signal<CertificationsSection | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly pendingImage = signal<{ file: File; previewUrl: string } | null>(null);
  protected readonly pendingRemoval = signal(false);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.title)]],
    intro: ['', [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.intro)]],
    ctaLabel: ['', [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.ctaLabel)]],
    ctaHref: ['', [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.ctaHref), safeHref]],
    items: this.fb.array<FormGroup<CertificationControls>>([]),
  });

  protected get items() {
    return this.form.controls.items;
  }

  /** Valores del formulario en vivo, para la vista previa. */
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
  protected readonly canAddItem = computed(() => this.draft().items.length < MAX_CERTIFICATIONS);

  /** Errores visibles (campo obligatorio vacío ya tocado, o destino inválido), también los de cada elemento. */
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
      this.applySaved(await this.getSection.execute());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected addItem(): void {
    if (this.items.length >= MAX_CERTIFICATIONS) return;
    this.items.push(this.itemGroup({ name: '', text: '' }));
    this.form.markAsDirty();
  }

  protected removeItem(index: number): void {
    if (this.items.length <= 1) return;
    this.items.removeAt(index);
    this.form.markAsDirty();
  }

  protected moveItem(from: number, to: number): void {
    if (to < 0 || to >= this.items.length) return;
    const control = this.items.at(from);
    this.items.removeAt(from, { emitEvent: false });
    this.items.insert(to, control);
    this.form.markAsDirty();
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
          title: value.title,
          intro: value.intro,
          cta: { label: value.ctaLabel, href: value.ctaHref },
          items: value.items.map((item) => ({ name: item.name, text: item.text })),
        },
        image,
      });
      this.applySaved(section);
      if (imageError) {
        this.errorMessage.set(`Se publicó el contenido, pero no la imagen: ${imageError.message}`);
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
    if (section) this.applySaved(section);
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

  private applySaved(section: CertificationsSection): void {
    this.section.set(section);
    this.items.clear({ emitEvent: false });
    for (const item of section.items) this.items.push(this.itemGroup(item), { emitEvent: false });
    this.form.reset({
      title: section.title,
      intro: section.intro,
      ctaLabel: section.cta.label,
      ctaHref: section.cta.href,
      items: section.items,
    });
  }

  private itemGroup(item: Certification): FormGroup<CertificationControls> {
    return this.fb.group({
      name: [item.name, [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.name)]],
      text: [item.text, [Validators.required, Validators.maxLength(CERTIFICATIONS_LIMITS.text)]],
    });
  }

  private visibleErrors() {
    const c = this.form.controls;
    const missing = (control: AbstractControl) => control.touched && control.hasError('required');
    return {
      title: missing(c.title),
      intro: missing(c.intro),
      ctaLabel: missing(c.ctaLabel),
      ctaHref: missing(c.ctaHref)
        ? 'El destino es obligatorio'
        : c.ctaHref.touched && c.ctaHref.hasError('unsafeHref')
          ? 'Debe empezar con #, /, http(s)://, mailto: o tel:'
          : null,
      // Por índice; puede faltar uno mientras la lista cambia.
      items: c.items.controls.map((item) => ({
        name: missing(item.controls.name),
        text: missing(item.controls.text),
      })) as ({ name: boolean; text: boolean } | undefined)[],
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

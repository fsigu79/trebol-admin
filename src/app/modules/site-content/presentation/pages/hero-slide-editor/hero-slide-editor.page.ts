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
import {
  GetHeroSlideUseCase,
  ImageChange,
  ListHeroSlidesUseCase,
  SaveHeroSlideUseCase,
} from '../../../application/use-cases/hero-slides.use-cases';
import {
  EMPTY_HERO_SLIDE,
  HERO_IMAGE_RULES,
  HERO_LIMITS,
  HeroSlide,
  HeroSlideContent,
  assertValidHeroImage,
  isSafeHref,
} from '../../../domain/models/hero-slide';
import { HeroPreview } from '../../components/hero-preview/hero-preview';

function safeHref(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isSafeHref(control.value) ? null : { unsafeHref: true };
}

function contentOf(slide: HeroSlideContent): HeroSlideContent {
  return {
    title: slide.title,
    text: slide.text,
    primaryCta: { ...slide.primaryCta },
    secondaryCta: { ...slide.secondaryCta },
    isActive: slide.isActive,
  };
}

export const HERO_LIST_URL = '/site/home/hero';

/** Crea (`/site/home/hero/new`) o edita (`/site/home/hero/:id`) un slide del hero. */
@Component({
  selector: 'app-hero-slide-editor-page',
  imports: [
    ReactiveFormsModule,
    MaterialModule,
    DatePipe,
    RouterLink,
    TablerIconsModule,
    HeroPreview,
    UiCardComponent,
    UiFieldComponent,
    UiPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-slide-editor.page.html',
})
export class HeroSlideEditorPage implements OnInit {
  private readonly getSlide = inject(GetHeroSlideUseCase);
  private readonly listSlides = inject(ListHeroSlidesUseCase);
  private readonly saveSlide = inject(SaveHeroSlideUseCase);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Parámetro de ruta (withComponentInputBinding): 'new' o el id del slide. */
  readonly id = input<string>('new');

  protected readonly listUrl = HERO_LIST_URL;
  protected readonly limits = HERO_LIMITS;
  protected readonly acceptedTypes = HERO_IMAGE_RULES.types.join(',');
  protected readonly ctas = [
    { key: 'primaryCta', title: 'Botón principal', placeholder: '#product-lines' },
    { key: 'secondaryCta', title: 'Botón secundario', placeholder: '#closing' },
  ] as const;

  /** El slide guardado; null mientras se crea uno nuevo. */
  protected readonly slide = signal<HeroSlide | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  private slideCount = 0;

  protected readonly isNew = computed(() => !this.slide());

  /** Imagen elegida, aún sin publicar: se ve en la vista previa y se sube con "Publicar". */
  protected readonly pendingImage = signal<{ file: File; previewUrl: string } | null>(null);
  /** "Quitar imagen" pendiente de publicar. */
  protected readonly pendingRemoval = signal(false);

  private cta() {
    return this.fb.group({
      label: ['', [Validators.required, Validators.maxLength(HERO_LIMITS.ctaLabel)]],
      href: ['', [Validators.required, Validators.maxLength(HERO_LIMITS.href), safeHref]],
    });
  }

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(HERO_LIMITS.title)]],
    text: ['', [Validators.required, Validators.maxLength(HERO_LIMITS.text)]],
    primaryCta: this.cta(),
    secondaryCta: this.cta(),
    isActive: [true],
  });

  /** Valores del formulario como signal, para la vista previa en vivo. */
  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );

  private readonly formDirty = toSignal(
    this.form.events.pipe(map(() => this.form.dirty)),
    { initialValue: false },
  );

  /** Errores a mostrar en cada campo (solo los ya tocados). */
  protected readonly errors = toSignal(
    this.form.events.pipe(map(() => this.fieldErrors())),
    { initialValue: this.fieldErrors() },
  );

  /** La imagen que se verá al publicar: la elegida, ninguna si se quitó, o la guardada. */
  protected readonly imageUrl = computed(() => {
    if (this.pendingRemoval()) return null;
    return this.pendingImage()?.previewUrl ?? this.slide()?.imageUrl ?? null;
  });

  protected readonly imageChanged = computed(() => !!this.pendingImage() || this.pendingRemoval());
  /** Hay algo que descartar. */
  protected readonly formDirtyOrImage = computed(() => this.formDirty() || this.imageChanged());
  /** Un slide nuevo siempre se puede publicar; uno existente, solo si cambió algo. */
  protected readonly hasChanges = computed(() => this.isNew() || this.formDirtyOrImage());

  /** Título de la página. */
  protected readonly title = computed(() =>
    this.isNew() ? 'Nuevo slide' : `Editar slide ${(this.slide()?.position ?? 0) + 1}`,
  );

  /** Estado junto al título. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'Nuevo', tone: 'neutral' };
    if (this.formDirtyOrImage()) return { label: 'Cambios sin publicar', tone: 'caution' };
    return this.slide()?.isActive ? { label: 'Publicado', tone: 'positive' } : { label: 'Oculto', tone: 'neutral' };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPendingImage(null));
    // Último tramo de la ruta en la barra superior: … › Hero › <título del slide>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'Nuevo slide' : (this.slide()?.title ?? null)) : null));
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      if (this.id() === 'new') {
        this.slideCount = (await this.listSlides.execute()).length;
        this.form.reset(contentOf(EMPTY_HERO_SLIDE));
      } else {
        const slide = await this.getSlide.execute(this.id());
        this.slide.set(slide);
        this.form.reset(contentOf(slide));
      }
      this.loaded.set(true);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  /** Publica todo lo pendiente: textos, botones, estado e imagen. */
  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // markAllAsTouched avisa a la raíz antes de tocar los hijos: re-emitir para que se vean los errores.
      this.form.updateValueAndValidity();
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
      const { slide, imageError } = await this.saveSlide.execute({
        id: this.slide()?.id,
        content: this.form.getRawValue(),
        image,
        currentCount: this.slideCount,
      });

      if (imageError) {
        // Los textos ya quedaron guardados: seguir aquí, en modo edición, con la imagen pendiente.
        this.slide.set(slide);
        this.form.reset(contentOf(slide));
        this.errorMessage.set(`Se guardaron los textos, pero no la imagen: ${imageError.message}`);
        if (wasNew) void this.router.navigate([HERO_LIST_URL, slide.id], { replaceUrl: true });
        return;
      }

      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.form.reset(contentOf(slide));
      this.notify(wasNew ? 'Slide creado y publicado' : 'Cambios publicados en el sitio');
      await this.router.navigateByUrl(HERO_LIST_URL);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    const slide = this.slide();
    this.form.reset(contentOf(slide ?? EMPTY_HERO_SLIDE));
    this.setPendingImage(null);
    this.pendingRemoval.set(false);
    this.errorMessage.set(null);
  }

  protected onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;
    try {
      assertValidHeroImage(file); // avisa al elegir; el backend vuelve a validar al publicar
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
    this.pendingRemoval.set(!!this.slide()?.imageUrl);
  }

  private fieldErrors() {
    const shown = (control: AbstractControl) => control.invalid && control.touched;
    const cta = (key: 'primaryCta' | 'secondaryCta') => {
      const { label, href } = this.form.controls[key].controls;
      return {
        label: shown(label) && label.hasError('required') ? 'El texto es obligatorio' : null,
        href: !shown(href)
          ? null
          : href.hasError('required')
            ? 'El destino es obligatorio'
            : href.hasError('unsafeHref')
              ? 'Debe empezar con #, /, http(s)://, mailto: o tel:'
              : null,
      };
    };
    const { title, text } = this.form.controls;
    return {
      title: shown(title) && title.hasError('required') ? 'El título es obligatorio' : null,
      text: shown(text) && text.hasError('required') ? 'La descripción es obligatoria' : null,
      primaryCta: cta('primaryCta'),
      secondaryCta: cta('secondaryCta'),
    };
  }

  private setPendingImage(file: File | null): void {
    const previous = this.pendingImage();
    if (previous) URL.revokeObjectURL(previous.previewUrl);
    this.pendingImage.set(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError
      ? error.message
      : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

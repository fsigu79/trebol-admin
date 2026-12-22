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

/** Creates (`/site/home/hero/new`) or edits (`/site/home/hero/:id`) a hero slide. */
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
  host: { '(focusout)': 'blurred.next()' },
  templateUrl: './hero-slide-editor.page.html',
})
export class HeroSlideEditorPage implements OnInit {
  private readonly getSlide = inject(GetHeroSlideUseCase);
  private readonly listSlides = inject(ListHeroSlidesUseCase);
  private readonly saveSlide = inject(SaveHeroSlideUseCase);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Route parameter (withComponentInputBinding): 'new' or the slide id. */
  readonly id = input<string>('new');

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
  protected readonly listUrl = HERO_LIST_URL;
  protected readonly limits = HERO_LIMITS;
  protected readonly acceptedTypes = HERO_IMAGE_RULES.types.join(',');
  protected readonly ctas = [
    { key: 'primaryCta', title: 'Primary button', placeholder: '#product-lines' },
    { key: 'secondaryCta', title: 'Secondary button', placeholder: '#closing' },
  ] as const;

  /** The saved slide; null while creating a new one. */
  protected readonly slide = signal<HeroSlide | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  private slideCount = 0;

  protected readonly isNew = computed(() => !this.slide());

  /** Chosen image, not yet published: shown in the preview and uploaded on "Publish". */
  protected readonly pendingImage = signal<{ file: File; previewUrl: string } | null>(null);
  /** "Remove image" pending publish. */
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

  /** Form values as a signal, for the live preview. */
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
  private readonly formDirty = toSignal(
    this.formEvents.pipe(map(() => this.form.dirty)),
    { initialValue: false },
  );

  /** Errors to show on each field (only touched ones). */
  protected readonly errors = toSignal(
    this.formEvents.pipe(map(() => this.fieldErrors())),
    { initialValue: this.fieldErrors() },
  );

  /** The image shown once published: the chosen one, none if removed, or the saved one. */
  protected readonly imageUrl = computed(() => {
    if (this.pendingRemoval()) return null;
    return this.pendingImage()?.previewUrl ?? this.slide()?.imageUrl ?? null;
  });

  protected readonly imageChanged = computed(() => !!this.pendingImage() || this.pendingRemoval());
  /** There's something to discard. */
  protected readonly formDirtyOrImage = computed(() => this.formDirty() || this.imageChanged());
  /** A new slide can always be published; an existing one, only if something changed. */
  protected readonly hasChanges = computed(() => this.isNew() || this.formDirtyOrImage());

  /** Page title. */
  protected readonly title = computed(() =>
    this.isNew() ? 'New slide' : `Edit slide ${(this.slide()?.position ?? 0) + 1}`,
  );

  /** Status next to the title. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'New', tone: 'neutral' };
    if (this.formDirtyOrImage()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.slide()?.isActive ? { label: 'Published', tone: 'positive' } : { label: 'Hidden', tone: 'neutral' };
  });

  constructor() {
    if (!this.canEdit) this.form.disable();
    inject(DestroyRef).onDestroy(() => this.setPendingImage(null));
    // Last breadcrumb segment in the top bar: … › Hero › <slide title>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'New slide' : (this.slide()?.title ?? null)) : null));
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

  /** Publishes everything pending: text, buttons, status and image. */
  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      // markAllAsTouched notifies the root before touching the children: re-emit so the errors show.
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
        // The text is already saved: stay here, in edit mode, with the image still pending.
        this.slide.set(slide);
        this.form.reset(contentOf(slide));
        this.errorMessage.set(`The text was saved, but the image wasn't: ${imageError.message}`);
        if (wasNew) void this.router.navigate([HERO_LIST_URL, slide.id], { replaceUrl: true });
        return;
      }

      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.form.reset(contentOf(slide));
      this.notify(wasNew ? 'Slide created and published' : 'Changes published to the site');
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
    input.value = ''; // lets the same file be chosen again
    if (!file) return;
    try {
      assertValidHeroImage(file); // warns on selection; the backend validates again on publish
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
        label: shown(label) && label.hasError('required') ? 'Text is required' : null,
        href: !shown(href)
          ? null
          : href.hasError('required')
            ? 'The link is required'
            : href.hasError('unsafeHref')
              ? 'Must start with #, /, http(s)://, mailto: or tel:'
              : null,
      };
    };
    const { title, text } = this.form.controls;
    return {
      title: shown(title) && title.hasError('required') ? 'Title is required' : null,
      text: shown(text) && text.hasError('required') ? 'Description is required' : null,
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
      : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

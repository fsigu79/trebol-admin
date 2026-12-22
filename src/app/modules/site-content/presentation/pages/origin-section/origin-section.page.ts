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
import { Subject, merge } from 'rxjs';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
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

/** Home › Our Origin: the section's eyebrow, title, text, button and image. */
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
  host: { '(focusout)': 'blurred.next()' },
  templateUrl: './origin-section.page.html',
})
export class OriginSectionPage implements OnInit {
  private readonly getSection = inject(GetOriginSectionUseCase);
  private readonly saveSection = inject(SaveOriginSectionUseCase);
  private readonly snackBar = inject(MatSnackBar);

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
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
  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  private readonly formEvents = merge(this.form.events, this.blurred);
  private readonly formDirty = toSignal(this.formEvents.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly imageUrl = computed(() => {
    if (this.pendingRemoval()) return null;
    return this.pendingImage()?.previewUrl ?? this.section()?.imageUrl ?? null;
  });
  protected readonly imageChanged = computed(() => !!this.pendingImage() || this.pendingRemoval());
  protected readonly hasChanges = computed(() => this.formDirty() || this.imageChanged());

  /** Visible errors (a touched required field left empty, or an invalid link). */
  protected readonly errors = toSignal(this.formEvents.pipe(map(() => this.visibleErrors())), {
    initialValue: this.visibleErrors(),
  });

  /** Status next to the title. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.section()?.updatedAt ? { label: 'Published', tone: 'positive' } : { label: 'Default', tone: 'neutral' };
  });

  constructor() {
    if (!this.canEdit) this.form.disable();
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
      this.blurred.next(); // refresh the visible errors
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
        this.errorMessage.set(`The text was published, but the image wasn't: ${imageError.message}`);
        return;
      }
      this.setPendingImage(null);
      this.pendingRemoval.set(false);
      this.snackBar.open('Changes published to the site', 'OK', { duration: 3000 });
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
        ? 'Link is required'
        : c.ctaHref.touched && c.ctaHref.hasError('unsafeHref')
          ? 'Must start with #, /, http(s)://, mailto: or tel:'
          : null,
    };
  }

  private setPendingImage(file: File | null): void {
    const previous = this.pendingImage();
    if (previous) URL.revokeObjectURL(previous.previewUrl);
    this.pendingImage.set(file ? { file, previewUrl: URL.createObjectURL(file) } : null);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

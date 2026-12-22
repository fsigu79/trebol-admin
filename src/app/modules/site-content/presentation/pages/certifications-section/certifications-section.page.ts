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
import { Subject, merge } from 'rxjs';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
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

/** Home › Certifications: title, intro, button, background image and the list of certifications. */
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
  host: { '(focusout)': 'blurred.next()' },
  templateUrl: './certifications-section.page.html',
})
export class CertificationsSectionPage implements OnInit {
  private readonly getSection = inject(GetCertificationsSectionUseCase);
  private readonly saveSection = inject(SaveCertificationsSectionUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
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

  /** Live form values, for the preview. */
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
  protected readonly canAddItem = computed(() => this.draft().items.length < MAX_CERTIFICATIONS);

  /** Visible errors (touched empty required field, or invalid link), including each item's. */
  protected readonly errors = toSignal(this.formEvents.pipe(map(() => this.visibleErrors())), {
    initialValue: this.visibleErrors(),
  });

  /** Status next to the title. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.section()?.updatedAt ? { label: 'Published', tone: 'positive' } : { label: 'Default', tone: 'neutral' };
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
          title: value.title,
          intro: value.intro,
          cta: { label: value.ctaLabel, href: value.ctaHref },
          items: value.items.map((item) => ({ name: item.name, text: item.text })),
        },
        image,
      });
      this.applySaved(section);
      if (imageError) {
        this.errorMessage.set(`The content was published, but the image wasn't: ${imageError.message}`);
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
    if (!this.canEdit) this.form.disable();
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
        ? 'The link is required'
        : c.ctaHref.touched && c.ctaHref.hasError('unsafeHref')
          ? 'Must start with #, /, http(s)://, mailto: or tel:'
          : null,
      // By index; one may be missing while the list changes.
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
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

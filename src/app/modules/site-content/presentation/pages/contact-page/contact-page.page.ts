import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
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
import { Subject, merge } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { GetContactPageUseCase, SaveContactPageUseCase } from '../../../application/use-cases/contact-page.use-cases';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import {
  CONTACT_LIMITS,
  ContactPage,
  MAX_SALES_PEOPLE,
  SalesPerson,
  isValidEmail,
  isValidWhatsapp,
} from '../../../domain/models/contact-page';
import { SITE_IMAGE_RULES, assertValidSiteImage } from '../../../domain/models/site-rules';

type PersonControls = {
  id: FormControl<string | null>;
  name: FormControl<string>;
  role: FormControl<string>;
  whatsapp: FormControl<string>;
  email: FormControl<string>;
};

/** Image of the banner or of a person: what is published and what is pending. */
interface ImageState {
  savedUrl: string | null;
  pending: { file: File; previewUrl: string } | null;
  remove: boolean;
}

const emptyImage = (savedUrl: string | null = null): ImageState => ({ savedUrl, pending: null, remove: false });
const shownUrl = (s: ImageState) => (s.remove ? null : (s.pending?.previewUrl ?? s.savedUrl));
const changed = (s: ImageState) => !!s.pending || s.remove;
const toChange = (s: ImageState): ImageChange =>
  s.pending ? { kind: 'replace', file: s.pending.file } : s.remove ? { kind: 'remove' } : { kind: 'keep' };

function whatsapp(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isValidWhatsapp(control.value) ? null : { whatsapp: true };
}
function email(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isValidEmail(control.value) ? null : { email: true };
}

/** Contact Us: banner (texts and image), the sales team (with photos) and the team's hours. */
@Component({
  selector: 'app-contact-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact-page.page.html',
})
export class ContactPagePage implements OnInit {
  private readonly getPage = inject(GetContactPageUseCase);
  private readonly savePage = inject(SaveContactPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-contact.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-contact.update');
  protected readonly limits = CONTACT_LIMITS;
  protected readonly max = MAX_SALES_PEOPLE;
  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected readonly page = signal<ContactPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly banner = signal<ImageState>(emptyImage());
  /** One per person, in the same order as the form's list. */
  protected readonly photos = signal<ImageState[]>([]);

  protected readonly form = this.fb.group({
    bannerTitle: ['', [Validators.required, Validators.maxLength(CONTACT_LIMITS.bannerTitle)]],
    bannerSubtitle: ['', [Validators.maxLength(CONTACT_LIMITS.bannerSubtitle)]],
    teamTitle: ['', [Validators.required, Validators.maxLength(CONTACT_LIMITS.teamTitle)]],
    teamSubtitle: ['', [Validators.maxLength(CONTACT_LIMITS.teamSubtitle)]],
    hoursLabel: ['', [Validators.maxLength(CONTACT_LIMITS.hoursLabel)]],
    hoursText: ['', [Validators.maxLength(CONTACT_LIMITS.hoursText)]],
    people: this.fb.array<FormGroup<PersonControls>>([]),
  });

  protected get people() {
    return this.form.controls.people;
  }

  /** Live form values, for the preview. */
  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly bannerUrl = computed(() => shownUrl(this.banner()));
  protected readonly bannerChanged = computed(() => changed(this.banner()));
  protected readonly photoUrls = computed(() => this.photos().map(shownUrl));
  protected readonly photoChanged = computed(() => this.photos().map(changed));
  protected readonly imagesChanged = computed(() => this.bannerChanged() || this.photoChanged().some(Boolean));
  protected readonly hasChanges = computed(() => this.formDirty() || this.imagesChanged());
  protected readonly canAddPerson = computed(() => this.draft().people.length < MAX_SALES_PEOPLE);

  /** Visible errors (touched empty required field, or invalid WhatsApp/email), including each person's. */
  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  protected readonly errors = toSignal(merge(this.form.events, this.blurred).pipe(map(() => this.visibleErrors())), {
    initialValue: this.visibleErrors(),
  });

  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.page()?.updatedAt ? { label: 'Published', tone: 'positive' } : { label: 'Default', tone: 'neutral' };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokeAll());
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.applySaved(await this.getPage.execute());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected addPerson(): void {
    if (this.people.length >= MAX_SALES_PEOPLE) return;
    this.people.push(this.personGroup({ id: null, name: '', role: '', whatsapp: '', email: '' }));
    this.photos.update((list) => [...list, emptyImage()]);
    this.form.markAsDirty();
  }

  protected removePerson(index: number): void {
    if (this.people.length <= 1) return;
    this.people.removeAt(index);
    this.photos.update((list) => {
      const pending = list[index]?.pending;
      if (pending) URL.revokeObjectURL(pending.previewUrl);
      return list.filter((_, i) => i !== index);
    });
    this.form.markAsDirty();
  }

  protected movePerson(from: number, to: number): void {
    if (to < 0 || to >= this.people.length) return;
    const control = this.people.at(from);
    this.people.removeAt(from, { emitEvent: false });
    this.people.insert(to, control);
    this.photos.update((list) => {
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    this.form.markAsDirty();
  }

  protected onBannerSelected(event: Event): void {
    const file = this.pickImage(event);
    if (file) this.banner.update((s) => this.withPending(s, file));
  }

  protected onRemoveBanner(): void {
    this.banner.update((s) => this.withRemoval(s));
  }

  protected onPhotoSelected(index: number, event: Event): void {
    const file = this.pickImage(event);
    if (file) this.photos.update((list) => list.map((s, i) => (i === index ? this.withPending(s, file) : s)));
  }

  protected onRemovePhoto(index: number): void {
    this.photos.update((list) => list.map((s, i) => (i === index ? this.withRemoval(s) : s)));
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
      const v = this.form.getRawValue();
      const { page, imageErrors } = await this.savePage.execute({
        content: {
          banner: { title: v.bannerTitle, subtitle: v.bannerSubtitle },
          team: {
            title: v.teamTitle,
            subtitle: v.teamSubtitle,
            people: v.people.map((p) => ({ id: p.id, name: p.name, role: p.role, whatsapp: p.whatsapp, email: p.email })),
          },
          hours: { label: v.hoursLabel, text: v.hoursText },
        },
        banner: toChange(this.banner()),
        photos: this.photos().map(toChange),
      });
      this.applySaved(page);
      if (imageErrors.length) {
        this.errorMessage.set(`The content was published, but some images weren't. ${imageErrors.join(' · ')}`);
        return;
      }
      this.snackBar.open('Changes published to the site', 'OK', { duration: 3000 });
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    const page = this.page();
    if (page) this.applySaved(page);
    this.errorMessage.set(null);
  }

  /** Loads what is published and drops whatever was pending. */
  private applySaved(page: ContactPage): void {
    this.revokeAll();
    this.page.set(page);
    this.banner.set(emptyImage(page.banner.imageUrl));
    this.photos.set(page.team.people.map((p) => emptyImage(p.photoUrl)));
    this.people.clear({ emitEvent: false });
    for (const person of page.team.people) this.people.push(this.personGroup(person), { emitEvent: false });
    this.form.reset({
      bannerTitle: page.banner.title,
      bannerSubtitle: page.banner.subtitle,
      teamTitle: page.team.title,
      teamSubtitle: page.team.subtitle,
      hoursLabel: page.hours.label,
      hoursText: page.hours.text,
      people: page.team.people.map(({ id, name, role, whatsapp, email }) => ({ id, name, role, whatsapp, email })),
    });
    if (!this.canEdit) this.form.disable();
  }

  private personGroup(person: Omit<SalesPerson, 'id' | 'photoUrl'> & { id: string | null }): FormGroup<PersonControls> {
    return this.fb.group({
      id: this.fb.control<string | null>(person.id),
      name: [person.name, [Validators.required, Validators.maxLength(CONTACT_LIMITS.name)]],
      role: [person.role, [Validators.required, Validators.maxLength(CONTACT_LIMITS.role)]],
      whatsapp: [person.whatsapp, [Validators.required, Validators.maxLength(CONTACT_LIMITS.whatsapp), whatsapp]],
      email: [person.email, [Validators.required, Validators.maxLength(CONTACT_LIMITS.email), email]],
    });
  }

  private pickImage(event: Event): File | null {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return null;
    try {
      assertValidSiteImage(file);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return null;
    }
    this.errorMessage.set(null);
    return file;
  }

  private withPending(state: ImageState, file: File): ImageState {
    if (state.pending) URL.revokeObjectURL(state.pending.previewUrl);
    return { ...state, pending: { file, previewUrl: URL.createObjectURL(file) }, remove: false };
  }

  private withRemoval(state: ImageState): ImageState {
    if (state.pending) URL.revokeObjectURL(state.pending.previewUrl);
    return { ...state, pending: null, remove: !!state.savedUrl };
  }

  private revokeAll(): void {
    for (const s of [this.banner(), ...this.photos()]) {
      if (s.pending) URL.revokeObjectURL(s.pending.previewUrl);
    }
  }

  private visibleErrors() {
    const c = this.form.controls;
    const missing = (control: AbstractControl) => control.touched && control.hasError('required');
    return {
      bannerTitle: missing(c.bannerTitle),
      teamTitle: missing(c.teamTitle),
      // By index; one may be missing while the list changes.
      people: c.people.controls.map((p) => ({
        name: missing(p.controls.name),
        role: missing(p.controls.role),
        whatsapp: missing(p.controls.whatsapp)
          ? 'WhatsApp is required'
          : p.controls.whatsapp.touched && p.controls.whatsapp.hasError('whatsapp')
            ? 'At least 7 digits; only +, spaces, - and ( )'
            : null,
        email: missing(p.controls.email)
          ? 'Email is required'
          : p.controls.email.touched && p.controls.email.hasError('email')
            ? 'Not a valid email'
            : null,
      })) as ({ name: boolean; role: boolean; whatsapp: string | null; email: string | null } | undefined)[],
    };
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import { GetHowToBuyPageUseCase, SaveHowToBuyPageUseCase } from '../../../application/use-cases/how-to-buy-page.use-cases';
import { HOW_TO_BUY_LIMITS, HOW_TO_BUY_STEP_ICONS, HowToBuyPage, HowToBuyStepIcon } from '../../../domain/models/how-to-buy-page';
import { assertValidSiteImage } from '../../../domain/models/site-rules';
import { ImagePicker } from '../../components/image-picker/image-picker';

/** The banner image: what is published and what is pending. */
interface ImageState {
  savedUrl: string | null;
  pending: { file: File; previewUrl: string } | null;
  remove: boolean;
}

/** What each path is about, shown under its title (the paths themselves are fixed). */
const PATH_HINTS = ['For buyers who already import flowers from Ecuador.', 'For buyers who have never imported before.'];

/** How to Buy: every text of the page, the steps of both paths and the banner image. */
@Component({
  selector: 'app-how-to-buy-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent, ImagePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './how-to-buy-page.page.html',
})
export class HowToBuyPagePage implements OnInit {
  private readonly getPage = inject(GetHowToBuyPageUseCase);
  private readonly savePage = inject(SaveHowToBuyPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-how-to-buy.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-how-to-buy.update');
  protected readonly limits = HOW_TO_BUY_LIMITS;
  protected readonly icons = HOW_TO_BUY_STEP_ICONS;
  protected readonly pathHints = PATH_HINTS;
  protected readonly page = signal<HowToBuyPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly banner = signal<ImageState>({ savedUrl: null, pending: null, remove: false });

  private readonly L = HOW_TO_BUY_LIMITS;
  protected readonly form = this.fb.group({
    bannerTitle: ['', [Validators.required, Validators.maxLength(this.L.bannerTitle)]],
    bannerSubtitle: ['', Validators.maxLength(this.L.bannerSubtitle)],
    paths: this.fb.array<FormGroup>([]),
    freightTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    freightText: ['', [Validators.required, Validators.maxLength(this.L.text)]],
    faqBefore: ['', Validators.maxLength(this.L.short)],
    faqLabel: ['', [Validators.required, Validators.maxLength(this.L.label)]],
    closingTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    closingText: ['', Validators.maxLength(this.L.text)],
  });

  protected get paths(): FormArray<FormGroup> {
    return this.form.controls.paths;
  }

  protected steps(path: number): FormArray<FormGroup> {
    return this.paths.at(path).controls['steps'] as FormArray<FormGroup>;
  }

  private readonly draft = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  /** Steps of each path, for the counters and the add/remove limits. */
  protected readonly stepCounts = computed(() => this.draft().paths.map((p) => (p['steps'] as unknown[]).length));
  protected readonly bannerUrl = computed(() => {
    const s = this.banner();
    return s.remove ? null : (s.pending?.previewUrl ?? s.savedUrl);
  });
  protected readonly bannerChanged = computed(() => !!this.banner().pending || this.banner().remove);
  protected readonly hasChanges = computed(() => this.formDirty() || this.bannerChanged());

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  /** Fields with a visible error (touched and invalid), by control path ("paths.0.steps.1.title"). */
  protected readonly invalid = toSignal(merge(this.form.events, this.blurred).pipe(map(() => this.visibleErrors())), {
    initialValue: new Set<string>(),
  });

  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.page()?.updatedAt ? { label: 'Published', tone: 'positive' } : { label: 'Default', tone: 'neutral' };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokePreview());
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

  protected addStep(path: number): void {
    const steps = this.steps(path);
    if (steps.length >= this.L.maxSteps) return;
    steps.push(this.stepGroup('list-dashes', '', ''));
    this.form.markAsDirty();
  }

  protected removeStep(path: number, index: number): void {
    const steps = this.steps(path);
    if (steps.length <= 1) return;
    steps.removeAt(index);
    this.form.markAsDirty();
  }

  protected moveStep(path: number, from: number, to: number): void {
    const steps = this.steps(path);
    if (to < 0 || to >= steps.length) return;
    const control = steps.at(from);
    steps.removeAt(from, { emitEvent: false });
    steps.insert(to, control);
    this.form.markAsDirty();
  }

  protected pickBanner(file: File): void {
    try {
      assertValidSiteImage(file);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return;
    }
    this.errorMessage.set(null);
    this.revokePreview();
    this.banner.update((s) => ({ ...s, pending: { file, previewUrl: URL.createObjectURL(file) }, remove: false }));
  }

  protected removeBanner(): void {
    this.revokePreview();
    this.banner.update((s) => ({ ...s, pending: null, remove: !!s.savedUrl }));
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      this.errorMessage.set('Some fields are missing or invalid: they are marked in red.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    try {
      const v = this.form.getRawValue();
      const b = this.banner();
      const banner: ImageChange = b.pending ? { kind: 'replace', file: b.pending.file } : b.remove ? { kind: 'remove' } : { kind: 'keep' };
      const { page, imageError } = await this.savePage.execute({
        content: {
          banner: { title: v.bannerTitle, subtitle: v.bannerSubtitle },
          paths: v.paths.map((p) => ({
            title: p['title'] as string,
            steps: (p['steps'] as { icon: string; title: string; text: string }[]).map((s) => ({
              icon: s.icon as HowToBuyStepIcon,
              title: s.title,
              text: s.text,
            })),
          })),
          freight: { title: v.freightTitle, text: v.freightText, faqBefore: v.faqBefore, faqLabel: v.faqLabel },
          closing: { title: v.closingTitle, text: v.closingText },
        },
        banner,
      });
      this.applySaved(page);
      if (imageError) {
        this.errorMessage.set(`The texts were published, but the banner wasn't. ${imageError}`);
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
  private applySaved(page: HowToBuyPage): void {
    this.revokePreview();
    this.page.set(page);
    this.banner.set({ savedUrl: page.bannerImageUrl, pending: null, remove: false });

    this.paths.clear({ emitEvent: false });
    for (const path of page.paths) {
      this.paths.push(
        this.fb.group({
          title: [path.title, [Validators.required, Validators.maxLength(this.L.title)]],
          steps: this.fb.array<FormGroup>(path.steps.map((s) => this.stepGroup(s.icon, s.title, s.text))),
        }),
        { emitEvent: false },
      );
    }
    this.form.reset({
      bannerTitle: page.banner.title,
      bannerSubtitle: page.banner.subtitle,
      paths: page.paths,
      freightTitle: page.freight.title,
      freightText: page.freight.text,
      faqBefore: page.freight.faqBefore,
      faqLabel: page.freight.faqLabel,
      closingTitle: page.closing.title,
      closingText: page.closing.text,
    });
    if (!this.canEdit) this.form.disable();
  }

  private stepGroup(icon: HowToBuyStepIcon, title: string, text: string): FormGroup {
    return this.fb.group({
      icon: [icon as string, Validators.required],
      title: [title, [Validators.required, Validators.maxLength(this.L.title)]],
      text: [text, [Validators.required, Validators.maxLength(this.L.short)]],
    });
  }

  private revokePreview(): void {
    const pending = this.banner().pending;
    if (pending) URL.revokeObjectURL(pending.previewUrl);
  }

  /** Paths of touched controls with an error, e.g. "freightTitle" or "paths.1.steps.0.text". */
  private visibleErrors(): Set<string> {
    const out = new Set<string>();
    const walk = (control: AbstractControl, path: string) => {
      if (control instanceof FormGroup || control instanceof FormArray) {
        for (const [key, child] of Object.entries(control.controls)) walk(child, path ? `${path}.${key}` : key);
      } else if (control.touched && control.invalid) {
        out.add(path);
      }
    };
    walk(this.form, '');
    return out;
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

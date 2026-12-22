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
import { GetFaqPageUseCase, SaveFaqPageUseCase } from '../../../application/use-cases/faq-page.use-cases';
import { FAQ_LIMITS, FaqPage, faqTextKey } from '../../../domain/models/faq-page';
import { assertValidSiteImage } from '../../../domain/models/site-rules';
import { ImagePicker } from '../../components/image-picker/image-picker';

/** The banner image: what is published and what is pending. */
interface ImageState {
  savedUrl: string | null;
  pending: { file: File; previewUrl: string } | null;
  remove: boolean;
}

/** FAQ: banner, the sections with their questions and answers, and the closing box. */
@Component({
  selector: 'app-faq-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent, ImagePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './faq-page.page.html',
})
export class FaqPagePage implements OnInit {
  private readonly getPage = inject(GetFaqPageUseCase);
  private readonly savePage = inject(SaveFaqPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-faq.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-faq.update');
  protected readonly limits = FAQ_LIMITS;
  protected readonly page = signal<FaqPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly banner = signal<ImageState>({ savedUrl: null, pending: null, remove: false });
  /** Collapsed sections, by their form group (so it follows a section when it moves). */
  protected readonly collapsed = signal(new Set<AbstractControl>());

  private readonly L = FAQ_LIMITS;
  protected readonly form = this.fb.group({
    bannerTitle: ['', [Validators.required, Validators.maxLength(this.L.bannerTitle)]],
    bannerSubtitle: ['', Validators.maxLength(this.L.bannerSubtitle)],
    sections: this.fb.array<FormGroup>([]),
    closingTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    closingText: ['', Validators.maxLength(this.L.text)],
    ctaLabel: ['', [Validators.required, Validators.maxLength(this.L.label)]],
  });

  protected get sections(): FormArray<FormGroup> {
    return this.form.controls.sections;
  }

  protected items(section: number): FormArray<FormGroup> {
    return this.sections.at(section).controls['items'] as FormArray<FormGroup>;
  }

  private readonly draft = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  /** Questions per section, for the counters and the add/remove limits. */
  protected readonly questionCounts = computed(() => this.draft().sections.map((s) => (s['items'] as unknown[]).length));
  protected readonly totalQuestions = computed(() => this.questionCounts().reduce((a, b) => a + b, 0));

  /** Titles and questions that repeat ("sections.0.title", "sections.1.items.2.question"): the site needs them unique. */
  protected readonly repeated = computed(() => {
    const byKey = new Map<string, string[]>();
    const note = (text: string, path: string) => {
      const key = faqTextKey(text);
      if (key) byKey.set(key, [...(byKey.get(key) ?? []), path]);
    };
    this.draft().sections.forEach((s, i) => {
      note(s['title'] as string, `sections.${i}.title`);
      (s['items'] as { question: string }[]).forEach((item, j) => note(item.question, `sections.${i}.items.${j}.question`));
    });
    return new Set([...byKey.values()].filter((paths) => paths.length > 1).flat());
  });

  protected readonly bannerUrl = computed(() => {
    const s = this.banner();
    return s.remove ? null : (s.pending?.previewUrl ?? s.savedUrl);
  });
  protected readonly bannerChanged = computed(() => !!this.banner().pending || this.banner().remove);
  protected readonly hasChanges = computed(() => this.formDirty() || this.bannerChanged());

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  /** Fields with a visible error (touched and invalid), by control path ("sections.0.items.1.answer"). */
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

  protected isCollapsed(section: AbstractControl): boolean {
    return this.collapsed().has(section);
  }

  protected toggleSection(section: AbstractControl): void {
    this.collapsed.update((set) => {
      const next = new Set(set);
      if (!next.delete(section)) next.add(section);
      return next;
    });
  }

  protected addSection(): void {
    if (this.sections.length >= this.L.maxSections) return;
    this.sections.push(this.sectionGroup('', [{ question: '', answer: '' }]));
    this.form.markAsDirty();
  }

  protected removeSection(index: number): void {
    if (this.sections.length <= 1) return;
    this.sections.removeAt(index);
    this.form.markAsDirty();
  }

  protected moveSection(from: number, to: number): void {
    this.move(this.sections, from, to);
  }

  protected addQuestion(section: number): void {
    const items = this.items(section);
    if (items.length >= this.L.maxQuestions) return;
    items.push(this.itemGroup('', ''));
    this.form.markAsDirty();
  }

  protected removeQuestion(section: number, index: number): void {
    const items = this.items(section);
    if (items.length <= 1) return;
    items.removeAt(index);
    this.form.markAsDirty();
  }

  protected moveQuestion(section: number, from: number, to: number): void {
    this.move(this.items(section), from, to);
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
    if (this.form.invalid || this.repeated().size) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      this.collapsed.set(new Set()); // show every error
      this.errorMessage.set(
        this.form.invalid
          ? 'Some fields are missing or invalid: they are marked in red.'
          : 'Some section titles or questions are repeated: they are marked in red. Each one must be unique.',
      );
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
          sections: v.sections.map((s) => ({
            title: s['title'] as string,
            items: (s['items'] as { question: string; answer: string }[]).map((i) => ({ question: i.question, answer: i.answer })),
          })),
          closing: { title: v.closingTitle, text: v.closingText, ctaLabel: v.ctaLabel },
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

  private move(list: FormArray<FormGroup>, from: number, to: number): void {
    if (to < 0 || to >= list.length) return;
    const control = list.at(from);
    list.removeAt(from, { emitEvent: false });
    list.insert(to, control);
    this.form.markAsDirty();
  }

  /** Loads what is published and drops whatever was pending. */
  private applySaved(page: FaqPage): void {
    this.revokePreview();
    this.page.set(page);
    this.banner.set({ savedUrl: page.bannerImageUrl, pending: null, remove: false });
    this.collapsed.set(new Set());

    this.sections.clear({ emitEvent: false });
    for (const section of page.sections) this.sections.push(this.sectionGroup(section.title, section.items), { emitEvent: false });
    this.form.reset({
      bannerTitle: page.banner.title,
      bannerSubtitle: page.banner.subtitle,
      sections: page.sections,
      closingTitle: page.closing.title,
      closingText: page.closing.text,
      ctaLabel: page.closing.ctaLabel,
    });
    if (!this.canEdit) this.form.disable();
  }

  private sectionGroup(title: string, items: { question: string; answer: string }[]): FormGroup {
    return this.fb.group({
      title: [title, [Validators.required, Validators.maxLength(this.L.title)]],
      items: this.fb.array<FormGroup>(items.map((i) => this.itemGroup(i.question, i.answer))),
    });
  }

  private itemGroup(question: string, answer: string): FormGroup {
    return this.fb.group({
      question: [question, [Validators.required, Validators.maxLength(this.L.question)]],
      answer: [answer, [Validators.required, Validators.maxLength(this.L.answer)]],
    });
  }

  private revokePreview(): void {
    const pending = this.banner().pending;
    if (pending) URL.revokeObjectURL(pending.previewUrl);
  }

  /** Paths of touched controls with an error, e.g. "closingTitle" or "sections.1.items.0.answer". */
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

import { DatePipe, NgTemplateOutlet } from '@angular/common';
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
import { GetQualityPageUseCase, SaveQualityPageUseCase } from '../../../application/use-cases/quality-page.use-cases';
import {
  QUALITY_IMAGE_SLOTS,
  QUALITY_LIMITS,
  QUALITY_STEP_ICONS,
  QualityImageSlot,
  QualityPage,
  QualityStepIcon,
} from '../../../domain/models/quality-page';
import { assertValidSiteImage } from '../../../domain/models/site-rules';
import { ImagePicker } from '../../components/image-picker/image-picker';

/** An image: what is published and what is pending. */
interface ImageState {
  savedUrl: string | null;
  pending: { file: File; previewUrl: string } | null;
  remove: boolean;
}

const emptyImage = (savedUrl: string | null = null): ImageState => ({ savedUrl, pending: null, remove: false });
const shownUrl = (s: ImageState) => (s.remove ? null : (s.pending?.previewUrl ?? s.savedUrl));
const isChanged = (s: ImageState) => !!s.pending || s.remove;
const toChange = (s: ImageState): ImageChange =>
  s.pending ? { kind: 'replace', file: s.pending.file } : s.remove ? { kind: 'remove' } : { kind: 'keep' };

/** The lists the user can grow and reorder (certifications are always 2). */
type ListName = 'rows' | 'dailyItems' | 'steps' | 'measures' | 'points';

/** Quality: every text of "Our Quality Standards" and its three images (banner, daily control, traceability). */
@Component({
  selector: 'app-quality-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, NgTemplateOutlet, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent, ImagePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quality-page.page.html',
})
export class QualityPagePage implements OnInit {
  private readonly getPage = inject(GetQualityPageUseCase);
  private readonly savePage = inject(SaveQualityPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-quality.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-quality.update');
  protected readonly limits = QUALITY_LIMITS;
  protected readonly icons = QUALITY_STEP_ICONS;
  protected readonly page = signal<QualityPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly images = signal<Record<QualityImageSlot, ImageState>>(this.emptyImages());

  private readonly L = QUALITY_LIMITS;
  protected readonly form = this.fb.group({
    bannerTitle: ['', [Validators.required, Validators.maxLength(this.L.bannerTitle)]],
    bannerSubtitle: ['', Validators.maxLength(this.L.bannerSubtitle)],
    gradingTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    gradingIntro: ['', Validators.maxLength(this.L.text)],
    header0: ['', [Validators.required, Validators.maxLength(this.L.header)]],
    header1: ['', [Validators.required, Validators.maxLength(this.L.header)]],
    rows: this.fb.array<FormGroup>([]),
    gradingNote: ['', Validators.maxLength(this.L.text)],
    dailyItems: this.fb.array<FormGroup>([]),
    dailyAlt: ['', Validators.maxLength(this.L.alt)],
    pathTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    pathText: ['', Validators.maxLength(this.L.text)],
    steps: this.fb.array<FormGroup>([]),
    coldTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    coldText: ['', Validators.maxLength(this.L.text)],
    measures: this.fb.array<FormGroup>([]),
    traceTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    traceIntro: ['', Validators.maxLength(this.L.text)],
    points: this.fb.array<FormGroup>([]),
    traceOutro: ['', Validators.maxLength(this.L.text)],
    traceAlt: ['', Validators.maxLength(this.L.alt)],
    certTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    certifications: this.fb.array<FormGroup>([]),
    affBefore: ['', Validators.maxLength(this.L.short)],
    affName: ['', Validators.maxLength(this.L.header)],
    affAfter: ['', Validators.maxLength(this.L.short)],
    closingTitle: ['', [Validators.required, Validators.maxLength(this.L.title)]],
    closingText: ['', Validators.maxLength(this.L.text)],
  });

  protected readonly maxOf: Record<ListName, number> = {
    rows: QUALITY_LIMITS.maxGradingRows,
    dailyItems: QUALITY_LIMITS.maxDailyItems,
    steps: QUALITY_LIMITS.maxSteps,
    measures: QUALITY_LIMITS.maxMeasures,
    points: QUALITY_LIMITS.maxPoints,
  };

  protected list(name: ListName | 'certifications'): FormArray<FormGroup> {
    return this.form.controls[name];
  }

  private readonly draft = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly counts = computed(() => {
    const d = this.draft();
    return { rows: d.rows.length, dailyItems: d.dailyItems.length, steps: d.steps.length, measures: d.measures.length, points: d.points.length };
  });
  protected readonly imageUrls = computed(() => {
    const all = this.images();
    return Object.fromEntries(QUALITY_IMAGE_SLOTS.map((s) => [s, shownUrl(all[s])])) as Record<QualityImageSlot, string | null>;
  });
  protected readonly imageChanged = computed(() => {
    const all = this.images();
    return Object.fromEntries(QUALITY_IMAGE_SLOTS.map((s) => [s, isChanged(all[s])])) as Record<QualityImageSlot, boolean>;
  });
  protected readonly hasChanges = computed(() => this.formDirty() || Object.values(this.imageChanged()).some(Boolean));

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  /** Fields with a visible error (touched and invalid), by control path ("rows.0.parameter"). */
  protected readonly invalid = toSignal(merge(this.form.events, this.blurred).pipe(map(() => this.visibleErrors())), {
    initialValue: new Set<string>(),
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

  protected add(name: ListName): void {
    const list = this.list(name);
    if (list.length >= this.maxOf[name]) return;
    if (name === 'rows') list.push(this.rowGroup('', ''));
    if (name === 'dailyItems') list.push(this.textGroup('', ''));
    if (name === 'steps') list.push(this.stepGroup('scissors', '', ''));
    if (name === 'measures' || name === 'points') list.push(this.lineGroup(''));
    this.form.markAsDirty();
  }

  protected remove(name: ListName, index: number): void {
    const list = this.list(name);
    if (list.length <= 1) return;
    list.removeAt(index);
    this.form.markAsDirty();
  }

  protected move(name: ListName, from: number, to: number): void {
    const list = this.list(name);
    if (to < 0 || to >= list.length) return;
    const control = list.at(from);
    list.removeAt(from, { emitEvent: false });
    list.insert(to, control);
    this.form.markAsDirty();
  }

  protected pickImage(slot: QualityImageSlot, file: File): void {
    try {
      assertValidSiteImage(file);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return;
    }
    this.errorMessage.set(null);
    this.images.update((all) => {
      const s = all[slot];
      if (s.pending) URL.revokeObjectURL(s.pending.previewUrl);
      return { ...all, [slot]: { ...s, pending: { file, previewUrl: URL.createObjectURL(file) }, remove: false } };
    });
  }

  protected removeImage(slot: QualityImageSlot): void {
    this.images.update((all) => {
      const s = all[slot];
      if (s.pending) URL.revokeObjectURL(s.pending.previewUrl);
      return { ...all, [slot]: { ...s, pending: null, remove: !!s.savedUrl } };
    });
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
      const all = this.images();
      const { page, imageErrors } = await this.savePage.execute({
        content: {
          banner: { title: v.bannerTitle, subtitle: v.bannerSubtitle },
          grading: {
            title: v.gradingTitle,
            intro: v.gradingIntro,
            headers: [v.header0, v.header1],
            rows: v.rows.map((r) => ({ parameter: r['parameter'], standard: r['standard'] })),
            note: v.gradingNote,
          },
          dailyControl: { items: v.dailyItems.map((i) => ({ title: i['title'], text: i['text'] })), imageAlt: v.dailyAlt },
          path: {
            title: v.pathTitle,
            text: v.pathText,
            steps: v.steps.map((s) => ({ icon: s['icon'] as QualityStepIcon, title: s['title'], text: s['text'] })),
          },
          coldChain: { title: v.coldTitle, text: v.coldText, measures: v.measures.map((m) => m['value']) },
          traceability: {
            title: v.traceTitle,
            intro: v.traceIntro,
            points: v.points.map((p) => p['value']),
            outro: v.traceOutro,
            imageAlt: v.traceAlt,
          },
          certifications: {
            title: v.certTitle,
            items: v.certifications.map((c) => ({ name: c['name'], text: c['text'] })),
            affiliation: { before: v.affBefore, name: v.affName, after: v.affAfter },
          },
          closing: { title: v.closingTitle, text: v.closingText },
        },
        images: Object.fromEntries(QUALITY_IMAGE_SLOTS.map((s) => [s, toChange(all[s])])) as Record<QualityImageSlot, ImageChange>,
      });
      this.applySaved(page);
      if (imageErrors.length) {
        this.errorMessage.set(`The texts were published, but some images weren't. ${imageErrors.join(' · ')}`);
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
  private applySaved(page: QualityPage): void {
    this.revokeAll();
    this.page.set(page);
    this.images.set(Object.fromEntries(QUALITY_IMAGE_SLOTS.map((s) => [s, emptyImage(page.images[s])])) as Record<QualityImageSlot, ImageState>);

    const fill = (name: ListName | 'certifications', groups: FormGroup[]) => {
      const list = this.list(name);
      list.clear({ emitEvent: false });
      for (const g of groups) list.push(g, { emitEvent: false });
    };
    fill('rows', page.grading.rows.map((r) => this.rowGroup(r.parameter, r.standard)));
    fill('dailyItems', page.dailyControl.items.map((i) => this.textGroup(i.title, i.text)));
    fill('steps', page.path.steps.map((s) => this.stepGroup(s.icon, s.title, s.text)));
    fill('measures', page.coldChain.measures.map((m) => this.lineGroup(m)));
    fill('points', page.traceability.points.map((p) => this.lineGroup(p)));
    fill('certifications', page.certifications.items.map((c) => this.certGroup(c.name, c.text)));

    this.form.reset({
      bannerTitle: page.banner.title,
      bannerSubtitle: page.banner.subtitle,
      gradingTitle: page.grading.title,
      gradingIntro: page.grading.intro,
      header0: page.grading.headers[0],
      header1: page.grading.headers[1],
      rows: page.grading.rows,
      gradingNote: page.grading.note,
      dailyItems: page.dailyControl.items,
      dailyAlt: page.dailyControl.imageAlt,
      pathTitle: page.path.title,
      pathText: page.path.text,
      steps: page.path.steps,
      coldTitle: page.coldChain.title,
      coldText: page.coldChain.text,
      measures: page.coldChain.measures.map((value) => ({ value })),
      traceTitle: page.traceability.title,
      traceIntro: page.traceability.intro,
      points: page.traceability.points.map((value) => ({ value })),
      traceOutro: page.traceability.outro,
      traceAlt: page.traceability.imageAlt,
      certTitle: page.certifications.title,
      certifications: page.certifications.items,
      affBefore: page.certifications.affiliation.before,
      affName: page.certifications.affiliation.name,
      affAfter: page.certifications.affiliation.after,
      closingTitle: page.closing.title,
      closingText: page.closing.text,
    });
    if (!this.canEdit) this.form.disable();
  }

  private rowGroup(parameter: string, standard: string): FormGroup {
    return this.fb.group({
      parameter: [parameter, [Validators.required, Validators.maxLength(this.L.cell)]],
      standard: [standard, [Validators.required, Validators.maxLength(this.L.cell)]],
    });
  }

  private textGroup(title: string, text: string): FormGroup {
    return this.fb.group({
      title: [title, [Validators.required, Validators.maxLength(this.L.title)]],
      text: [text, [Validators.required, Validators.maxLength(this.L.text)]],
    });
  }

  private stepGroup(icon: QualityStepIcon, title: string, text: string): FormGroup {
    return this.fb.group({
      icon: [icon as string, Validators.required],
      title: [title, [Validators.required, Validators.maxLength(this.L.title)]],
      text: [text, [Validators.required, Validators.maxLength(this.L.text)]],
    });
  }

  private lineGroup(value: string): FormGroup {
    return this.fb.group({ value: [value, [Validators.required, Validators.maxLength(this.L.short)]] });
  }

  private certGroup(name: string, text: string): FormGroup {
    return this.fb.group({
      name: [name, [Validators.required, Validators.maxLength(this.L.header)]],
      text: [text, [Validators.required, Validators.maxLength(this.L.text)]],
    });
  }

  private emptyImages(): Record<QualityImageSlot, ImageState> {
    return Object.fromEntries(QUALITY_IMAGE_SLOTS.map((s) => [s, emptyImage()])) as Record<QualityImageSlot, ImageState>;
  }

  private revokeAll(): void {
    for (const s of Object.values(this.images())) {
      if (s.pending) URL.revokeObjectURL(s.pending.previewUrl);
    }
  }

  /** Paths of touched controls with an error, e.g. "gradingTitle" or "measures.1.value". */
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

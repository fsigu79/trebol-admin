import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { Subject, merge } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { GetFarmPageUseCase, SaveFarmPageUseCase } from '../../../application/use-cases/farm-page.use-cases';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import { FARM_IMAGE_SLOTS, FARM_LIMITS, FarmImageSlot, FarmPage, isHttpUrl } from '../../../domain/models/farm-page';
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

function httpUrl(control: AbstractControl<string>): ValidationErrors | null {
  return !control.value || isHttpUrl(control.value) ? null : { httpUrl: true };
}

/** The lists of the page, with their limits (pillars are always 3). */
type ListName = 'stats' | 'points' | 'differenceItems' | 'videos';

/**
 * Our Farm: every text, the four fixed images (banner, story main and detail, "What makes us different")
 * and the videos with their thumbnails. Published in one go.
 */
@Component({
  selector: 'app-farm-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent, ImagePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './farm-page.page.html',
})
export class FarmPagePage implements OnInit {
  private readonly getPage = inject(GetFarmPageUseCase);
  private readonly savePage = inject(SaveFarmPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly limits = FARM_LIMITS;
  protected readonly page = signal<FarmPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly images = signal<Record<FarmImageSlot, ImageState>>(this.emptyImages());
  /** One per video, in the same order as the form's list. */
  protected readonly thumbnails = signal<ImageState[]>([]);

  protected readonly form = this.fb.group({
    bannerTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.bannerTitle)]],
    bannerSubtitle: ['', Validators.maxLength(FARM_LIMITS.bannerSubtitle)],
    stats: this.fb.array<FormGroup>([]),
    storyTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
    storyText: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.text)]],
    growingTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
    growingIntro: ['', Validators.maxLength(FARM_LIMITS.shortText)],
    points: this.fb.array<FormGroup>([]),
    pillars: this.fb.array<FormGroup>([]),
    differenceTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
    differenceIntro: ['', Validators.maxLength(FARM_LIMITS.shortText)],
    differenceItems: this.fb.array<FormGroup>([]),
    videosTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
    videosText: ['', Validators.maxLength(FARM_LIMITS.shortText)],
    channelLabel: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.linkLabel)]],
    channelUrl: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.url), httpUrl]],
    videos: this.fb.array<FormGroup>([]),
    closingTitle: ['', [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
    closingText: ['', Validators.maxLength(FARM_LIMITS.shortText)],
  });

  protected readonly maxOf: Record<ListName, number> = {
    stats: FARM_LIMITS.maxStats,
    points: FARM_LIMITS.maxGrowingPoints,
    differenceItems: FARM_LIMITS.maxDifferenceItems,
    videos: FARM_LIMITS.maxVideos,
  };

  protected list(name: ListName | 'pillars'): FormArray<FormGroup> {
    return this.form.controls[name];
  }

  private readonly draft = toSignal(this.form.valueChanges.pipe(startWith(null), map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly counts = computed(() => {
    const d = this.draft();
    return { stats: d.stats.length, points: d.points.length, differenceItems: d.differenceItems.length, videos: d.videos.length };
  });
  protected readonly imageUrls = computed(() => {
    const all = this.images();
    return Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, shownUrl(all[s])])) as Record<FarmImageSlot, string | null>;
  });
  protected readonly imageChanged = computed(() => {
    const all = this.images();
    return Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, isChanged(all[s])])) as Record<FarmImageSlot, boolean>;
  });
  protected readonly thumbnailUrls = computed(() => this.thumbnails().map(shownUrl));
  protected readonly thumbnailChanged = computed(() => this.thumbnails().map(isChanged));
  protected readonly hasChanges = computed(
    () =>
      this.formDirty() ||
      Object.values(this.imageChanged()).some(Boolean) ||
      this.thumbnailChanged().some(Boolean),
  );

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  /** Fields with a visible error (touched and invalid), by control path ("stats.0.value"). */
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
    if (name === 'stats') list.push(this.statGroup('', ''));
    if (name === 'points') list.push(this.pointGroup('', ''));
    if (name === 'differenceItems') list.push(this.textGroup('', '', FARM_LIMITS.shortText));
    if (name === 'videos') {
      list.push(this.videoGroup(null, '', ''));
      this.thumbnails.update((t) => [...t, emptyImage()]);
    }
    this.form.markAsDirty();
  }

  protected remove(name: ListName, index: number): void {
    const list = this.list(name);
    if (list.length <= 1) return;
    list.removeAt(index);
    if (name === 'videos') {
      this.thumbnails.update((t) => {
        if (t[index]?.pending) URL.revokeObjectURL(t[index].pending!.previewUrl);
        return t.filter((_, i) => i !== index);
      });
    }
    this.form.markAsDirty();
  }

  protected move(name: ListName, from: number, to: number): void {
    const list = this.list(name);
    if (to < 0 || to >= list.length) return;
    const control = list.at(from);
    list.removeAt(from, { emitEvent: false });
    list.insert(to, control);
    if (name === 'videos') {
      this.thumbnails.update((t) => {
        const next = [...t];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
    }
    this.form.markAsDirty();
  }

  protected pickImage(slot: FarmImageSlot, file: File): void {
    if (this.valid(file)) this.images.update((all) => ({ ...all, [slot]: this.withPending(all[slot], file) }));
  }

  protected removeImage(slot: FarmImageSlot): void {
    this.images.update((all) => ({ ...all, [slot]: this.withRemoval(all[slot]) }));
  }

  protected pickThumbnail(index: number, file: File): void {
    if (this.valid(file)) this.thumbnails.update((t) => t.map((s, i) => (i === index ? this.withPending(s, file) : s)));
  }

  protected removeThumbnail(index: number): void {
    this.thumbnails.update((t) => t.map((s, i) => (i === index ? this.withRemoval(s) : s)));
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
      const allImages = this.images();
      const { page, imageErrors } = await this.savePage.execute({
        content: {
          banner: { title: v.bannerTitle, subtitle: v.bannerSubtitle },
          stats: v.stats.map((s) => ({ value: s['value'], label: s['label'] })),
          story: {
            title: v.storyTitle,
            text: v.storyText,
            growing: {
              title: v.growingTitle,
              intro: v.growingIntro,
              points: v.points.map((p) => ({ label: p['label'], text: p['text'] })),
            },
          },
          pillars: v.pillars.map((p) => ({ title: p['title'], text: p['text'] })),
          difference: {
            title: v.differenceTitle,
            intro: v.differenceIntro,
            items: v.differenceItems.map((i) => ({ title: i['title'], text: i['text'] })),
          },
          videos: {
            title: v.videosTitle,
            text: v.videosText,
            channel: { label: v.channelLabel, url: v.channelUrl },
            items: v.videos.map((x) => ({ id: x['id'] ?? null, title: x['title'], url: x['url'] })),
          },
          closing: { title: v.closingTitle, text: v.closingText },
        },
        images: Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, toChange(allImages[s])])) as Record<FarmImageSlot, ImageChange>,
        thumbnails: this.thumbnails().map(toChange),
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
  private applySaved(page: FarmPage): void {
    this.revokeAll();
    this.page.set(page);
    this.images.set(Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, emptyImage(page.images[s])])) as Record<FarmImageSlot, ImageState>);
    this.thumbnails.set(page.videos.items.map((v) => emptyImage(v.thumbnailUrl)));

    const fill = (name: ListName | 'pillars', groups: FormGroup[]) => {
      const list = this.list(name);
      list.clear({ emitEvent: false });
      for (const g of groups) list.push(g, { emitEvent: false });
    };
    fill('stats', page.stats.map((s) => this.statGroup(s.value, s.label)));
    fill('points', page.story.growing.points.map((p) => this.pointGroup(p.label, p.text)));
    fill('pillars', page.pillars.map((p) => this.textGroup(p.title, p.text, FARM_LIMITS.shortText)));
    fill('differenceItems', page.difference.items.map((i) => this.textGroup(i.title, i.text, FARM_LIMITS.shortText)));
    fill('videos', page.videos.items.map((v) => this.videoGroup(v.id, v.title, v.url)));

    this.form.reset({
      bannerTitle: page.banner.title,
      bannerSubtitle: page.banner.subtitle,
      stats: page.stats,
      storyTitle: page.story.title,
      storyText: page.story.text,
      growingTitle: page.story.growing.title,
      growingIntro: page.story.growing.intro,
      points: page.story.growing.points,
      pillars: page.pillars,
      differenceTitle: page.difference.title,
      differenceIntro: page.difference.intro,
      differenceItems: page.difference.items,
      videosTitle: page.videos.title,
      videosText: page.videos.text,
      channelLabel: page.videos.channel.label,
      channelUrl: page.videos.channel.url,
      videos: page.videos.items.map(({ id, title, url }) => ({ id, title, url })),
      closingTitle: page.closing.title,
      closingText: page.closing.text,
    });
  }

  private statGroup(value: string, label: string): FormGroup {
    return this.fb.group({
      value: [value, [Validators.required, Validators.maxLength(FARM_LIMITS.statValue)]],
      label: [label, [Validators.required, Validators.maxLength(FARM_LIMITS.statLabel)]],
    });
  }

  private pointGroup(label: string, text: string): FormGroup {
    return this.fb.group({
      label: [label, [Validators.required, Validators.maxLength(FARM_LIMITS.pointLabel)]],
      text: [text, [Validators.required, Validators.maxLength(FARM_LIMITS.pointText)]],
    });
  }

  private textGroup(title: string, text: string, max: number): FormGroup {
    return this.fb.group({
      title: [title, [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
      text: [text, [Validators.required, Validators.maxLength(max)]],
    });
  }

  private videoGroup(id: string | null, title: string, url: string): FormGroup {
    return this.fb.group({
      id: this.fb.control<string | null>(id),
      title: [title, [Validators.required, Validators.maxLength(FARM_LIMITS.title)]],
      url: [url, [Validators.required, Validators.maxLength(FARM_LIMITS.url), httpUrl]],
    });
  }

  private valid(file: File): boolean {
    try {
      assertValidSiteImage(file);
      this.errorMessage.set(null);
      return true;
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      return false;
    }
  }

  private withPending(state: ImageState, file: File): ImageState {
    if (state.pending) URL.revokeObjectURL(state.pending.previewUrl);
    return { ...state, pending: { file, previewUrl: URL.createObjectURL(file) }, remove: false };
  }

  private withRemoval(state: ImageState): ImageState {
    if (state.pending) URL.revokeObjectURL(state.pending.previewUrl);
    return { ...state, pending: null, remove: !!state.savedUrl };
  }

  private emptyImages(): Record<FarmImageSlot, ImageState> {
    return Object.fromEntries(FARM_IMAGE_SLOTS.map((s) => [s, emptyImage()])) as Record<FarmImageSlot, ImageState>;
  }

  private revokeAll(): void {
    for (const s of [...Object.values(this.images()), ...this.thumbnails()]) {
      if (s.pending) URL.revokeObjectURL(s.pending.previewUrl);
    }
  }

  /** Paths of touched controls with an error, e.g. "storyTitle" or "videos.1.url". */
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

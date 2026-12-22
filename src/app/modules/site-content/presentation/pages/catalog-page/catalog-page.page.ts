import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { Subject, merge } from 'rxjs';
import { map } from 'rxjs/operators';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { ImageChange } from '../../../application/use-cases/hero-slides.use-cases';
import { GetCatalogPageUseCase, SaveCatalogPageUseCase } from '../../../application/use-cases/catalog-page.use-cases';
import { CATALOG_LIMITS, CatalogPage } from '../../../domain/models/catalog-page';
import { assertValidSiteImage } from '../../../domain/models/site-rules';
import { ImagePicker } from '../../components/image-picker/image-picker';

/** The banner image: what is published and what is pending. */
interface ImageState {
  savedUrl: string | null;
  pending: { file: File; previewUrl: string } | null;
  remove: boolean;
}

/** Catalog (Shop all and categories): the banner title, subtitle and image. */
@Component({
  selector: 'app-catalog-page-page',
  imports: [ReactiveFormsModule, MaterialModule, DatePipe, TablerIconsModule, UiCardComponent, UiFieldComponent, UiPillComponent, ImagePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-page.page.html',
})
export class CatalogPagePage implements OnInit {
  private readonly getPage = inject(GetCatalogPageUseCase);
  private readonly savePage = inject(SaveCatalogPageUseCase);
  private readonly snackBar = inject(MatSnackBar);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Without site-catalog.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-catalog.update');
  protected readonly limits = CATALOG_LIMITS;
  protected readonly page = signal<CatalogPage | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly banner = signal<ImageState>({ savedUrl: null, pending: null, remove: false });

  protected readonly form = this.fb.group({
    // pattern: spaces only don't count as a title.
    bannerTitle: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(CATALOG_LIMITS.bannerTitle)]],
    bannerSubtitle: ['', Validators.maxLength(CATALOG_LIMITS.bannerSubtitle)],
  });

  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });

  protected readonly bannerUrl = computed(() => {
    const s = this.banner();
    return s.remove ? null : (s.pending?.previewUrl ?? s.savedUrl);
  });
  protected readonly bannerChanged = computed(() => !!this.banner().pending || this.banner().remove);
  protected readonly hasChanges = computed(() => this.formDirty() || this.bannerChanged());

  // Also on focusout: once the form is touched, Angular doesn't emit a form event when another field gets touched.
  protected readonly blurred = new Subject<void>();
  protected readonly titleInvalid = toSignal(
    merge(this.form.events, this.blurred).pipe(map(() => this.form.controls.bannerTitle.touched && this.form.controls.bannerTitle.invalid)),
    { initialValue: false },
  );

  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.hasChanges()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.page()?.updatedAt ? { label: 'Published', tone: 'positive' } : { label: 'Default', tone: 'neutral' };
  });

  constructor() {
    if (!this.canEdit) this.form.disable();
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
        content: { banner: { title: v.bannerTitle, subtitle: v.bannerSubtitle } },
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
  private applySaved(page: CatalogPage): void {
    this.revokePreview();
    this.page.set(page);
    this.banner.set({ savedUrl: page.bannerImageUrl, pending: null, remove: false });
    this.form.reset({ bannerTitle: page.banner.title, bannerSubtitle: page.banner.subtitle });
  }

  private revokePreview(): void {
    const pending = this.banner().pending;
    if (pending) URL.revokeObjectURL(pending.previewUrl);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

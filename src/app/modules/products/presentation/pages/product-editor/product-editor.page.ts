import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AsyncValidatorFn, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { of, timer, Subject, merge } from 'rxjs';
import { catchError, map, startWith, switchMap } from 'rxjs/operators';
import { environment } from '@env/environment';
import { PageDetail } from '@core/navigation/page-detail';
import { CurrentSession } from '@core/session/current-session';
import { ListCategoriesUseCase, openCategoryDialog } from '@modules/categories/public-api';
import {
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from '@modules/product-options/public-api';
import { DomainError } from '@shared/domain/domain-error';
import { IMAGE_UPLOAD_RULES, assertValidImage } from '@shared/domain/image-rules';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import {
  CheckProductSlugUseCase,
  GetProductUseCase,
  SaveProductUseCase,
} from '../../../application/use-cases/products.use-cases';
import {
  BoxTypeOption,
  CategoryOption,
  EMPTY_PRODUCT,
  GalleryItem,
  MAX_PRODUCT_IMAGES,
  PRODUCT_LIMITS,
  PRODUCT_SLUG_TAKEN,
  SLUG_PATTERN,
  Product,
  ProductColor,
  ProductStemLength,
  choicesFor,
  galleryChanged,
  galleryOf,
  contentOf,
  moveInList,
  pageOf,
  productPagePath,
  productPagePrefix,
  showsInBestSellers,
  slugify,
  tidySlug,
  variationsOf,
} from '../../../domain/models/product';
import { ProductSpecsCard } from '../../components/product-specs/product-specs';
import { createSpecsForm, resetSpecs, specsValue } from '../../components/product-specs/specs-form';
import { ProductVariationsCard } from '../../components/product-variations/product-variations';
import { createVariationsForm, resetVariations, variationsValue } from '../../components/product-variations/variations-form';

export const PRODUCTS_URL = '/products';

/** Wait after the last keystroke before asking whether the slug is free. */
export const SLUG_CHECK_DELAY_MS = 300;
export const SLUG_TAKEN_MESSAGE = 'Another product already uses that slug.';

/**
 * Creates (`/products/new`) or edits (`/products/:id`) a product: name, URL, status, product
 * page (subtitle, short and long description, details), variations and photos.
 */
@Component({
  selector: 'app-product-editor-page',
  imports: [
    ReactiveFormsModule,
    MaterialModule,
    RouterLink,
    TablerIconsModule,
    UiCardComponent,
    UiFieldComponent,
    UiPillComponent,
    ProductVariationsCard,
    ProductSpecsCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'blurred.next()' },
  templateUrl: './product-editor.page.html',
})
export class ProductEditorPage implements OnInit {
  private readonly getProduct = inject(GetProductUseCase);
  private readonly saveProduct = inject(SaveProductUseCase);
  private readonly checkSlug = inject(CheckProductSlugUseCase);
  private readonly listCategories = inject(ListCategoriesUseCase);
  private readonly colorsCatalog = inject(ColorsUseCase);
  private readonly stemLengthsCatalog = inject(StemLengthsUseCase);
  private readonly boxTypesCatalog = inject(BoxTypesUseCase);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  /** The "New category" button only for those who can create them (the backend validates it too). */
  private readonly session = inject(CurrentSession);
  protected readonly canCreateCategory = this.session.hasPermission('categories.create');
  /** Creating needs products.create; changing a saved one, products.update. Without it the page is read-only. */
  protected readonly canEdit = computed(() =>
    this.session.hasPermission(this.id() === 'new' ? 'products.create' : 'products.update'),
  );
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  /** Route parameter (withComponentInputBinding): 'new' or the product id. */
  readonly id = input<string>('new');

  protected readonly listUrl = PRODUCTS_URL;
  protected readonly categoriesUrl = '/categories';
  protected readonly limits = PRODUCT_LIMITS;
  protected readonly maxImages = MAX_PRODUCT_IMAGES;
  protected readonly acceptedTypes = IMAGE_UPLOAD_RULES.types.join(',');
  /** Public site, for "View on site" (empty: the link is hidden). */
  private readonly siteUrl = environment.siteUrl.replace(/\/+$/, '');

  protected readonly product = signal<Product | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  /** All categories, active or not. */
  private readonly categories = signal<CategoryOption[]>([]);
  /** Dropdown options: the active ones, plus the product's current one even if inactive. */
  protected readonly categoryOptions = computed(() => {
    const savedId = this.product()?.categoryId;
    return this.categories().filter((c) => c.isActive !== false || c.id === savedId);
  });
  /** If they don't load, the product can still be edited: it just warns. */
  protected readonly categoriesError = signal<string | null>(null);

  /** Variation catalogs, active or not. */
  private readonly colorCatalog = signal<ProductColor[]>([]);
  private readonly stemLengthCatalog = signal<ProductStemLength[]>([]);
  private readonly boxTypeCatalog = signal<BoxTypeOption[]>([]);
  /** Variations card options: the active ones, plus the ones the product already has even if inactive. */
  protected readonly colorChoices = computed(() => choicesFor(this.colorCatalog(), this.product()?.colors ?? []));
  protected readonly stemLengthChoices = computed(() =>
    choicesFor(this.stemLengthCatalog(), this.product()?.stemLengths ?? []),
  );
  protected readonly boxTypeChoices = computed(() =>
    choicesFor(
      this.boxTypeCatalog(),
      (this.product()?.boxes ?? []).map((b) => ({ id: b.boxTypeId, name: b.name, detail: b.detail, isActive: b.isActive })),
    ),
  );
  /** If they don't load, the ones it already has can still be edited: it just warns. */
  protected readonly optionsError = signal<string | null>(null);

  /** The gallery being edited; new photos are uploaded on publish. */
  protected readonly gallery = signal<GalleryItem[]>([]);

  /**
   * New product: the URL follows the name until it's typed by hand. A saved one doesn't change it on its own
   * (changing it breaks links already shared).
   */
  protected readonly slugFollowsName = signal(false);

  /** Does another product already use the slug? Waits until typing stops; its own saved slug isn't checked. */
  private readonly slugAvailable: AsyncValidatorFn = (control) => {
    const slug = control.value as string;
    const product = this.product();
    if (product && slug === product.slug) return of(null);
    return timer(SLUG_CHECK_DELAY_MS).pipe(
      switchMap(() => this.checkSlug.execute(slug, product?.id)),
      map((result) => (!result.valid ? { pattern: true } : result.available ? null : { taken: true })),
      // If it can't be checked, it doesn't block: on save, the backend answers 409 if it's taken.
      catchError(() => of(null)),
    );
  };

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(PRODUCT_LIMITS.name)]],
    isActive: [true],
    isBestSeller: [false],
    categoryId: [null as string | null],
    slug: this.fb.control('', {
      validators: [Validators.required, Validators.maxLength(PRODUCT_LIMITS.slug), Validators.pattern(SLUG_PATTERN)],
      asyncValidators: [this.slugAvailable],
    }),
    subtitle: ['', Validators.maxLength(PRODUCT_LIMITS.subtitle)],
    description: ['', Validators.maxLength(PRODUCT_LIMITS.description)],
    longDescription: ['', Validators.maxLength(PRODUCT_LIMITS.longDescription)],
    /** "Details" rows (Details card), in order. */
    specs: createSpecsForm(this.fb),
    /** Colors, stem lengths and boxes (Variations card). */
    variations: createVariationsForm(this.fb),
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
  /** Empty name already touched: the field is flagged. */
  protected readonly nameError = toSignal(
    this.formEvents.pipe(map(() => this.form.controls.name.invalid && this.form.controls.name.touched)),
    { initialValue: false },
  );
  /** The URL error, or null. Taken is reported right away; the rest, once touched. */
  protected readonly slugError = toSignal(this.formEvents.pipe(map(() => this.slugErrorMessage())), {
    initialValue: null,
  });
  /** Checking whether the slug is free. */
  protected readonly slugPending = toSignal(this.formEvents.pipe(map(() => this.form.controls.slug.pending)), {
    initialValue: false,
  });
  /** Can't publish while checking or if it's taken. */
  protected readonly slugBlocksSave = computed(() => this.slugPending() || this.slugError() === SLUG_TAKEN_MESSAGE);
  /** Saved product whose URL was changed: previous links will stop working. */
  protected readonly slugChanged = computed(() => {
    const saved = this.product()?.slug;
    return !!saved && this.draft().slug !== saved;
  });
  /** The saved product's published page, if a site is configured and it's active. */
  protected readonly publicUrl = computed(() => {
    const product = this.product();
    return this.siteUrl && product?.isActive && product.slug
      ? `${this.siteUrl}${productPagePath(product.slug, product.category?.name)}`
      : null;
  });

  protected readonly isNew = computed(() => !this.product());
  protected readonly imagesChanged = computed(() => galleryChanged(this.product(), this.gallery()));
  protected readonly formDirtyOrImages = computed(() => this.formDirty() || this.imagesChanged());
  protected readonly hasChanges = computed(() => this.isNew() || this.formDirtyOrImages());
  protected readonly canAddImages = computed(() => this.gallery().length < MAX_PRODUCT_IMAGES);
  /** Active without photos: the backend doesn't allow it; warn before publishing. */
  /** Will appear in Best Sellers on publish. */
  protected readonly inBestSellers = computed(() => showsInBestSellers(this.draft()));
  protected readonly needsImage = computed(() => this.draft().isActive && this.gallery().length === 0);
  /** The saved category if it didn't come in the list (e.g. loading failed): without it the dropdown would look empty. */
  /** Page title: the saved name (or the one being typed, if new). */
  protected readonly title = computed(() =>
    this.isNew() ? this.draft().name.trim() || 'New product' : (this.product()?.name ?? ''),
  );

  /** Status next to the title. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'New', tone: 'neutral' };
    if (this.formDirtyOrImages()) return { label: 'Unpublished changes', tone: 'caution' };
    return this.product()?.isActive ? { label: 'Published', tone: 'positive' } : { label: 'Hidden', tone: 'neutral' };
  });

  /** Preview: up to 3 thumbnails and "+N" for the rest. */
  protected readonly previewThumbs = computed(() => this.gallery().slice(0, 3));
  protected readonly hiddenThumbs = computed(() => Math.max(0, this.gallery().length - 3));
  /** The category chosen in the form. */
  private readonly selectedCategory = computed(() => {
    const id = this.draft().categoryId;
    if (!id) return null;
    return this.categories().find((c) => c.id === id) ?? (this.product()?.category?.id === id ? this.product()!.category : null);
  });
  /** The chosen one is inactive: the site won't show its name. */
  protected readonly selectedCategoryInactive = computed(() => this.selectedCategory()?.isActive === false);
  /** What the site will show (nothing if inactive). */
  protected readonly categoryName = computed(() => {
    const selected = this.selectedCategory();
    return selected && selected.isActive !== false ? selected.name : null;
  });

  /** Start of the public URL: follows the chosen category (`/shop-all/` without one). */
  protected readonly pagePrefix = computed(() => productPagePrefix(this.selectedCategory()?.name));

  protected readonly missingSavedCategory = computed(() => {
    const saved = this.product()?.category;
    return saved && !this.categoryOptions().some((o) => o.id === saved.id) ? saved : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokeNew(this.gallery()));
    // Last breadcrumb segment in the top bar: Catalog › Products › <name>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'New product' : (this.product()?.name ?? null)) : null));
    // New product: the URL is built from the name until it's typed by hand.
    this.form.controls.name.valueChanges.pipe(takeUntilDestroyed()).subscribe((name) => {
      if (this.slugFollowsName()) this.form.controls.slug.setValue(slugify(name));
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    void this.loadCategories();
    void this.loadOptions();
    try {
      if (this.id() === 'new') {
        this.resetForm(null);
      } else {
        this.applySaved(await this.getProduct.execute(this.id()));
      }
      this.loaded.set(true);
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async loadCategories(): Promise<void> {
    this.categoriesError.set(null);
    try {
      this.categories.set((await this.listCategories.execute()).map(({ id, name, isActive }) => ({ id, name, isActive })));
    } catch (error) {
      this.categoriesError.set(this.messageOf(error));
    }
  }

  protected async loadOptions(): Promise<void> {
    this.optionsError.set(null);
    try {
      const [colors, stemLengths, boxTypes] = await Promise.all([
        this.colorsCatalog.list(),
        this.stemLengthsCatalog.list(),
        this.boxTypesCatalog.list(),
      ]);
      this.colorCatalog.set(colors.map(({ id, name, hex, isActive }) => ({ id, name, hex, isActive })));
      this.stemLengthCatalog.set(stemLengths.map(({ id, label, detail, isActive }) => ({ id, label, detail, isActive })));
      this.boxTypeCatalog.set(boxTypes.map(({ id, name, detail, isActive }) => ({ id, name, detail, isActive })));
    } catch (error) {
      this.optionsError.set(this.messageOf(error));
    }
  }

  /** Creates a category in a modal (the same form as Catalog › Categories) and selects it. */
  protected async newCategory(): Promise<void> {
    const created = await openCategoryDialog(this.dialog, this.injector);
    if (!created) return;
    const option = { id: created.id, name: created.name, isActive: created.isActive };
    this.categories.update((list) =>
      [...list.filter((c) => c.id !== option.id), option].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    );
    this.categoriesError.set(null);
    this.form.controls.categoryId.setValue(option.id);
    this.form.controls.categoryId.markAsDirty();
    this.notify(`Category "${option.name}" created and selected`);
  }

  /** The URL was typed in: stop following the name (unless it's cleared entirely, on a new product). */
  protected onSlugInput(): void {
    this.slugFollowsName.set(this.isNew() && this.form.controls.slug.value === '');
  }

  /** On leaving the field: trimmed, lowercase and with hyphens for spaces. */
  protected normalizeSlug(): void {
    const control = this.form.controls.slug;
    const tidy = tidySlug(control.value);
    if (tidy !== control.value) control.setValue(tidy);
    if (this.isNew() && tidy === '') {
      this.slugFollowsName.set(true);
      control.setValue(slugify(this.form.controls.name.value));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.pending) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.blurred.next(); // refresh the visible errors
      // The form reports "touched" before its fields do: re-emit so the errors show
      // (the variations group too, which notifies the card and from there bubbles up to the form).
      this.form.controls.variations.updateValueAndValidity();
      this.form.updateValueAndValidity();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set(null);
    try {
      const wasNew = this.isNew();
      const { product, imageError } = await this.saveProduct.execute({
        original: this.product(),
        content: contentOf(this.form.getRawValue()),
        gallery: this.gallery(),
        variations: variationsValue(this.form.controls.variations),
        page: {
          slug: this.form.controls.slug.value,
          subtitle: this.form.controls.subtitle.value,
          description: this.form.controls.description.value,
          longDescription: this.form.controls.longDescription.value,
          specs: specsValue(this.form.controls.specs),
        },
      });

      if (imageError) {
        this.applySaved(product);
        this.errorMessage.set(`The product was saved, but not all photos: ${imageError.message}`);
        if (wasNew) void this.router.navigate([PRODUCTS_URL, product.id], { replaceUrl: true });
        return;
      }

      this.applySaved(product);
      this.notify(
        wasNew ? 'Product created' : product.isActive ? 'Changes published to the site' : 'Changes saved',
      );
      await this.router.navigateByUrl(PRODUCTS_URL);
    } catch (error) {
      if (error instanceof DomainError && error.code === PRODUCT_SLUG_TAKEN) this.markSlugTaken();
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected discard(): void {
    const product = this.product();
    this.resetForm(product);
    this.setGallery(galleryOf(product));
    this.errorMessage.set(null);
  }

  protected onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;

    const room = MAX_PRODUCT_IMAGES - this.gallery().length;
    const added: GalleryItem[] = [];
    const problems: string[] = [];
    for (const file of files) {
      if (added.length >= room) {
        problems.push(`Only ${MAX_PRODUCT_IMAGES} photos per product are allowed.`);
        break;
      }
      try {
        assertValidImage(file);
        added.push({ kind: 'new', id: crypto.randomUUID(), url: URL.createObjectURL(file), file });
      } catch (error) {
        problems.push(`${file.name}: ${this.messageOf(error)}`);
      }
    }
    this.gallery.update((list) => [...list, ...added]);
    this.errorMessage.set(problems.length ? problems.join(' ') : null);
  }

  protected moveImage(from: number, to: number): void {
    this.gallery.update((list) => moveInList(list, from, to));
  }

  protected removeImage(index: number): void {
    const item = this.gallery()[index];
    this.revokeNew([item]);
    this.gallery.update((list) => list.filter((_, i) => i !== index));
  }

  private applySaved(product: Product): void {
    this.product.set(product);
    this.resetForm(product);
    this.setGallery(galleryOf(product));
  }

  /** The form with the saved data (or empty, if new) and no changes. */
  private resetForm(product: Product | null): void {
    const page = pageOf(product);
    this.slugFollowsName.set(!product);
    this.form.reset({
      ...contentOf(product ?? EMPTY_PRODUCT),
      slug: page.slug,
      subtitle: page.subtitle ?? '',
      description: page.description ?? '',
      longDescription: page.longDescription ?? '',
    });
    resetSpecs(this.form.controls.specs, this.fb, page.specs);
    resetVariations(this.form.controls.variations, this.fb, variationsOf(product));
    if (!this.canEdit()) this.form.disable({ emitEvent: false });
  }

  /** The backend rejected the URL (409): flag it on the field and move focus there. */
  private markSlugTaken(): void {
    const slug = this.form.controls.slug;
    slug.markAsTouched();
    slug.setErrors({ taken: true });
    this.slugFollowsName.set(false);
    setTimeout(() => document.getElementById('product-slug')?.focus());
  }

  private slugErrorMessage(): string | null {
    const slug = this.form.controls.slug;
    if (slug.hasError('taken')) return SLUG_TAKEN_MESSAGE;
    if (!slug.touched && !slug.dirty) return null;
    if (slug.hasError('required')) return 'URL is required.';
    if (slug.hasError('maxlength')) return `URL can be up to ${PRODUCT_LIMITS.slug} characters.`;
    if (slug.hasError('pattern')) return 'Lowercase letters, numbers and hyphens between words only (no spaces or accents).';
    return null;
  }

  private setGallery(next: GalleryItem[]): void {
    this.revokeNew(this.gallery());
    this.gallery.set(next);
  }

  private revokeNew(items: readonly GalleryItem[]): void {
    for (const item of items) if (item.kind === 'new') URL.revokeObjectURL(item.url);
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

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
import { of, timer } from 'rxjs';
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

/** Espera tras la última tecla antes de preguntar si el slug está libre. */
export const SLUG_CHECK_DELAY_MS = 300;
export const SLUG_TAKEN_MESSAGE = 'Ese slug ya lo usa otro producto.';

/**
 * Crea (`/products/new`) o edita (`/products/:id`) un producto: nombre, URL, estado, página del
 * producto (subtítulo, descripción, detalles), variaciones y fotos.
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
  /** El botón "Nueva categoría" solo para quien puede crearlas (el backend también lo valida). */
  protected readonly canCreateCategory = inject(CurrentSession).hasPermission('categories.create');
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  /** Parámetro de ruta (withComponentInputBinding): 'new' o el id del producto. */
  readonly id = input<string>('new');

  protected readonly listUrl = PRODUCTS_URL;
  protected readonly categoriesUrl = '/categories';
  protected readonly limits = PRODUCT_LIMITS;
  protected readonly maxImages = MAX_PRODUCT_IMAGES;
  protected readonly acceptedTypes = IMAGE_UPLOAD_RULES.types.join(',');
  /** Sitio público, para "Ver en el sitio" (vacío: no se muestra el enlace). */
  private readonly siteUrl = environment.siteUrl.replace(/\/+$/, '');

  protected readonly product = signal<Product | null>(null);
  protected readonly loaded = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  /** Todas las categorías, activas o no. */
  private readonly categories = signal<CategoryOption[]>([]);
  /** Opciones del desplegable: las activas, y la que ya tiene el producto aunque esté desactivada. */
  protected readonly categoryOptions = computed(() => {
    const savedId = this.product()?.categoryId;
    return this.categories().filter((c) => c.isActive !== false || c.id === savedId);
  });
  /** Si no cargan, el producto se puede editar igual: solo se avisa. */
  protected readonly categoriesError = signal<string | null>(null);

  /** Catálogos de variaciones, activas o no. */
  private readonly colorCatalog = signal<ProductColor[]>([]);
  private readonly stemLengthCatalog = signal<ProductStemLength[]>([]);
  private readonly boxTypeCatalog = signal<BoxTypeOption[]>([]);
  /** Opciones de la tarjeta Variaciones: las activas, y las que el producto ya tiene aunque estén desactivadas. */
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
  /** Si no cargan, se editan igual las que ya tiene: solo se avisa. */
  protected readonly optionsError = signal<string | null>(null);

  /** La galería en edición; las fotos nuevas se suben al publicar. */
  protected readonly gallery = signal<GalleryItem[]>([]);

  /**
   * Producto nuevo: la URL sigue al nombre hasta que se escribe a mano. Uno guardado no la cambia sola
   * (cambiarla rompe los enlaces ya compartidos).
   */
  protected readonly slugFollowsName = signal(false);

  /** ¿Otro producto ya usa el slug? Espera a que se deje de escribir; su propio slug guardado no se consulta. */
  private readonly slugAvailable: AsyncValidatorFn = (control) => {
    const slug = control.value as string;
    const product = this.product();
    if (product && slug === product.slug) return of(null);
    return timer(SLUG_CHECK_DELAY_MS).pipe(
      switchMap(() => this.checkSlug.execute(slug, product?.id)),
      map((result) => (!result.valid ? { pattern: true } : result.available ? null : { taken: true })),
      // Si no se puede consultar, no bloquea: al guardar, el backend responde 409 si está ocupado.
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
    /** Filas de "Detalles" (tarjeta Detalles), en orden. */
    specs: createSpecsForm(this.fb),
    /** Colores, longitudes y cajas (tarjeta Variaciones). */
    variations: createVariationsForm(this.fb),
  });

  protected readonly draft = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );
  private readonly formDirty = toSignal(this.form.events.pipe(map(() => this.form.dirty)), { initialValue: false });
  /** Nombre vacío ya tocado: se marca el campo. */
  protected readonly nameError = toSignal(
    this.form.events.pipe(map(() => this.form.controls.name.invalid && this.form.controls.name.touched)),
    { initialValue: false },
  );
  /** El error de la URL, o null. Ocupada se avisa de inmediato; lo demás, al tocarla. */
  protected readonly slugError = toSignal(this.form.events.pipe(map(() => this.slugErrorMessage())), {
    initialValue: null,
  });
  /** Consultando si el slug está libre. */
  protected readonly slugPending = toSignal(this.form.events.pipe(map(() => this.form.controls.slug.pending)), {
    initialValue: false,
  });
  /** Mientras se consulta o si está ocupado no se puede publicar. */
  protected readonly slugBlocksSave = computed(() => this.slugPending() || this.slugError() === SLUG_TAKEN_MESSAGE);
  /** Producto guardado al que se le cambió la URL: los enlaces anteriores dejarán de funcionar. */
  protected readonly slugChanged = computed(() => {
    const saved = this.product()?.slug;
    return !!saved && this.draft().slug !== saved;
  });
  /** La página publicada del producto guardado, si hay sitio configurado y está activo. */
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
  /** Activo sin fotos: el backend no lo permite; se avisa antes de publicar. */
  /** Saldrá en Best Sellers al publicar. */
  protected readonly inBestSellers = computed(() => showsInBestSellers(this.draft()));
  protected readonly needsImage = computed(() => this.draft().isActive && this.gallery().length === 0);
  /** La categoría guardada si no vino en la lista (p. ej. falló la carga): sin ella el desplegable se vería vacío. */
  /** Título de la página: el nombre guardado (o el que se escribe, si es nuevo). */
  protected readonly title = computed(() =>
    this.isNew() ? this.draft().name.trim() || 'Nuevo producto' : (this.product()?.name ?? ''),
  );

  /** Estado junto al título. */
  protected readonly status = computed<{ label: string; tone: PillTone }>(() => {
    if (this.isNew()) return { label: 'Nuevo', tone: 'neutral' };
    if (this.formDirtyOrImages()) return { label: 'Cambios sin publicar', tone: 'caution' };
    return this.product()?.isActive ? { label: 'Publicado', tone: 'positive' } : { label: 'Oculto', tone: 'neutral' };
  });

  /** Vista previa: hasta 3 miniaturas y "+N" con las demás. */
  protected readonly previewThumbs = computed(() => this.gallery().slice(0, 3));
  protected readonly hiddenThumbs = computed(() => Math.max(0, this.gallery().length - 3));
  /** La categoría elegida en el formulario. */
  private readonly selectedCategory = computed(() => {
    const id = this.draft().categoryId;
    if (!id) return null;
    return this.categories().find((c) => c.id === id) ?? (this.product()?.category?.id === id ? this.product()!.category : null);
  });
  /** La elegida está desactivada: el sitio no mostrará su nombre. */
  protected readonly selectedCategoryInactive = computed(() => this.selectedCategory()?.isActive === false);
  /** Lo que mostrará el sitio (nada si está desactivada). */
  protected readonly categoryName = computed(() => {
    const selected = this.selectedCategory();
    return selected && selected.isActive !== false ? selected.name : null;
  });

  /** Inicio de la URL pública: sigue a la categoría elegida (`/shop-all/` sin categoría). */
  protected readonly pagePrefix = computed(() => productPagePrefix(this.selectedCategory()?.name));

  protected readonly missingSavedCategory = computed(() => {
    const saved = this.product()?.category;
    return saved && !this.categoryOptions().some((o) => o.id === saved.id) ? saved : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokeNew(this.gallery()));
    // Último tramo de la ruta en la barra superior: Catálogo › Productos › <nombre>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'Nuevo producto' : (this.product()?.name ?? null)) : null));
    // Producto nuevo: la URL se arma con el nombre mientras no se escriba a mano.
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

  /** Crea una categoría en un modal (el mismo formulario de Catálogo › Categorías) y la elige. */
  protected async newCategory(): Promise<void> {
    const created = await openCategoryDialog(this.dialog, this.injector);
    if (!created) return;
    const option = { id: created.id, name: created.name, isActive: created.isActive };
    this.categories.update((list) =>
      [...list.filter((c) => c.id !== option.id), option].sort((a, b) => a.name.localeCompare(b.name, 'es')),
    );
    this.categoriesError.set(null);
    this.form.controls.categoryId.setValue(option.id);
    this.form.controls.categoryId.markAsDirty();
    this.notify(`Categoría "${option.name}" creada y elegida`);
  }

  /** Se escribió en la URL: deja de seguir al nombre (salvo que se borre toda, en un producto nuevo). */
  protected onSlugInput(): void {
    this.slugFollowsName.set(this.isNew() && this.form.controls.slug.value === '');
  }

  /** Al salir del campo: sin espacios en los extremos, en minúsculas y con guiones por espacios. */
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
      // El formulario avisa "touched" antes que sus campos: re-emite para que se vean los errores
      // (también el grupo de variaciones, que avisa a la tarjeta y de ahí sube al formulario).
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
          specs: specsValue(this.form.controls.specs),
        },
      });

      if (imageError) {
        this.applySaved(product);
        this.errorMessage.set(`Se guardó el producto, pero no todas las fotos: ${imageError.message}`);
        if (wasNew) void this.router.navigate([PRODUCTS_URL, product.id], { replaceUrl: true });
        return;
      }

      this.applySaved(product);
      this.notify(
        wasNew ? 'Producto creado' : product.isActive ? 'Cambios publicados en el sitio' : 'Cambios guardados',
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
        problems.push(`Solo se admiten ${MAX_PRODUCT_IMAGES} fotos por producto.`);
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

  /** El formulario con lo guardado (o vacío, si es nuevo) y sin cambios. */
  private resetForm(product: Product | null): void {
    const page = pageOf(product);
    this.slugFollowsName.set(!product);
    this.form.reset({
      ...contentOf(product ?? EMPTY_PRODUCT),
      slug: page.slug,
      subtitle: page.subtitle ?? '',
      description: page.description ?? '',
    });
    resetSpecs(this.form.controls.specs, this.fb, page.specs);
    resetVariations(this.form.controls.variations, this.fb, variationsOf(product));
  }

  /** El backend rechazó la URL (409): se marca en el campo y se lleva el foco ahí. */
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
    if (slug.hasError('required')) return 'La URL es obligatoria.';
    if (slug.hasError('maxlength')) return `La URL admite hasta ${PRODUCT_LIMITS.slug} caracteres.`;
    if (slug.hasError('pattern')) return 'Solo minúsculas, números y guiones entre palabras (sin espacios ni acentos).';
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
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

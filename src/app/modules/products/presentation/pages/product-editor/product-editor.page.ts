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
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { map, startWith } from 'rxjs/operators';
import { PageDetail } from '@core/navigation/page-detail';
import { CurrentSession } from '@core/session/current-session';
import { ListCategoriesUseCase, openCategoryDialog } from '@modules/categories/public-api';
import {
  BoxTypesUseCase,
  ColorsUseCase,
  PRODUCT_OPTIONS_URLS,
  StemLengthsUseCase,
} from '@modules/product-options/public-api';
import { DomainError } from '@shared/domain/domain-error';
import { IMAGE_UPLOAD_RULES, assertValidImage } from '@shared/domain/image-rules';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import { PillTone, UiPillComponent } from '@shared/ui/pill.component';
import { GetProductUseCase, SaveProductUseCase } from '../../../application/use-cases/products.use-cases';
import {
  BoxTypeOption,
  CategoryOption,
  EMPTY_PRODUCT,
  GalleryItem,
  MAX_PRODUCT_IMAGES,
  PRODUCT_LIMITS,
  Product,
  ProductColor,
  ProductStemLength,
  choicesFor,
  galleryChanged,
  galleryOf,
  contentOf,
  moveInList,
  showsInBestSellers,
  variationsOf,
} from '../../../domain/models/product';
import { ProductVariationsCard, VariationLinks } from '../../components/product-variations/product-variations';
import { createVariationsForm, resetVariations, variationsValue } from '../../components/product-variations/variations-form';

export const PRODUCTS_URL = '/products';

/** Crea (`/products/new`) o edita (`/products/:id`) un producto: nombre, estado, variaciones y fotos. */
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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-editor.page.html',
})
export class ProductEditorPage implements OnInit {
  private readonly getProduct = inject(GetProductUseCase);
  private readonly saveProduct = inject(SaveProductUseCase);
  private readonly listCategories = inject(ListCategoriesUseCase);
  private readonly colorsCatalog = inject(ColorsUseCase);
  private readonly stemLengthsCatalog = inject(StemLengthsUseCase);
  private readonly boxTypesCatalog = inject(BoxTypesUseCase);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  /** El botón "Nueva categoría" solo para quien puede crearlas (el backend también lo valida). */
  protected readonly canCreateCategory = inject(CurrentSession).hasPermission('categories.create');
  /** Enlaces "Administrar colores / longitudes / cajas", solo para quien puede ver esas páginas. */
  protected readonly variationLinks: VariationLinks | null = inject(CurrentSession).hasPermission('product-options.read')
    ? {
        colors: PRODUCT_OPTIONS_URLS.colors,
        stemLengths: PRODUCT_OPTIONS_URLS['stem-lengths'],
        boxTypes: PRODUCT_OPTIONS_URLS['box-types'],
      }
    : null;
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  /** Parámetro de ruta (withComponentInputBinding): 'new' o el id del producto. */
  readonly id = input<string>('new');

  protected readonly listUrl = PRODUCTS_URL;
  protected readonly categoriesUrl = '/categories';
  protected readonly limits = PRODUCT_LIMITS;
  protected readonly maxImages = MAX_PRODUCT_IMAGES;
  protected readonly acceptedTypes = IMAGE_UPLOAD_RULES.types.join(',');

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

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(PRODUCT_LIMITS.name)]],
    isActive: [true],
    isBestSeller: [false],
    categoryId: [null as string | null],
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

  protected readonly missingSavedCategory = computed(() => {
    const saved = this.product()?.category;
    return saved && !this.categoryOptions().some((o) => o.id === saved.id) ? saved : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokeNew(this.gallery()));
    // Último tramo de la ruta en la barra superior: Catálogo › Productos › <nombre>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.loaded() ? (this.isNew() ? 'Nuevo producto' : (this.product()?.name ?? null)) : null));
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

  protected async save(): Promise<void> {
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
    this.form.reset(contentOf(product ?? EMPTY_PRODUCT));
    resetVariations(this.form.controls.variations, this.fb, variationsOf(product));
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

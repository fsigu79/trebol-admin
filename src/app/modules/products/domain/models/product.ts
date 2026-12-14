import { DomainError } from '@shared/domain/domain-error';

/** Foto ya guardada de un producto. */
export interface ProductImage {
  id: string;
  url: string;
}

export interface ProductContent {
  name: string;
  /** Solo los activos se muestran en el sitio. Activo exige al menos una foto. */
  isActive: boolean;
  /** Sale en la sección "Best Sellers" del home (si además está activo). */
  isBestSeller: boolean;
  /** Categoría asignada (Catálogo › Categorías), o null. */
  categoryId: string | null;
}

/** Una categoría elegible en el editor. */
export interface CategoryOption {
  id: string;
  name: string;
  /** false: desactivada (no se ofrece para asignar; el sitio no muestra su nombre). */
  isActive?: boolean;
}

/** Un color asignado al producto. */
export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  /** false: desactivado en el catálogo (el producto lo conserva). */
  isActive: boolean;
}

/** Una longitud de tallo asignada al producto. */
export interface ProductStemLength {
  id: string;
  label: string;
  detail: string | null;
  isActive: boolean;
}

/** Un tipo de caja elegible o asignado (sin la cantidad de tallos). */
export interface BoxTypeOption {
  id: string;
  name: string;
  detail: string | null;
  isActive: boolean;
}

/** Una caja del producto: el tipo y cuántos tallos lleva. */
export interface ProductBox {
  boxTypeId: string;
  name: string;
  detail: string | null;
  isActive: boolean;
  stemsPerBox: number;
}

export interface ProductBoxInput {
  boxTypeId: string;
  stemsPerBox: number;
}

/** Variaciones del producto tal como se envían: ids en orden (posición = orden). */
export interface ProductVariations {
  colorIds: string[];
  stemLengthIds: string[];
  boxes: ProductBoxInput[];
}

/** Una fila de "Detalles" en la página del producto (p. ej. "Vase Life" → "Up to 15 days"). */
export interface ProductSpec {
  label: string;
  value: string;
}

/** Lo que muestra la página pública del producto (`/shop-all/<slug>`), además del nombre y las fotos. */
export interface ProductPageContent {
  /** Identificador de la URL pública, único entre productos. */
  slug: string;
  /** Frase corta bajo el nombre; null = sin subtítulo. */
  subtitle: string | null;
  /** Texto plano; los párrafos se separan con una línea en blanco. null = sin descripción. */
  description: string | null;
  /** Filas de "Detalles", en orden. */
  specs: ProductSpec[];
}

/**
 * Lo que aceptan el POST y el PUT: el contenido y, si se incluyen, las variaciones y la página.
 * Un campo omitido conserva su valor actual (al crear: slug a partir del nombre, sin subtítulo,
 * descripción ni detalles); uno incluido lo reemplaza.
 */
export type ProductWrite = ProductContent & Partial<ProductVariations> & Partial<ProductPageContent>;

export interface Product extends ProductContent, ProductPageContent {
  id: string;
  /** Orden en el catálogo y en Best Sellers: 0 = primero. */
  position: number;
  /** En orden: la primera es la principal. */
  images: ProductImage[];
  /** La categoría de `categoryId`, con su nombre. */
  category: CategoryOption | null;
  /** En el orden elegido. */
  colors: ProductColor[];
  /** En el orden del catálogo. */
  stemLengths: ProductStemLength[];
  /** En orden; una caja puede repetirse con otra cantidad de tallos. */
  boxes: ProductBox[];
  updatedAt: Date;
}

/** Igual que el backend. */
export const MAX_PRODUCT_IMAGES = 8;
export const PRODUCT_LIMITS = {
  name: 120,
  slug: 120,
  subtitle: 160,
  description: 2000,
  specs: 20,
  specLabel: 60,
  specValue: 120,
} as const;

/** Formato del slug (igual que el backend): minúsculas, números y guiones entre palabras. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Tramo de la ruta pública para los productos sin categoría. */
export const NO_CATEGORY_PATH = 'shop-all';

/**
 * Tramo inicial de la página del producto en el sitio: `/<slug de la categoría>/`, o `/shop-all/` sin
 * categoría. El slug de la categoría sale de su nombre, con las mismas reglas que el del producto.
 */
export function productPagePrefix(categoryName: string | null | undefined): string {
  return `/${(categoryName && slugify(categoryName)) || NO_CATEGORY_PATH}/`;
}

/** Ruta de la página del producto en el sitio público. */
export const productPagePath = (slug: string, categoryName?: string | null): string =>
  `${productPagePrefix(categoryName)}${slug}`;

/** Código del error "ese slug ya lo usa otro producto" (409 del backend). */
export const PRODUCT_SLUG_TAKEN = 'PRODUCT_SLUG_TAKEN';

/** Las filas habituales de "Detalles" (en inglés, como el sitio): se ofrecen con el valor vacío. */
export const USUAL_SPEC_LABELS = ['Type', 'Vase Life', 'Bud Size', 'Bud Diameter', 'Petal Count', 'Role'] as const;

/** Resultado de consultar si un slug está libre. */
export interface SlugAvailability {
  /** El slug como lo guardaría el backend (recortado y en minúsculas). */
  slug: string;
  valid: boolean;
  available: boolean;
}

/**
 * El slug que el backend genera a partir de un nombre: minúsculas, sin acentos, '&' → 'and',
 * lo demás que no sea letra o número → '-', sin guiones en los extremos, hasta 120 caracteres.
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, PRODUCT_LIMITS.slug)
    .replace(/-+$/, '');
}

/** Lo que se escribió a mano, ordenado sin reinterpretarlo: sin espacios en los extremos, en minúsculas y con guiones por espacios. */
export const tidySlug = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, '-');

export const isValidSlug = (slug: string): boolean => slug.length <= PRODUCT_LIMITS.slug && SLUG_PATTERN.test(slug);

/** La página del producto tal como está guardada (vacía, si es nuevo). */
export function pageOf(product: Product | null): ProductPageContent {
  return {
    slug: product?.slug ?? '',
    subtitle: product?.subtitle ?? null,
    description: product?.description ?? null,
    specs: (product?.specs ?? []).map(({ label, value }) => ({ label, value })),
  };
}

/** Valida y limpia la página antes de enviarla. Texto vacío = null. */
export function normalizeProductPage(page: ProductPageContent): ProductPageContent {
  const slug = tidySlug(page.slug);
  if (!slug) throw new DomainError('La URL del producto es obligatoria', 'PRODUCT_SLUG_REQUIRED');
  if (!isValidSlug(slug)) {
    throw new DomainError(
      `La URL solo admite minúsculas, números y guiones entre palabras (hasta ${PRODUCT_LIMITS.slug} caracteres)`,
      'PRODUCT_SLUG_INVALID',
    );
  }
  const subtitle = page.subtitle?.trim() || null;
  if (subtitle && subtitle.length > PRODUCT_LIMITS.subtitle) {
    throw new DomainError(`El subtítulo admite hasta ${PRODUCT_LIMITS.subtitle} caracteres`, 'PRODUCT_SUBTITLE_TOO_LONG');
  }
  const description = page.description?.trim() || null;
  if (description && description.length > PRODUCT_LIMITS.description) {
    throw new DomainError(
      `La descripción admite hasta ${PRODUCT_LIMITS.description} caracteres`,
      'PRODUCT_DESCRIPTION_TOO_LONG',
    );
  }
  if (page.specs.length > PRODUCT_LIMITS.specs) {
    throw new DomainError(`Se admiten hasta ${PRODUCT_LIMITS.specs} detalles`, 'PRODUCT_TOO_MANY_SPECS');
  }
  const specs = page.specs.map(({ label, value }) => ({ label: label.trim(), value: value.trim() }));
  for (const spec of specs) {
    if (!spec.label || !spec.value) {
      throw new DomainError('Cada detalle necesita su nombre y su valor', 'PRODUCT_SPEC_REQUIRED');
    }
    if (spec.label.length > PRODUCT_LIMITS.specLabel || spec.value.length > PRODUCT_LIMITS.specValue) {
      throw new DomainError(
        `Cada detalle admite hasta ${PRODUCT_LIMITS.specLabel} caracteres en el nombre y ${PRODUCT_LIMITS.specValue} en el valor`,
        'PRODUCT_SPEC_TOO_LONG',
      );
    }
  }
  return { slug, subtitle, description, specs };
}

export const EMPTY_PRODUCT: ProductContent = { name: '', isActive: true, isBestSeller: false, categoryId: null };

/**
 * Solo el contenido editable: el PUT del backend reemplaza estos campos, así que se envían completos.
 * Sin las variaciones ni la página (slug, subtítulo, descripción, detalles) a propósito: al omitirlas
 * el backend las conserva (los switches de la lista de productos usan esto y no deben tocarlas).
 */
export function contentOf(product: ProductContent): ProductContent {
  return {
    name: product.name,
    isActive: product.isActive,
    isBestSeller: product.isBestSeller,
    categoryId: product.categoryId,
  };
}

/** Igual que el backend. */
export const STEMS_PER_BOX = { min: 1, max: 10000 } as const;

export const isValidStemsPerBox = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= STEMS_PER_BOX.min && n <= STEMS_PER_BOX.max;

/** Las variaciones guardadas del producto, como se envían. */
export function variationsOf(product: Product | null): ProductVariations {
  return {
    colorIds: (product?.colors ?? []).map((c) => c.id),
    stemLengthIds: (product?.stemLengths ?? []).map((s) => s.id),
    boxes: (product?.boxes ?? []).map(({ boxTypeId, stemsPerBox }) => ({ boxTypeId, stemsPerBox })),
  };
}

/** Índices de las cajas que repiten tipo y cantidad de una anterior. */
export function duplicateBoxIndexes(boxes: readonly { boxTypeId: string | null; stemsPerBox: number | null }[]): number[] {
  const seen = new Set<string>();
  const duplicates: number[] = [];
  boxes.forEach((box, i) => {
    if (!box.boxTypeId || box.stemsPerBox === null) return;
    const key = `${box.boxTypeId}|${box.stemsPerBox}`;
    if (seen.has(key)) duplicates.push(i);
    seen.add(key);
  });
  return duplicates;
}

export function normalizeVariations(variations: ProductVariations): ProductVariations {
  for (const box of variations.boxes) {
    if (!box.boxTypeId) throw new DomainError('Elige el tipo de cada caja', 'PRODUCT_BOX_TYPE_REQUIRED');
    if (!isValidStemsPerBox(box.stemsPerBox)) {
      throw new DomainError(
        `La cantidad de tallos por caja debe ser un número entero entre ${STEMS_PER_BOX.min} y ${STEMS_PER_BOX.max}`,
        'PRODUCT_BOX_STEMS_INVALID',
      );
    }
  }
  if (duplicateBoxIndexes(variations.boxes).length) {
    throw new DomainError('Hay cajas repetidas con la misma cantidad de tallos', 'PRODUCT_BOX_DUPLICATED');
  }
  return {
    colorIds: [...new Set(variations.colorIds)],
    stemLengthIds: [...new Set(variations.stemLengthIds)],
    boxes: variations.boxes.map(({ boxTypeId, stemsPerBox }) => ({ boxTypeId, stemsPerBox })),
  };
}

/**
 * Lo que se ofrece en el editor: las opciones activas del catálogo, más las que el producto ya tiene
 * aunque estén desactivadas (o no hayan cargado), al final.
 */
export function choicesFor<T extends { id: string; isActive: boolean }>(catalog: readonly T[], assigned: readonly T[]): T[] {
  const assignedIds = new Set(assigned.map((a) => a.id));
  const choices = catalog.filter((o) => o.isActive || assignedIds.has(o.id));
  const known = new Set(choices.map((o) => o.id));
  for (const option of assigned) {
    if (known.has(option.id)) continue;
    known.add(option.id);
    choices.push(option);
  }
  return choices;
}

/** Lo que verá el sitio: en Best Sellers solo si está activo y marcado. */
export const showsInBestSellers = (p: ProductContent): boolean => p.isActive && p.isBestSeller;

/** Una foto de la galería mientras se edita: ya guardada, o elegida y pendiente de subir. */
export type GalleryItem =
  | { kind: 'saved'; id: string; url: string }
  | { kind: 'new'; id: string; url: string; file: Blob };

export function normalizeProductContent(content: ProductContent): ProductContent {
  const name = content.name.trim();
  if (!name) throw new DomainError('El nombre es obligatorio', 'PRODUCT_NAME_REQUIRED');
  if (name.length > PRODUCT_LIMITS.name) {
    throw new DomainError(`El nombre admite hasta ${PRODUCT_LIMITS.name} caracteres`, 'PRODUCT_NAME_TOO_LONG');
  }
  return { name, isActive: content.isActive, isBestSeller: content.isBestSeller, categoryId: content.categoryId ?? null };
}

export function assertValidGallery(gallery: readonly GalleryItem[], isActive: boolean): void {
  if (gallery.length > MAX_PRODUCT_IMAGES) {
    throw new DomainError(`Un producto admite hasta ${MAX_PRODUCT_IMAGES} fotos`, 'PRODUCT_TOO_MANY_IMAGES');
  }
  if (isActive && gallery.length === 0) {
    throw new DomainError(
      'Agrega al menos una foto para activar el producto: sin foto no se puede mostrar en el sitio.',
      'PRODUCT_ACTIVE_WITHOUT_IMAGES',
    );
  }
}

/** La galería tal como está guardada. */
export function galleryOf(product: Product | null): GalleryItem[] {
  return (product?.images ?? []).map((image) => ({ kind: 'saved', id: image.id, url: image.url }));
}

/** ¿La galería en edición difiere de la guardada (fotos nuevas, quitadas o reordenadas)? */
export function galleryChanged(product: Product | null, gallery: readonly GalleryItem[]): boolean {
  const saved = (product?.images ?? []).map((i) => i.id);
  return gallery.length !== saved.length || gallery.some((item, i) => item.kind === 'new' || item.id !== saved[i]);
}

/** La lista con el elemento de `from` movido a `to`. */
export function moveInList<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) {
    throw new DomainError('No se puede mover el elemento fuera de la lista', 'MOVE_OUT_OF_RANGE');
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

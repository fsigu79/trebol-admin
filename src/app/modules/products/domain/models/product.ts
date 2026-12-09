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

/**
 * Lo que aceptan el POST y el PUT: el contenido y, si se incluyen, las variaciones.
 * Una variación omitida conserva su valor actual; una incluida lo reemplaza.
 */
export type ProductWrite = ProductContent & Partial<ProductVariations>;

export interface Product extends ProductContent {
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
export const PRODUCT_LIMITS = { name: 120 } as const;

export const EMPTY_PRODUCT: ProductContent = { name: '', isActive: true, isBestSeller: false, categoryId: null };

/**
 * Solo el contenido editable: el PUT del backend reemplaza estos campos, así que se envían completos.
 * Sin las variaciones a propósito: al omitirlas el backend las conserva (los switches de la lista
 * de productos usan esto y no deben tocarlas).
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

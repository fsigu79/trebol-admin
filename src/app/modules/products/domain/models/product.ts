import { DomainError } from '@shared/domain/domain-error';

/** A product's already-saved photo. */
export interface ProductImage {
  id: string;
  url: string;
}

export interface ProductContent {
  name: string;
  /** Only active ones show on the site. Active requires at least one photo. */
  isActive: boolean;
  /** Appears in the home page "Best Sellers" section (if also active). */
  isBestSeller: boolean;
  /** Assigned category (Catalog › Categories), or null. */
  categoryId: string | null;
}

/** A category selectable in the editor. */
export interface CategoryOption {
  id: string;
  name: string;
  /** false: inactive (not offered for assigning; the site doesn't show its name). */
  isActive?: boolean;
}

/** A color assigned to the product. */
export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  /** false: inactive in the catalog (the product keeps it). */
  isActive: boolean;
}

/** A stem length assigned to the product. */
export interface ProductStemLength {
  id: string;
  label: string;
  detail: string | null;
  isActive: boolean;
}

/** A box type, selectable or assigned (without the stem count). */
export interface BoxTypeOption {
  id: string;
  name: string;
  detail: string | null;
  isActive: boolean;
}

/**
 * A product box: the type and how many stems it holds. Flowers sold by the bunch also have
 * stems per bunch (25 per bunch × 14 bunches = 350 stems); null otherwise.
 */
export interface ProductBox {
  boxTypeId: string;
  name: string;
  detail: string | null;
  isActive: boolean;
  stemsPerBox: number;
  stemsPerBunch: number | null;
}

export interface ProductBoxInput {
  boxTypeId: string;
  stemsPerBox: number;
  /** Missing or null: not sold by the bunch. */
  stemsPerBunch?: number | null;
}

/** Product variations as sent: ids in order (position = order). */
export interface ProductVariations {
  colorIds: string[];
  stemLengthIds: string[];
  boxes: ProductBoxInput[];
}

/** A "Details" row on the product page (e.g. "Vase Life" → "Up to 15 days"). */
export interface ProductSpec {
  label: string;
  value: string;
}

/** What the public product page (`/shop-all/<slug>`) shows, besides the name and photos. */
export interface ProductPageContent {
  /** Public URL identifier, unique across products. */
  slug: string;
  /** Short phrase under the name; null = no subtitle. */
  subtitle: string | null;
  /** Short description. Plain text; paragraphs are separated by a blank line. null = none. */
  description: string | null;
  /** Long description, below the details. Plain text; paragraphs separated by a blank line. null = none. */
  longDescription: string | null;
  /** "Details" rows, in order. */
  specs: ProductSpec[];
}

/**
 * What POST and PUT accept: the content and, if included, the variations and the page.
 * An omitted field keeps its current value (on create: slug from the name, no subtitle,
 * description or details); an included one replaces it.
 */
export type ProductWrite = ProductContent & Partial<ProductVariations> & Partial<ProductPageContent>;

export interface Product extends ProductContent, ProductPageContent {
  id: string;
  /** Order in the catalog and in Best Sellers: 0 = first. */
  position: number;
  /** In order: the first one is the main one. */
  images: ProductImage[];
  /** The `categoryId` category, with its name. */
  category: CategoryOption | null;
  /** In the chosen order. */
  colors: ProductColor[];
  /** In catalog order. */
  stemLengths: ProductStemLength[];
  /** In order; a box can repeat with a different stem count. */
  boxes: ProductBox[];
  updatedAt: Date;
}

/** Same as the backend. */
export const MAX_PRODUCT_IMAGES = 8;

/** Below this many photos the product list flags the product (a customer sees too little of it). */
export const MIN_RECOMMENDED_PHOTOS = 3;
export const PRODUCT_LIMITS = {
  name: 120,
  slug: 120,
  subtitle: 160,
  description: 2000,
  longDescription: 6000,
  specs: 20,
  specLabel: 60,
  specValue: 120,
} as const;

/** Slug format (same as the backend): lowercase letters, numbers and hyphens between words. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public path segment for products without a category. */
export const NO_CATEGORY_PATH = 'shop-all';

/**
 * Leading segment of the product page on the site: `/<category slug>/`, or `/shop-all/` without a
 * category. The category slug comes from its name, with the same rules as the product's.
 */
export function productPagePrefix(categoryName: string | null | undefined): string {
  return `/${(categoryName && slugify(categoryName)) || NO_CATEGORY_PATH}/`;
}

/** Path of the product page on the public site. */
export const productPagePath = (slug: string, categoryName?: string | null): string =>
  `${productPagePrefix(categoryName)}${slug}`;

/** Error code for "another product already uses that slug" (backend 409). */
export const PRODUCT_SLUG_TAKEN = 'PRODUCT_SLUG_TAKEN';

/** The usual "Details" rows (in English, like the site): offered with an empty value. */
export const USUAL_SPEC_LABELS = ['Type', 'Vase Life', 'Bud Size', 'Bud Diameter', 'Petal Count', 'Role'] as const;

/** Result of checking whether a slug is free. */
export interface SlugAvailability {
  /** The slug as the backend would store it (trimmed and lowercase). */
  slug: string;
  valid: boolean;
  available: boolean;
}

/**
 * The slug the backend generates from a name: lowercase, no accents, '&' → 'and',
 * anything else that isn't a letter or number → '-', no leading/trailing hyphens, up to 120 characters.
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

/** What was typed by hand, tidied without reinterpreting it: trimmed, lowercase and with hyphens for spaces. */
export const tidySlug = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, '-');

export const isValidSlug = (slug: string): boolean => slug.length <= PRODUCT_LIMITS.slug && SLUG_PATTERN.test(slug);

/** The product page as saved (empty, if new). */
export function pageOf(product: Product | null): ProductPageContent {
  return {
    slug: product?.slug ?? '',
    subtitle: product?.subtitle ?? null,
    description: product?.description ?? null,
    longDescription: product?.longDescription ?? null,
    specs: (product?.specs ?? []).map(({ label, value }) => ({ label, value })),
  };
}

/** Validates and cleans up the page before sending it. Empty text = null. */
export function normalizeProductPage(page: ProductPageContent): ProductPageContent {
  const slug = tidySlug(page.slug);
  if (!slug) throw new DomainError('Product URL is required', 'PRODUCT_SLUG_REQUIRED');
  if (!isValidSlug(slug)) {
    throw new DomainError(
      `URL can only contain lowercase letters, numbers and hyphens between words (up to ${PRODUCT_LIMITS.slug} characters)`,
      'PRODUCT_SLUG_INVALID',
    );
  }
  const subtitle = page.subtitle?.trim() || null;
  if (subtitle && subtitle.length > PRODUCT_LIMITS.subtitle) {
    throw new DomainError(`Subtitle can be up to ${PRODUCT_LIMITS.subtitle} characters`, 'PRODUCT_SUBTITLE_TOO_LONG');
  }
  const description = page.description?.trim() || null;
  if (description && description.length > PRODUCT_LIMITS.description) {
    throw new DomainError(
      `Description can be up to ${PRODUCT_LIMITS.description} characters`,
      'PRODUCT_DESCRIPTION_TOO_LONG',
    );
  }
  const longDescription = page.longDescription?.trim() || null;
  if (longDescription && longDescription.length > PRODUCT_LIMITS.longDescription) {
    throw new DomainError(
      `Long description can be up to ${PRODUCT_LIMITS.longDescription} characters`,
      'PRODUCT_LONG_DESCRIPTION_TOO_LONG',
    );
  }
  if (page.specs.length > PRODUCT_LIMITS.specs) {
    throw new DomainError(`Up to ${PRODUCT_LIMITS.specs} details are allowed`, 'PRODUCT_TOO_MANY_SPECS');
  }
  const specs = page.specs.map(({ label, value }) => ({ label: label.trim(), value: value.trim() }));
  for (const spec of specs) {
    if (!spec.label || !spec.value) {
      throw new DomainError('Each detail needs a name and a value', 'PRODUCT_SPEC_REQUIRED');
    }
    if (spec.label.length > PRODUCT_LIMITS.specLabel || spec.value.length > PRODUCT_LIMITS.specValue) {
      throw new DomainError(
        `Each detail can have up to ${PRODUCT_LIMITS.specLabel} characters in the name and ${PRODUCT_LIMITS.specValue} in the value`,
        'PRODUCT_SPEC_TOO_LONG',
      );
    }
  }
  return { slug, subtitle, description, longDescription, specs };
}

export const EMPTY_PRODUCT: ProductContent = { name: '', isActive: true, isBestSeller: false, categoryId: null };

/**
 * Only the editable content: the backend PUT replaces these fields, so they're sent in full.
 * Without the variations or the page (slug, subtitle, description, details) on purpose: when omitted
 * the backend keeps them (the product list switches use this and must not touch them).
 */
export function contentOf(product: ProductContent): ProductContent {
  return {
    name: product.name,
    isActive: product.isActive,
    isBestSeller: product.isBestSeller,
    categoryId: product.categoryId,
  };
}

/** Same as the backend. */
export const STEMS_PER_BOX = { min: 1, max: 10000 } as const;

export const isValidStemsPerBox = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= STEMS_PER_BOX.min && n <= STEMS_PER_BOX.max;

/** The product's saved variations, as sent. */
export function variationsOf(product: Product | null): ProductVariations {
  return {
    colorIds: (product?.colors ?? []).map((c) => c.id),
    stemLengthIds: (product?.stemLengths ?? []).map((s) => s.id),
    boxes: (product?.boxes ?? []).map(({ boxTypeId, stemsPerBox, stemsPerBunch }) => ({
      boxTypeId,
      stemsPerBox,
      stemsPerBunch,
    })),
  };
}

/** Stems per bunch is optional; when given, a whole number that divides the stems per box. */
export const isValidStemsPerBunch = (perBunch: number | null | undefined, perBox: number | null): boolean =>
  perBunch == null ||
  (Number.isInteger(perBunch) && perBunch >= 1 && (perBox === null || (perBox > 0 && perBox % perBunch === 0)));

/** Indexes of boxes that repeat the type and count of an earlier one. */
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
    if (!box.boxTypeId) throw new DomainError('Choose the type of each box', 'PRODUCT_BOX_TYPE_REQUIRED');
    if (!isValidStemsPerBox(box.stemsPerBox)) {
      throw new DomainError(
        `Stems per box must be a whole number between ${STEMS_PER_BOX.min} and ${STEMS_PER_BOX.max}`,
        'PRODUCT_BOX_STEMS_INVALID',
      );
    }
    if (!isValidStemsPerBunch(box.stemsPerBunch, box.stemsPerBox)) {
      throw new DomainError(
        'Stems per bunch must be a whole number that divides the stems per box',
        'PRODUCT_BOX_BUNCH_INVALID',
      );
    }
  }
  if (duplicateBoxIndexes(variations.boxes).length) {
    throw new DomainError('Some boxes are repeated with the same stem count', 'PRODUCT_BOX_DUPLICATED');
  }
  return {
    colorIds: [...new Set(variations.colorIds)],
    stemLengthIds: [...new Set(variations.stemLengthIds)],
    boxes: variations.boxes.map(({ boxTypeId, stemsPerBox, stemsPerBunch }) => ({
      boxTypeId,
      stemsPerBox,
      stemsPerBunch: stemsPerBunch ?? null,
    })),
  };
}

/**
 * What the editor offers: the catalog's active options, plus the ones the product already has
 * even if inactive (or not loaded), at the end.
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

/** What the site will show: in Best Sellers only if active and marked. */
export const showsInBestSellers = (p: ProductContent): boolean => p.isActive && p.isBestSeller;

/** A gallery photo while editing: already saved, or picked and pending upload. */
export type GalleryItem =
  | { kind: 'saved'; id: string; url: string }
  | { kind: 'new'; id: string; url: string; file: Blob };

export function normalizeProductContent(content: ProductContent): ProductContent {
  const name = content.name.trim();
  if (!name) throw new DomainError('Name is required', 'PRODUCT_NAME_REQUIRED');
  if (name.length > PRODUCT_LIMITS.name) {
    throw new DomainError(`Name can be up to ${PRODUCT_LIMITS.name} characters`, 'PRODUCT_NAME_TOO_LONG');
  }
  return { name, isActive: content.isActive, isBestSeller: content.isBestSeller, categoryId: content.categoryId ?? null };
}

export function assertValidGallery(gallery: readonly GalleryItem[], isActive: boolean): void {
  if (gallery.length > MAX_PRODUCT_IMAGES) {
    throw new DomainError(`A product can have up to ${MAX_PRODUCT_IMAGES} photos`, 'PRODUCT_TOO_MANY_IMAGES');
  }
  if (isActive && gallery.length === 0) {
    throw new DomainError(
      "Add at least one photo to activate the product: without a photo it can't be shown on the site.",
      'PRODUCT_ACTIVE_WITHOUT_IMAGES',
    );
  }
}

/** The gallery as saved. */
export function galleryOf(product: Product | null): GalleryItem[] {
  return (product?.images ?? []).map((image) => ({ kind: 'saved', id: image.id, url: image.url }));
}

/** Does the gallery being edited differ from the saved one (new, removed or reordered photos)? */
export function galleryChanged(product: Product | null, gallery: readonly GalleryItem[]): boolean {
  const saved = (product?.images ?? []).map((i) => i.id);
  return gallery.length !== saved.length || gallery.some((item, i) => item.kind === 'new' || item.id !== saved[i]);
}

/** The list with the item at `from` moved to `to`. */
export function moveInList<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) {
    throw new DomainError("Can't move the item outside the list", 'MOVE_OUT_OF_RANGE');
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

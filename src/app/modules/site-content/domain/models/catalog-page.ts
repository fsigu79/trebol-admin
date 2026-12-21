import { DomainError } from '@shared/domain/domain-error';

/**
 * Catalog banner (/shop-all and each category). The title is the "All Products" heading;
 * with a category or a search the site shows that name instead, with the same subtitle and image.
 */
export interface CatalogPageContent {
  banner: { title: string; subtitle: string };
}

export interface CatalogPage extends CatalogPageContent {
  /** null = no custom banner: the site uses its default one. */
  bannerImageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const CATALOG_LIMITS = { bannerTitle: 80, bannerSubtitle: 300 } as const;

/** Trims the texts; the title is required. */
export function normalizeCatalogPageContent(c: CatalogPageContent): CatalogPageContent {
  const out = { banner: { title: c.banner.title.trim(), subtitle: c.banner.subtitle.trim() } };
  if (!out.banner.title) throw new DomainError('The banner needs a title', 'CATALOG_REQUIRED');
  return out;
}

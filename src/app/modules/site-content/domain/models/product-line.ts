import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** The editable part of an "Explore Our Product Lines" card. */
export interface ProductLineContent {
  name: string;
  /** Where the card links to. */
  href: string;
  /** Link text, e.g. "View products". */
  linkLabel: string;
  /** Only active ones are shown on the site. */
  isActive: boolean;
}

export interface ProductLine extends ProductLineContent {
  id: string;
  /** Order in the grid: 0 = first. */
  position: number;
  /** null = no custom image (the site uses its own). */
  imageUrl: string | null;
  updatedAt: Date;
}

/** Section title and description. */
export interface ProductLinesHeader {
  title: string;
  text: string;
}

/** The site grid has 4 slots (same as the backend). */
export const MAX_PRODUCT_LINES = 4;

/** Same limits the backend validates. */
export const PRODUCT_LINE_LIMITS = { name: 60, href: 500, linkLabel: 40, title: 120, text: 400 } as const;

/** Where each position sits in the site grid: [tall] [2 stacked] [tall]. */
export const GRID_SLOTS = ['Left column (tall)', 'Center top', 'Center bottom', 'Right column (tall)'];

export const EMPTY_PRODUCT_LINE: ProductLineContent = {
  name: '',
  href: '#product-lines',
  linkLabel: 'View products',
  isActive: true,
};

export function normalizeProductLineContent(input: ProductLineContent): ProductLineContent {
  const name = input.name.trim();
  const href = input.href.trim();
  const linkLabel = input.linkLabel.trim();
  if (!name) throw new DomainError('Name is required', 'PRODUCT_LINE_NAME_REQUIRED');
  if (name.length > PRODUCT_LINE_LIMITS.name) {
    throw new DomainError(`Name allows up to ${PRODUCT_LINE_LIMITS.name} characters`, 'PRODUCT_LINE_NAME_TOO_LONG');
  }
  if (!linkLabel) throw new DomainError('Link text is required', 'PRODUCT_LINE_LINK_LABEL_REQUIRED');
  if (linkLabel.length > PRODUCT_LINE_LIMITS.linkLabel) {
    throw new DomainError(
      `Link text allows up to ${PRODUCT_LINE_LIMITS.linkLabel} characters`,
      'PRODUCT_LINE_LINK_LABEL_TOO_LONG',
    );
  }
  if (href.length > PRODUCT_LINE_LIMITS.href || !isSafeHref(href)) {
    throw new DomainError('Link: must start with #, /, http(s)://, mailto: or tel:', 'PRODUCT_LINE_INVALID_HREF');
  }
  return { name, href, linkLabel, isActive: input.isActive };
}

export function normalizeProductLinesHeader(input: ProductLinesHeader): ProductLinesHeader {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new DomainError('Section title is required', 'PRODUCT_LINES_TITLE_REQUIRED');
  if (!text) throw new DomainError('Section description is required', 'PRODUCT_LINES_TEXT_REQUIRED');
  if (title.length > PRODUCT_LINE_LIMITS.title || text.length > PRODUCT_LINE_LIMITS.text) {
    throw new DomainError('The title or description is too long', 'PRODUCT_LINES_HEADER_TOO_LONG');
  }
  return { title, text };
}

export function canAddProductLine(count: number): boolean {
  return count < MAX_PRODUCT_LINES;
}

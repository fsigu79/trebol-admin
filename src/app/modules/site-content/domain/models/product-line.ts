import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** Lo editable de una tarjeta de "Explore Our Product Lines". */
export interface ProductLineContent {
  name: string;
  /** A dónde lleva la tarjeta. */
  href: string;
  /** Texto del enlace, p. ej. "View products". */
  linkLabel: string;
  /** Solo las activas se muestran en el sitio. */
  isActive: boolean;
}

export interface ProductLine extends ProductLineContent {
  id: string;
  /** Orden en la grilla: 0 = primera. */
  position: number;
  /** null = sin imagen propia (el sitio usa la suya). */
  imageUrl: string | null;
  updatedAt: Date;
}

/** Título y descripción de la sección. */
export interface ProductLinesHeader {
  title: string;
  text: string;
}

/** La grilla del sitio tiene 4 espacios (igual que el backend). */
export const MAX_PRODUCT_LINES = 4;

/** Mismos límites que valida el backend. */
export const PRODUCT_LINE_LIMITS = { name: 60, href: 500, linkLabel: 40, title: 120, text: 400 } as const;

/** Lugar de cada posición en la grilla del sitio: [alta] [2 apiladas] [alta]. */
export const GRID_SLOTS = ['Columna izquierda (alta)', 'Centro arriba', 'Centro abajo', 'Columna derecha (alta)'];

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
  if (!name) throw new DomainError('El nombre es obligatorio', 'PRODUCT_LINE_NAME_REQUIRED');
  if (name.length > PRODUCT_LINE_LIMITS.name) {
    throw new DomainError(`El nombre admite máximo ${PRODUCT_LINE_LIMITS.name} caracteres`, 'PRODUCT_LINE_NAME_TOO_LONG');
  }
  if (!linkLabel) throw new DomainError('El texto del enlace es obligatorio', 'PRODUCT_LINE_LINK_LABEL_REQUIRED');
  if (linkLabel.length > PRODUCT_LINE_LIMITS.linkLabel) {
    throw new DomainError(
      `El texto del enlace admite máximo ${PRODUCT_LINE_LIMITS.linkLabel} caracteres`,
      'PRODUCT_LINE_LINK_LABEL_TOO_LONG',
    );
  }
  if (href.length > PRODUCT_LINE_LIMITS.href || !isSafeHref(href)) {
    throw new DomainError('Enlace: debe empezar con #, /, http(s)://, mailto: o tel:', 'PRODUCT_LINE_INVALID_HREF');
  }
  return { name, href, linkLabel, isActive: input.isActive };
}

export function normalizeProductLinesHeader(input: ProductLinesHeader): ProductLinesHeader {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new DomainError('El título de la sección es obligatorio', 'PRODUCT_LINES_TITLE_REQUIRED');
  if (!text) throw new DomainError('La descripción de la sección es obligatoria', 'PRODUCT_LINES_TEXT_REQUIRED');
  if (title.length > PRODUCT_LINE_LIMITS.title || text.length > PRODUCT_LINE_LIMITS.text) {
    throw new DomainError('El título o la descripción son demasiado largos', 'PRODUCT_LINES_HEADER_TOO_LONG');
  }
  return { title, text };
}

export function canAddProductLine(count: number): boolean {
  return count < MAX_PRODUCT_LINES;
}

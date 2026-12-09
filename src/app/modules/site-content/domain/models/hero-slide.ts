import { DomainError } from '@shared/domain/domain-error';
import { SITE_IMAGE_RULES, assertValidSiteImage, isSafeHref, moveItem } from './site-rules';

export type { ImageFile } from './site-rules';
export { isSafeHref } from './site-rules';
/** Alias históricos del hero (mismas reglas que el resto del sitio). */
export const HERO_IMAGE_RULES = SITE_IMAGE_RULES;
export const assertValidHeroImage = assertValidSiteImage;
export const moveSlide = moveItem;

export interface CallToAction {
  label: string;
  href: string;
}

/** Lo editable de un slide del hero (carrusel) del home de trebol-web. */
export interface HeroSlideContent {
  title: string;
  text: string;
  primaryCta: CallToAction;
  secondaryCta: CallToAction;
  /** Solo los activos se muestran en el sitio. */
  isActive: boolean;
}

export interface HeroSlide extends HeroSlideContent {
  id: string;
  /** Orden en el carrusel: 0 = primero. */
  position: number;
  /** null = sin imagen propia. */
  imageUrl: string | null;
  updatedAt: Date;
}

/** Mismo máximo que el backend. */
export const MAX_HERO_SLIDES = 10;

/** Contenido inicial de un slide nuevo. */
export const EMPTY_HERO_SLIDE: HeroSlideContent = {
  title: '',
  text: '',
  primaryCta: { label: 'Explore Products', href: '#product-lines' },
  secondaryCta: { label: 'Request a quote', href: '#closing' },
  isActive: true,
};

/** Mismos límites que valida el backend (site-content.schemas.ts). */
export const HERO_LIMITS = { title: 120, text: 400, ctaLabel: 40, href: 500 } as const;

function normalizeCta(cta: CallToAction, field: string, code: string): CallToAction {
  const label = cta.label.trim();
  const href = cta.href.trim();
  if (!label) throw new DomainError(`${field}: el texto es obligatorio`, `${code}_LABEL_REQUIRED`);
  if (label.length > HERO_LIMITS.ctaLabel) {
    throw new DomainError(`${field}: máximo ${HERO_LIMITS.ctaLabel} caracteres`, `${code}_LABEL_TOO_LONG`);
  }
  if (href.length > HERO_LIMITS.href || !isSafeHref(href)) {
    throw new DomainError(
      `${field}: el enlace debe empezar con #, /, http(s)://, mailto: o tel:`,
      `${code}_INVALID_HREF`,
    );
  }
  return { label, href };
}

/** Limpia y valida el contenido antes de enviarlo. */
export function normalizeHeroSlideContent(input: HeroSlideContent): HeroSlideContent {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new DomainError('El título es obligatorio', 'HERO_TITLE_REQUIRED');
  if (title.length > HERO_LIMITS.title) {
    throw new DomainError(`El título admite máximo ${HERO_LIMITS.title} caracteres`, 'HERO_TITLE_TOO_LONG');
  }
  if (!text) throw new DomainError('La descripción es obligatoria', 'HERO_TEXT_REQUIRED');
  if (text.length > HERO_LIMITS.text) {
    throw new DomainError(`La descripción admite máximo ${HERO_LIMITS.text} caracteres`, 'HERO_TEXT_TOO_LONG');
  }
  return {
    title,
    text,
    primaryCta: normalizeCta(input.primaryCta, 'Botón principal', 'HERO_PRIMARY_CTA'),
    secondaryCta: normalizeCta(input.secondaryCta, 'Botón secundario', 'HERO_SECONDARY_CTA'),
    isActive: input.isActive,
  };
}

export function canAddSlide(count: number): boolean {
  return count < MAX_HERO_SLIDES;
}

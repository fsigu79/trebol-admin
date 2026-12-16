import { DomainError } from '@shared/domain/domain-error';
import { SITE_IMAGE_RULES, assertValidSiteImage, isSafeHref, moveItem } from './site-rules';

export type { ImageFile } from './site-rules';
export { isSafeHref } from './site-rules';
/** Legacy hero aliases (same rules as the rest of the site). */
export const HERO_IMAGE_RULES = SITE_IMAGE_RULES;
export const assertValidHeroImage = assertValidSiteImage;
export const moveSlide = moveItem;

export interface CallToAction {
  label: string;
  href: string;
}

/** The editable part of a hero slide (carousel) on the trebol-web home page. */
export interface HeroSlideContent {
  title: string;
  text: string;
  primaryCta: CallToAction;
  secondaryCta: CallToAction;
  /** Only active ones are shown on the site. */
  isActive: boolean;
}

export interface HeroSlide extends HeroSlideContent {
  id: string;
  /** Order in the carousel: 0 = first. */
  position: number;
  /** null = no custom image. */
  imageUrl: string | null;
  updatedAt: Date;
}

/** Same maximum as the backend. */
export const MAX_HERO_SLIDES = 10;

/** Initial content of a new slide. */
export const EMPTY_HERO_SLIDE: HeroSlideContent = {
  title: '',
  text: '',
  primaryCta: { label: 'Explore Products', href: '#product-lines' },
  secondaryCta: { label: 'Request a quote', href: '#closing' },
  isActive: true,
};

/** Same limits the backend validates (site-content.schemas.ts). */
export const HERO_LIMITS = { title: 120, text: 400, ctaLabel: 40, href: 500 } as const;

function normalizeCta(cta: CallToAction, field: string, code: string): CallToAction {
  const label = cta.label.trim();
  const href = cta.href.trim();
  if (!label) throw new DomainError(`${field}: the text is required`, `${code}_LABEL_REQUIRED`);
  if (label.length > HERO_LIMITS.ctaLabel) {
    throw new DomainError(`${field}: maximum ${HERO_LIMITS.ctaLabel} characters`, `${code}_LABEL_TOO_LONG`);
  }
  if (href.length > HERO_LIMITS.href || !isSafeHref(href)) {
    throw new DomainError(
      `${field}: the link must start with #, /, http(s)://, mailto: or tel:`,
      `${code}_INVALID_HREF`,
    );
  }
  return { label, href };
}

/** Cleans up and validates the content before sending it. */
export function normalizeHeroSlideContent(input: HeroSlideContent): HeroSlideContent {
  const title = input.title.trim();
  const text = input.text.trim();
  if (!title) throw new DomainError('Title is required', 'HERO_TITLE_REQUIRED');
  if (title.length > HERO_LIMITS.title) {
    throw new DomainError(`Title allows up to ${HERO_LIMITS.title} characters`, 'HERO_TITLE_TOO_LONG');
  }
  if (!text) throw new DomainError('Description is required', 'HERO_TEXT_REQUIRED');
  if (text.length > HERO_LIMITS.text) {
    throw new DomainError(`Description allows up to ${HERO_LIMITS.text} characters`, 'HERO_TEXT_TOO_LONG');
  }
  return {
    title,
    text,
    primaryCta: normalizeCta(input.primaryCta, 'Primary button', 'HERO_PRIMARY_CTA'),
    secondaryCta: normalizeCta(input.secondaryCta, 'Secondary button', 'HERO_SECONDARY_CTA'),
    isActive: input.isActive,
  };
}

export function canAddSlide(count: number): boolean {
  return count < MAX_HERO_SLIDES;
}

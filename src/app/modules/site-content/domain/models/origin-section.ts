import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** Home "Our Origin": eyebrow, title, text, a button and an image. */
export interface OriginContent {
  /** Small text above the title, e.g. "Our Origin". */
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
}

export interface OriginSection extends OriginContent {
  /** null = no custom image: the site uses its default one. */
  imageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const ORIGIN_LIMITS = { eyebrow: 40, title: 120, text: 600, ctaLabel: 40, ctaHref: 500 } as const;

export function normalizeOriginContent(content: OriginContent): OriginContent {
  const eyebrow = content.eyebrow.trim();
  const title = content.title.trim();
  const text = content.text.trim();
  const label = content.cta.label.trim();
  const href = content.cta.href.trim();
  if (!eyebrow || !title || !text || !label || !href) {
    throw new DomainError('Fill in the eyebrow, title, text and button', 'ORIGIN_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError('The button link must start with #, /, http(s)://, mailto: or tel:', 'ORIGIN_UNSAFE_HREF');
  }
  return { eyebrow, title, text, cta: { label, href } };
}

import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** Home certifications section: title, intro, button, background image and the list. */
export interface Certification {
  name: string;
  text: string;
}

export interface CertificationsContent {
  title: string;
  intro: string;
  cta: { label: string; href: string };
  /** In order; the site shows them in a 2-column grid. */
  items: Certification[];
}

export interface CertificationsSection extends CertificationsContent {
  /** null = no custom image: the site uses its default one. */
  imageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const MAX_CERTIFICATIONS = 4;
export const CERTIFICATIONS_LIMITS = {
  title: 120,
  intro: 600,
  ctaLabel: 40,
  ctaHref: 500,
  name: 60,
  text: 400,
} as const;

export function normalizeCertificationsContent(content: CertificationsContent): CertificationsContent {
  const title = content.title.trim();
  const intro = content.intro.trim();
  const label = content.cta.label.trim();
  const href = content.cta.href.trim();
  if (!title || !intro || !label || !href) {
    throw new DomainError('Fill in the title, intro and button', 'CERTIFICATIONS_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError(
      'The button link must start with #, /, http(s)://, mailto: or tel:',
      'CERTIFICATIONS_UNSAFE_HREF',
    );
  }
  if (content.items.length === 0) {
    throw new DomainError('Add at least one certification', 'CERTIFICATIONS_EMPTY');
  }
  if (content.items.length > MAX_CERTIFICATIONS) {
    throw new DomainError(`The section allows up to ${MAX_CERTIFICATIONS} certifications`, 'CERTIFICATIONS_LIMIT');
  }
  const items = content.items.map((item, i) => {
    const name = item.name.trim();
    const text = item.text.trim();
    if (!name || !text) {
      throw new DomainError(`Certification ${i + 1} needs a name and text`, 'CERTIFICATION_INCOMPLETE');
    }
    return { name, text };
  });
  return { title, intro, cta: { label, href }, items };
}

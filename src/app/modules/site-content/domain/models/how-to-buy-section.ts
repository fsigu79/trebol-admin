import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** Home "How to buy": title, text, image, button and the paths to buy. */
export interface HowToBuyPath {
  title: string;
  text: string;
}

export interface HowToBuyContent {
  title: string;
  text: string;
  cta: { label: string; href: string };
  /** In order; the site shows them in two columns. */
  items: HowToBuyPath[];
}

export interface HowToBuySection extends HowToBuyContent {
  /** null = no custom image: the site uses its default one. */
  imageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const MAX_HOW_TO_BUY_PATHS = 4;
export const HOW_TO_BUY_LIMITS = {
  title: 120,
  text: 600,
  ctaLabel: 40,
  ctaHref: 500,
  pathTitle: 80,
  pathText: 400,
} as const;

export function normalizeHowToBuyContent(content: HowToBuyContent): HowToBuyContent {
  const title = content.title.trim();
  const text = content.text.trim();
  const label = content.cta.label.trim();
  const href = content.cta.href.trim();
  if (!title || !text || !label || !href) {
    throw new DomainError('Fill in the title, text and button', 'HOW_TO_BUY_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError('The button link must start with #, /, http(s)://, mailto: or tel:', 'HOW_TO_BUY_UNSAFE_HREF');
  }
  if (content.items.length === 0) {
    throw new DomainError('Add at least one path', 'HOW_TO_BUY_EMPTY');
  }
  if (content.items.length > MAX_HOW_TO_BUY_PATHS) {
    throw new DomainError(`The section allows up to ${MAX_HOW_TO_BUY_PATHS} paths`, 'HOW_TO_BUY_LIMIT');
  }
  const items = content.items.map((item, i) => {
    const pathTitle = item.title.trim();
    const pathText = item.text.trim();
    if (!pathTitle || !pathText) {
      throw new DomainError(`Path ${i + 1} needs a title and text`, 'HOW_TO_BUY_PATH_INCOMPLETE');
    }
    return { title: pathTitle, text: pathText };
  });
  return { title, text, cta: { label, href }, items };
}

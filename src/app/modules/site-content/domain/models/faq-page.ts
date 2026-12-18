import { DomainError } from '@shared/domain/domain-error';

/**
 * "Frequently Asked Questions" page (/faq): banner, questions grouped by topic and closing.
 * The closing button always goes to the Contact page.
 */
export interface FaqItem {
  question: string;
  /** Plain text. */
  answer: string;
}

export interface FaqSection {
  title: string;
  items: FaqItem[];
}

export interface FaqPageContent {
  banner: { title: string; subtitle: string };
  sections: FaqSection[];
  closing: { title: string; text: string; ctaLabel: string };
}

export interface FaqPage extends FaqPageContent {
  /** null = no custom banner: the site uses its default one. */
  bannerImageUrl: string | null;
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const FAQ_LIMITS = {
  maxSections: 8,
  maxQuestions: 20,
  bannerTitle: 80,
  bannerSubtitle: 300,
  title: 120,
  question: 200,
  answer: 2000,
  text: 1000,
  label: 40,
} as const;

/** How the site turns a title or question into an id: case, accents and punctuation don't count. */
export const faqTextKey = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

/** Trims everything and checks what the backend checks; the form already marks empty fields. */
export function normalizeFaqPageContent(c: FaqPageContent): FaqPageContent {
  const L = FAQ_LIMITS;
  if (c.sections.length < 1 || c.sections.length > L.maxSections) {
    throw new DomainError(`The page allows 1 to ${L.maxSections} sections`, 'FAQ_COUNT');
  }
  if (c.sections.some((s) => s.items.length < 1 || s.items.length > L.maxQuestions)) {
    throw new DomainError(`Each section allows 1 to ${L.maxQuestions} questions`, 'FAQ_COUNT');
  }
  const out: FaqPageContent = {
    banner: { title: c.banner.title.trim(), subtitle: c.banner.subtitle.trim() },
    sections: c.sections.map((s) => ({
      title: s.title.trim(),
      items: s.items.map((i) => ({ question: i.question.trim(), answer: i.answer.trim() })),
    })),
    closing: { title: c.closing.title.trim(), text: c.closing.text.trim(), ctaLabel: c.closing.ctaLabel.trim() },
  };
  const texts = out.sections.flatMap((s) => [s.title, ...s.items.flatMap((i) => [i.question, i.answer])]);
  if ([out.banner.title, out.closing.title, out.closing.ctaLabel, ...texts].some((value) => !value)) {
    throw new DomainError('Fill in all the required fields', 'FAQ_REQUIRED');
  }
  const seen = new Set<string>();
  for (const text of out.sections.flatMap((s) => [s.title, ...s.items.map((i) => i.question)])) {
    const key = faqTextKey(text);
    if (seen.has(key)) throw new DomainError(`"${text}" is repeated: each section title and question must be unique`, 'FAQ_REPEATED');
    seen.add(key);
  }
  return out;
}

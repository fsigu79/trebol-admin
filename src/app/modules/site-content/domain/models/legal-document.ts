import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/**
 * Site legal documents (/privacy-policy, /terms-of-use). Each section body is text
 * with minimal formatting (as trebol-web interprets it):
 * - a blank line separates paragraphs; a single line break is a break within the paragraph;
 * - a block where every line starts with "- " is a bulleted list;
 * - `[text](/path)` is a link (to a site page, https://, mailto: or tel:).
 */
export type LegalDocumentKind = 'privacy-policy' | 'terms-of-use';

export const LEGAL_DOCUMENTS: Record<LegalDocumentKind, { label: string; sitePath: string }> = {
  'privacy-policy': { label: 'Privacy Policy', sitePath: '/privacy-policy' },
  'terms-of-use': { label: 'Terms of Use', sitePath: '/terms-of-use' },
};

export interface LegalSection {
  title: string;
  body: string;
}

export interface LegalDocumentContent {
  /** Banner title and subtitle. */
  title: string;
  subtitle: string;
  /**
   * Last updated date, 'YYYY-MM-DD'. The site shows it in English after
   * "Last updated:" ("December 14, 2026"). null: not chosen yet.
   */
  lastUpdated: string | null;
  sections: LegalSection[];
}

export interface LegalDocument extends LegalDocumentContent {
  /** null = never edited (default content). */
  updatedAt: Date | null;
}

/** Same as the backend. */
export const MAX_LEGAL_SECTIONS = 40;
export const LEGAL_LIMITS = {
  title: 80,
  subtitle: 200,
  sectionTitle: 120,
  sectionBody: 8000,
} as const;

const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;

/** `[text](target)` link targets the site wouldn't accept. */
export function unsafeLegalLinks(body: string): string[] {
  return [...body.matchAll(LINK)].map(([, , href]) => href).filter((href) => !isSafeHref(href));
}

/** Bracketed text that isn't a link ("[privacy email]"): details still to fill in. */
export function legalPlaceholders(content: Pick<LegalDocumentContent, 'sections'>): string[] {
  const texts = content.sections.map((s) => s.body.replace(LINK, ''));
  return [...new Set(texts.flatMap((t) => t.match(/\[[^\]\n]+\]/g) ?? []))];
}

/** Earliest date the backend accepts. */
export const MIN_LEGAL_DATE = '2000-01-01';

/** True if it's a real date in 'YYYY-MM-DD' format (rejects, e.g., 2026-02-30). */
export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Today in the editor's time zone, 'YYYY-MM-DD' (what an <input type="date"> expects). */
export function todayIsoDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 'YYYY-MM-DD' as the site shows it (in English): "December 14, 2026". Invalid: ''. */
export function formatLegalDate(iso: string | null): string {
  if (!iso || !isIsoDate(iso)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function normalizeLegalContent(content: LegalDocumentContent): LegalDocumentContent {
  const title = content.title.trim();
  const subtitle = content.subtitle.trim();
  const lastUpdated = content.lastUpdated?.trim() ?? '';
  if (!title || !lastUpdated) {
    throw new DomainError('Fill in the title and the last updated date', 'LEGAL_REQUIRED');
  }
  if (!isIsoDate(lastUpdated) || lastUpdated < MIN_LEGAL_DATE) {
    throw new DomainError('The last updated date is not valid', 'LEGAL_INVALID_DATE');
  }
  if (content.sections.length === 0) throw new DomainError('Add at least one section', 'LEGAL_EMPTY');
  if (content.sections.length > MAX_LEGAL_SECTIONS) {
    throw new DomainError(`The document allows up to ${MAX_LEGAL_SECTIONS} sections`, 'LEGAL_LIMIT');
  }
  const sections = content.sections.map((section, i) => {
    const sectionTitle = section.title.trim();
    const body = section.body.trim();
    if (!sectionTitle || !body) {
      throw new DomainError(`Section ${i + 1} needs a title and text`, 'LEGAL_SECTION_INCOMPLETE');
    }
    if (unsafeLegalLinks(body).length) {
      throw new DomainError(
        `Section ${i + 1}: links must go to /path, https://, mailto: or tel:`,
        'LEGAL_UNSAFE_LINK',
      );
    }
    return { title: sectionTitle, body };
  });
  return { title, subtitle, lastUpdated, sections };
}

/** A segment of a line; with `href`, it's a link. */
export interface LegalPreviewText {
  text: string;
  href?: string;
}
type Line = LegalPreviewText[];

/** Body blocks, for the preview (same as trebol-web). */
export type LegalPreviewBlock = { kind: 'paragraph'; lines: Line[] } | { kind: 'list'; items: Line[] };

/** A line with its links; a disallowed target stays as text (as on the site). */
export function previewLegalLine(line: string): Line {
  const parts: Line = [];
  let last = 0;
  for (const match of line.matchAll(LINK)) {
    const [whole, label, href] = match;
    if (!isSafeHref(href)) continue;
    if (match.index > last) parts.push({ text: line.slice(last, match.index) });
    parts.push({ text: label, href });
    last = match.index + whole.length;
  }
  if (last < line.length) parts.push({ text: line.slice(last) });
  return parts;
}

export function previewLegalBody(body: string): LegalPreviewBlock[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((chunk) => chunk.split('\n').map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .map((lines): LegalPreviewBlock =>
      lines.every((line) => line.startsWith('- '))
        ? { kind: 'list', items: lines.map((line) => previewLegalLine(line.slice(2).trim())) }
        : { kind: 'paragraph', lines: lines.map(previewLegalLine) },
    );
}

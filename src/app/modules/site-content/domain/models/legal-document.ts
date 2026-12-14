import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/**
 * Documentos legales del sitio (/privacy-policy, /terms-of-use). El cuerpo de cada sección es texto
 * con un formato mínimo (igual que lo interpreta trebol-web):
 * - una línea en blanco separa párrafos; un salto de línea simple es un salto dentro del párrafo;
 * - un bloque en el que todas las líneas empiezan con "- " es una lista con viñetas;
 * - `[texto](/ruta)` es un enlace (a una página del sitio, https://, mailto: o tel:).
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
  /** Título y subtítulo del banner. */
  title: string;
  subtitle: string;
  /** Texto tal cual se muestra tras "Last updated:" (p. ej. "December 14, 2026"). */
  lastUpdated: string;
  sections: LegalSection[];
}

export interface LegalDocument extends LegalDocumentContent {
  /** null = nunca se editó (contenido por defecto). */
  updatedAt: Date | null;
}

/** Igual que el backend. */
export const MAX_LEGAL_SECTIONS = 40;
export const LEGAL_LIMITS = {
  title: 80,
  subtitle: 200,
  lastUpdated: 60,
  sectionTitle: 120,
  sectionBody: 8000,
} as const;

const LINK = /\[([^\]\n]+)\]\(([^)\s]*)\)/g;

/** Destinos de enlaces `[texto](destino)` que el sitio no aceptaría. */
export function unsafeLegalLinks(body: string): string[] {
  return [...body.matchAll(LINK)].map(([, , href]) => href).filter((href) => !isSafeHref(href));
}

/** Textos entre corchetes que no son enlaces ("[privacy email]"): datos que faltan completar. */
export function legalPlaceholders(content: Pick<LegalDocumentContent, 'lastUpdated' | 'sections'>): string[] {
  const texts = [content.lastUpdated, ...content.sections.map((s) => s.body)].map((t) => t.replace(LINK, ''));
  return [...new Set(texts.flatMap((t) => t.match(/\[[^\]\n]+\]/g) ?? []))];
}

/** Fecha como la muestra el sitio (en inglés): "December 14, 2026". */
export function formatLegalDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function normalizeLegalContent(content: LegalDocumentContent): LegalDocumentContent {
  const title = content.title.trim();
  const subtitle = content.subtitle.trim();
  const lastUpdated = content.lastUpdated.trim();
  if (!title || !lastUpdated) {
    throw new DomainError('Completa el título y la fecha de actualización', 'LEGAL_REQUIRED');
  }
  if (content.sections.length === 0) throw new DomainError('Agrega al menos una sección', 'LEGAL_EMPTY');
  if (content.sections.length > MAX_LEGAL_SECTIONS) {
    throw new DomainError(`El documento admite hasta ${MAX_LEGAL_SECTIONS} secciones`, 'LEGAL_LIMIT');
  }
  const sections = content.sections.map((section, i) => {
    const sectionTitle = section.title.trim();
    const body = section.body.trim();
    if (!sectionTitle || !body) {
      throw new DomainError(`La sección ${i + 1} necesita título y texto`, 'LEGAL_SECTION_INCOMPLETE');
    }
    if (unsafeLegalLinks(body).length) {
      throw new DomainError(
        `Sección ${i + 1}: los enlaces deben ir a /ruta, https://, mailto: o tel:`,
        'LEGAL_UNSAFE_LINK',
      );
    }
    return { title: sectionTitle, body };
  });
  return { title, subtitle, lastUpdated, sections };
}

/** Un tramo de una línea; con `href`, es un enlace. */
export interface LegalPreviewText {
  text: string;
  href?: string;
}
type Line = LegalPreviewText[];

/** Bloques del cuerpo, para la vista previa (igual que trebol-web). */
export type LegalPreviewBlock = { kind: 'paragraph'; lines: Line[] } | { kind: 'list'; items: Line[] };

/** Una línea con sus enlaces; un destino no permitido queda como texto (como en el sitio). */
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

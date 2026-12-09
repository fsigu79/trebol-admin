import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** Sección de certificaciones del home: título, introducción, botón, imagen de fondo y la lista. */
export interface Certification {
  name: string;
  text: string;
}

export interface CertificationsContent {
  title: string;
  intro: string;
  cta: { label: string; href: string };
  /** En orden; el sitio las muestra en una grilla de 2 columnas. */
  items: Certification[];
}

export interface CertificationsSection extends CertificationsContent {
  /** null = sin imagen propia: el sitio usa la suya por defecto. */
  imageUrl: string | null;
  /** null = nunca se editó (contenido por defecto). */
  updatedAt: Date | null;
}

/** Igual que el backend. */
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
    throw new DomainError('Completa el título, la introducción y el botón', 'CERTIFICATIONS_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError(
      'El enlace del botón debe empezar con #, /, http(s)://, mailto: o tel:',
      'CERTIFICATIONS_UNSAFE_HREF',
    );
  }
  if (content.items.length === 0) {
    throw new DomainError('Agrega al menos una certificación', 'CERTIFICATIONS_EMPTY');
  }
  if (content.items.length > MAX_CERTIFICATIONS) {
    throw new DomainError(`La sección admite hasta ${MAX_CERTIFICATIONS} certificaciones`, 'CERTIFICATIONS_LIMIT');
  }
  const items = content.items.map((item, i) => {
    const name = item.name.trim();
    const text = item.text.trim();
    if (!name || !text) {
      throw new DomainError(`La certificación ${i + 1} necesita nombre y texto`, 'CERTIFICATION_INCOMPLETE');
    }
    return { name, text };
  });
  return { title, intro, cta: { label, href }, items };
}

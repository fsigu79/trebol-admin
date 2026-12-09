import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** "Our Origin" del home: etiqueta, título, texto, un botón y una imagen. */
export interface OriginContent {
  /** Texto pequeño sobre el título, p. ej. "Our Origin". */
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
}

export interface OriginSection extends OriginContent {
  /** null = sin imagen propia: el sitio usa la suya por defecto. */
  imageUrl: string | null;
  /** null = nunca se editó (contenido por defecto). */
  updatedAt: Date | null;
}

/** Igual que el backend. */
export const ORIGIN_LIMITS = { eyebrow: 40, title: 120, text: 600, ctaLabel: 40, ctaHref: 500 } as const;

export function normalizeOriginContent(content: OriginContent): OriginContent {
  const eyebrow = content.eyebrow.trim();
  const title = content.title.trim();
  const text = content.text.trim();
  const label = content.cta.label.trim();
  const href = content.cta.href.trim();
  if (!eyebrow || !title || !text || !label || !href) {
    throw new DomainError('Completa la etiqueta, el título, el texto y el botón', 'ORIGIN_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError('El enlace del botón debe empezar con #, /, http(s)://, mailto: o tel:', 'ORIGIN_UNSAFE_HREF');
  }
  return { eyebrow, title, text, cta: { label, href } };
}

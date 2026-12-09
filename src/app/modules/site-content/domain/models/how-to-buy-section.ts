import { DomainError } from '@shared/domain/domain-error';
import { isSafeHref } from './site-rules';

/** "How to buy" del home: título, texto, imagen, botón y los caminos para comprar. */
export interface HowToBuyPath {
  title: string;
  text: string;
}

export interface HowToBuyContent {
  title: string;
  text: string;
  cta: { label: string; href: string };
  /** En orden; el sitio los muestra en dos columnas. */
  items: HowToBuyPath[];
}

export interface HowToBuySection extends HowToBuyContent {
  /** null = sin imagen propia: el sitio usa la suya por defecto. */
  imageUrl: string | null;
  /** null = nunca se editó (contenido por defecto). */
  updatedAt: Date | null;
}

/** Igual que el backend. */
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
    throw new DomainError('Completa el título, el texto y el botón', 'HOW_TO_BUY_REQUIRED');
  }
  if (!isSafeHref(href)) {
    throw new DomainError('El enlace del botón debe empezar con #, /, http(s)://, mailto: o tel:', 'HOW_TO_BUY_UNSAFE_HREF');
  }
  if (content.items.length === 0) {
    throw new DomainError('Agrega al menos un camino', 'HOW_TO_BUY_EMPTY');
  }
  if (content.items.length > MAX_HOW_TO_BUY_PATHS) {
    throw new DomainError(`La sección admite hasta ${MAX_HOW_TO_BUY_PATHS} caminos`, 'HOW_TO_BUY_LIMIT');
  }
  const items = content.items.map((item, i) => {
    const pathTitle = item.title.trim();
    const pathText = item.text.trim();
    if (!pathTitle || !pathText) {
      throw new DomainError(`El camino ${i + 1} necesita título y texto`, 'HOW_TO_BUY_PATH_INCOMPLETE');
    }
    return { title: pathTitle, text: pathText };
  });
  return { title, text, cta: { label, href }, items };
}

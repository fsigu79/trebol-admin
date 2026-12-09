import { IMAGE_UPLOAD_RULES, assertValidImage } from '@shared/domain/image-rules';

/** Reglas compartidas por las secciones editables del sitio (hero, product lines…). */

export type { ImageFile } from '@shared/domain/image-rules';
export { moveItem } from '@shared/domain/move-item';

/** Mismos tipos y tamaño que acepta el backend (los detecta por los bytes del archivo). */
export const SITE_IMAGE_RULES = IMAGE_UPLOAD_RULES;
export const assertValidSiteImage = assertValidImage;

/** Igual que el backend: #ancla, /ruta, http(s)://, mailto: o tel:. Bloquea javascript:, data: y //. */
const SAFE_HREF =
  /^(#[\w-]*|\/(?!\/)[^\s]*|https?:\/\/[^\s/$.?#][^\s]*|mailto:[^\s@]+@[^\s@]+|tel:\+?[\d\s()-]{6,})$/i;

export function isSafeHref(href: string): boolean {
  return SAFE_HREF.test(href.trim());
}

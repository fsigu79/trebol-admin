import { IMAGE_UPLOAD_RULES, assertValidImage } from '@shared/domain/image-rules';

/** Rules shared by the editable site sections (hero, product lines…). */

export type { ImageFile } from '@shared/domain/image-rules';
export { moveItem } from '@shared/domain/move-item';

/** Same types and size the backend accepts (it detects them from the file bytes). */
export const SITE_IMAGE_RULES = IMAGE_UPLOAD_RULES;
export const assertValidSiteImage = assertValidImage;

/** Same as the backend: #anchor, /path, http(s)://, mailto: or tel:. Blocks javascript:, data: and //. */
const SAFE_HREF =
  /^(#[\w-]*|\/(?!\/)[^\s]*|https?:\/\/[^\s/$.?#][^\s]*|mailto:[^\s@]+@[^\s@]+|tel:\+?[\d\s()-]{6,})$/i;

export function isSafeHref(href: string): boolean {
  return SAFE_HREF.test(href.trim());
}

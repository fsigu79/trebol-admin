import { DomainError } from './domain-error';

/** Same image types and size the backend accepts (it detects them from the bytes). */
export const IMAGE_UPLOAD_RULES = {
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  maxBytes: 20 * 1024 * 1024,
} as const;

/** What matters about a file to validate it (a browser File/Blob satisfies it). */
export interface ImageFile {
  type: string;
  size: number;
}

export function assertValidImage(file: ImageFile): void {
  if (!(IMAGE_UPLOAD_RULES.types as readonly string[]).includes(file.type)) {
    throw new DomainError('The image must be JPG, PNG, WebP or AVIF', 'IMAGE_INVALID_TYPE');
  }
  if (file.size > IMAGE_UPLOAD_RULES.maxBytes) {
    throw new DomainError("The image can't be larger than 20 MB", 'IMAGE_TOO_LARGE');
  }
  if (file.size === 0) {
    throw new DomainError('The file is empty', 'IMAGE_EMPTY');
  }
}

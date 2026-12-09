import { DomainError } from './domain-error';

/** Mismos tipos y tamaño que acepta el backend para imágenes (los detecta por los bytes). */
export const IMAGE_UPLOAD_RULES = {
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  maxBytes: 5 * 1024 * 1024,
} as const;

/** Lo que interesa de un archivo para validarlo (un File/Blob del navegador lo cumple). */
export interface ImageFile {
  type: string;
  size: number;
}

export function assertValidImage(file: ImageFile): void {
  if (!(IMAGE_UPLOAD_RULES.types as readonly string[]).includes(file.type)) {
    throw new DomainError('La imagen debe ser JPG, PNG, WebP o AVIF', 'IMAGE_INVALID_TYPE');
  }
  if (file.size > IMAGE_UPLOAD_RULES.maxBytes) {
    throw new DomainError('La imagen no puede pesar más de 5 MB', 'IMAGE_TOO_LARGE');
  }
  if (file.size === 0) {
    throw new DomainError('El archivo está vacío', 'IMAGE_EMPTY');
  }
}

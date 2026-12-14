import { Product, ProductWrite, SlugAvailability } from '../models/product';

/** Puerto hacia donde viven los productos (backend /products). */
export abstract class ProductRepository {
  /** Todos, activos e inactivos, en orden. */
  abstract list(): Promise<Product[]>;
  abstract get(id: string): Promise<Product>;
  /** Lo crea al final, sin fotos. Slug ocupado: DomainError PRODUCT_SLUG_TAKEN. */
  abstract create(content: ProductWrite): Promise<Product>;
  /** Las variaciones y los campos de la página omitidos se conservan. Slug ocupado: DomainError PRODUCT_SLUG_TAKEN. */
  abstract update(id: string, content: ProductWrite): Promise<Product>;
  /** ¿Ese slug está libre? `excludeId`: el producto que se edita (su propio slug cuenta como libre). */
  abstract slugAvailability(slug: string, excludeId?: string): Promise<SlugAvailability>;
  abstract remove(id: string): Promise<void>;
  abstract reorder(ids: string[]): Promise<Product[]>;
  /** Agrega la foto al final de la galería. */
  abstract uploadImage(id: string, image: Blob): Promise<Product>;
  abstract removeImage(id: string, imageId: string): Promise<Product>;
  abstract reorderImages(id: string, imageIds: string[]): Promise<Product>;
}

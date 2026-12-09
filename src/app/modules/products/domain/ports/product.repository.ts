import { Product, ProductWrite } from '../models/product';

/** Puerto hacia donde viven los productos (backend /products). */
export abstract class ProductRepository {
  /** Todos, activos e inactivos, en orden. */
  abstract list(): Promise<Product[]>;
  abstract get(id: string): Promise<Product>;
  /** Lo crea al final, sin fotos. */
  abstract create(content: ProductWrite): Promise<Product>;
  /** Las variaciones omitidas se conservan. */
  abstract update(id: string, content: ProductWrite): Promise<Product>;
  abstract remove(id: string): Promise<void>;
  abstract reorder(ids: string[]): Promise<Product[]>;
  /** Agrega la foto al final de la galería. */
  abstract uploadImage(id: string, image: Blob): Promise<Product>;
  abstract removeImage(id: string, imageId: string): Promise<Product>;
  abstract reorderImages(id: string, imageIds: string[]): Promise<Product>;
}

import { Product, ProductWrite, SlugAvailability } from '../models/product';

/** Port to where products live (backend /products). */
export abstract class ProductRepository {
  /** All of them, active and inactive, in order. */
  abstract list(): Promise<Product[]>;
  abstract get(id: string): Promise<Product>;
  /** Creates it at the end, without photos. Slug taken: DomainError PRODUCT_SLUG_TAKEN. */
  abstract create(content: ProductWrite): Promise<Product>;
  /** Variations and omitted page fields are kept. Slug taken: DomainError PRODUCT_SLUG_TAKEN. */
  abstract update(id: string, content: ProductWrite): Promise<Product>;
  /** Is that slug free? `excludeId`: the product being edited (its own slug counts as free). */
  abstract slugAvailability(slug: string, excludeId?: string): Promise<SlugAvailability>;
  abstract remove(id: string): Promise<void>;
  abstract reorder(ids: string[]): Promise<Product[]>;
  /** Adds the photo at the end of the gallery. */
  abstract uploadImage(id: string, image: Blob): Promise<Product>;
  abstract removeImage(id: string, imageId: string): Promise<Product>;
  abstract reorderImages(id: string, imageIds: string[]): Promise<Product>;
}

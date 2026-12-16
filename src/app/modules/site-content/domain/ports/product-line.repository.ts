import { ProductLine, ProductLineContent, ProductLinesHeader } from '../models/product-line';

/** Port to where the product lines live (backend /site/home/product-lines). */
export abstract class ProductLineRepository {
  abstract getHeader(): Promise<ProductLinesHeader>;
  abstract saveHeader(header: ProductLinesHeader): Promise<ProductLinesHeader>;
  /** All of them, active and inactive, in order. */
  abstract list(): Promise<ProductLine[]>;
  abstract get(id: string): Promise<ProductLine>;
  abstract create(content: ProductLineContent): Promise<ProductLine>;
  abstract update(id: string, content: ProductLineContent): Promise<ProductLine>;
  abstract remove(id: string): Promise<void>;
  abstract reorder(ids: string[]): Promise<ProductLine[]>;
  abstract uploadImage(id: string, image: Blob): Promise<ProductLine>;
  abstract removeImage(id: string): Promise<ProductLine>;
}

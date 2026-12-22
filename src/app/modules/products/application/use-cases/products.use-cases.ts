import { DomainError } from '@shared/domain/domain-error';
import { assertValidImage } from '@shared/domain/image-rules';
import { moveItem } from '@shared/domain/move-item';
import {
  GalleryItem,
  Product,
  ProductContent,
  ProductPageContent,
  SlugAvailability,
  ProductVariations,
  assertValidGallery,
  contentOf,
  normalizeProductContent,
  normalizeProductPage,
  normalizeVariations,
} from '../../domain/models/product';
import { ProductRepository } from '../../domain/ports/product.repository';

export class ListProductsUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(): Promise<Product[]> {
    return this.repository.list();
  }
}

export class GetProductUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(id: string): Promise<Product> {
    return this.repository.get(id);
  }
}

export interface SaveProductInput {
  /** null = new product. */
  original: Product | null;
  content: ProductContent;
  /** The desired gallery, in order (the first one is the main one). */
  gallery: readonly GalleryItem[];
  /** Colors, stem lengths and boxes. Without them, the saved ones are kept. */
  variations?: ProductVariations;
  /** Slug, subtitle, description and details. Without it, the saved ones are kept (or generated, if new). */
  page?: ProductPageContent;
}

export interface SaveProductResult {
  product: Product;
  /** The data was saved but something with the photos failed: it can be retried. */
  imageError?: DomainError;
}

/**
 * Saves a product in one go: data, new photos, removed photos, order and status.
 * The backend requires photos for an active product, so it's activated last, once it has them.
 */
export class SaveProductUseCase {
  constructor(private readonly repository: ProductRepository) {}

  async execute({ original, content, gallery, variations, page }: SaveProductInput): Promise<SaveProductResult> {
    const normalized = normalizeProductContent(content);
    const variationsToSave = variations ? normalizeVariations(variations) : {};
    const pageToSave = page ? normalizeProductPage(page) : {};
    assertValidGallery(gallery, normalized.isActive);
    for (const item of gallery) if (item.kind === 'new') assertValidImage(item.file);

    // 1) Data, variations and page. If it was active and stays active, it's kept; activating it is left for the end.
    const keepActive = !!original?.isActive && normalized.isActive;
    let product = original
      ? await this.repository.update(original.id, { ...normalized, ...variationsToSave, ...pageToSave, isActive: keepActive })
      : await this.repository.create({ ...normalized, ...variationsToSave, ...pageToSave, isActive: false });

    try {
      // 2) Upload new photos first: that way it's never left without photos while active.
      const savedId = new Map<GalleryItem, string>();
      for (const item of gallery) {
        if (item.kind === 'saved') {
          savedId.set(item, item.id);
          continue;
        }
        const before = new Set(product.images.map((i) => i.id));
        product = await this.repository.uploadImage(product.id, item.file);
        const added = product.images.find((i) => !before.has(i.id));
        if (added) savedId.set(item, added.id);
      }

      // 3) Remove the ones no longer in the gallery.
      const keep = new Set(savedId.values());
      for (const image of product.images.filter((i) => !keep.has(i.id))) {
        product = await this.repository.removeImage(product.id, image.id);
      }

      // 4) Order (the first one is the main one).
      const wanted = gallery.map((item) => savedId.get(item)).filter((id): id is string => !!id);
      if (wanted.join() !== product.images.map((i) => i.id).join()) {
        product = await this.repository.reorderImages(product.id, wanted);
      }

      // 5) Activate, now with photos (no variations or page: already saved, and omitting them keeps them).
      if (normalized.isActive && !product.isActive) {
        product = await this.repository.update(product.id, normalized);
      }
      return { product };
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      const fresh = await this.repository.get(product.id).catch(() => product);
      return { product: fresh, imageError: error };
    }
  }
}

export class SetProductActiveUseCase {
  constructor(private readonly repository: ProductRepository) {}

  async execute(product: Product, isActive: boolean): Promise<Product> {
    if (isActive && product.images.length === 0) {
      throw new DomainError('Add at least one photo before activating the product', 'PRODUCT_ACTIVE_WITHOUT_IMAGES');
    }
    // The PUT replaces the content: the rest is sent as is (category, best seller).
    // Variations and the page (slug, texts, details) are left out: when omitted, the backend keeps them.
    return this.repository.update(product.id, { ...contentOf(product), isActive });
  }
}

export interface BulkActiveResult {
  /** The products that changed, as the backend returned them. */
  updated: Product[];
  /** Already in the requested status: nothing was sent for them. */
  unchanged: Product[];
  failed: { product: Product; message: string }[];
}

/**
 * Activates or deactivates several products. There's no bulk endpoint, so it's one PUT per product,
 * one after the other; a failure doesn't stop the rest and is reported per product.
 */
export class SetProductsActiveUseCase {
  private readonly single: SetProductActiveUseCase;

  constructor(repository: ProductRepository) {
    this.single = new SetProductActiveUseCase(repository);
  }

  async execute(products: readonly Product[], isActive: boolean): Promise<BulkActiveResult> {
    const result: BulkActiveResult = { updated: [], unchanged: [], failed: [] };
    for (const product of products) {
      if (product.isActive === isActive) {
        result.unchanged.push(product);
        continue;
      }
      try {
        result.updated.push(await this.single.execute(product, isActive));
      } catch (error) {
        const message = error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
        result.failed.push({ product, message });
      }
    }
    return result;
  }
}

/** Marks or unmarks the product for the home page "Best Sellers" section. */
export class SetProductBestSellerUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(product: Product, isBestSeller: boolean): Promise<Product> {
    return this.repository.update(product.id, { ...contentOf(product), isBestSeller });
  }
}

/** Is the URL (slug) free? To warn in the editor before saving. */
export class CheckProductSlugUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(slug: string, excludeId?: string): Promise<SlugAvailability> {
    return this.repository.slugAvailability(slug, excludeId);
  }
}

export class DeleteProductUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(id: string): Promise<void> {
    return this.repository.remove(id);
  }
}

export class MoveProductUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(products: readonly Product[], from: number, to: number): Promise<Product[]> {
    return this.repository.reorder(moveItem(products.map((p) => p.id), from, to));
  }
}

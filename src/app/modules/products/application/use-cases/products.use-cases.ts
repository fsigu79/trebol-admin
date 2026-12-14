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
  /** null = producto nuevo. */
  original: Product | null;
  content: ProductContent;
  /** La galería deseada, en orden (la primera es la principal). */
  gallery: readonly GalleryItem[];
  /** Colores, longitudes y cajas. Sin ellas, se conservan las guardadas. */
  variations?: ProductVariations;
  /** Slug, subtítulo, descripción y detalles. Sin ella, se conservan los guardados (o se generan, si es nuevo). */
  page?: ProductPageContent;
}

export interface SaveProductResult {
  product: Product;
  /** Los datos se guardaron pero algo de las fotos falló: se puede reintentar. */
  imageError?: DomainError;
}

/**
 * Guarda un producto de una vez: datos, fotos nuevas, fotos quitadas, orden y estado.
 * El backend exige fotos para un producto activo, así que se activa al final, cuando ya las tiene.
 */
export class SaveProductUseCase {
  constructor(private readonly repository: ProductRepository) {}

  async execute({ original, content, gallery, variations, page }: SaveProductInput): Promise<SaveProductResult> {
    const normalized = normalizeProductContent(content);
    const variationsToSave = variations ? normalizeVariations(variations) : {};
    const pageToSave = page ? normalizeProductPage(page) : {};
    assertValidGallery(gallery, normalized.isActive);
    for (const item of gallery) if (item.kind === 'new') assertValidImage(item.file);

    // 1) Datos, variaciones y página. Si ya estaba activo y sigue activo, se mantiene; activarlo queda para el final.
    const keepActive = !!original?.isActive && normalized.isActive;
    let product = original
      ? await this.repository.update(original.id, { ...normalized, ...variationsToSave, ...pageToSave, isActive: keepActive })
      : await this.repository.create({ ...normalized, ...variationsToSave, ...pageToSave, isActive: false });

    try {
      // 2) Sube las fotos nuevas primero: así nunca se queda sin fotos mientras está activo.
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

      // 3) Quita las que ya no están en la galería.
      const keep = new Set(savedId.values());
      for (const image of product.images.filter((i) => !keep.has(i.id))) {
        product = await this.repository.removeImage(product.id, image.id);
      }

      // 4) Orden (la primera es la principal).
      const wanted = gallery.map((item) => savedId.get(item)).filter((id): id is string => !!id);
      if (wanted.join() !== product.images.map((i) => i.id).join()) {
        product = await this.repository.reorderImages(product.id, wanted);
      }

      // 5) Activar, ya con fotos (sin variaciones ni página: ya se guardaron y omitirlas las conserva).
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
      throw new DomainError('Agrega al menos una foto antes de activar el producto', 'PRODUCT_ACTIVE_WITHOUT_IMAGES');
    }
    // El PUT reemplaza el contenido: se envía el resto tal cual (categoría, best seller).
    // Las variaciones y la página (slug, textos, detalles) no van: omitidas, el backend las conserva.
    return this.repository.update(product.id, { ...contentOf(product), isActive });
  }
}

/** Marca o desmarca el producto para la sección "Best Sellers" del home. */
export class SetProductBestSellerUseCase {
  constructor(private readonly repository: ProductRepository) {}

  execute(product: Product, isBestSeller: boolean): Promise<Product> {
    return this.repository.update(product.id, { ...contentOf(product), isBestSeller });
  }
}

/** ¿La URL (slug) está libre? Para avisar en el editor antes de guardar. */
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

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { DomainError } from '@shared/domain/domain-error';
import { toDomainError } from '@shared/infrastructure/http-error';
import {
  CategoryOption,
  PRODUCT_SLUG_TAKEN,
  Product,
  ProductBox,
  ProductColor,
  ProductContent,
  ProductImage,
  ProductSpec,
  ProductStemLength,
  ProductWrite,
  SlugAvailability,
} from '../../domain/models/product';
import { ProductRepository } from '../../domain/ports/product.repository';

/** Backend response (dates as ISO strings). */
interface ProductDto extends ProductContent {
  id: string;
  position: number;
  images: ProductImage[];
  category: CategoryOption | null;
  /** Optional: a backend without variations doesn't send them. */
  colors?: ProductColor[];
  stemLengths?: ProductStemLength[];
  boxes?: ProductBox[];
  /** Optional: a backend without a product page doesn't send them. */
  slug?: string;
  subtitle?: string | null;
  description?: string | null;
  longDescription?: string | null;
  specs?: ProductSpec[];
  updatedAt: string;
}

/** HTTP adapter: {apiUrl}/products. Translates HTTP errors to DomainError. */
@Injectable()
export class HttpProductRepository extends ProductRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/products`;

  override async list(): Promise<Product[]> {
    return (await this.call(this.http.get<ProductDto[]>(this.base), "Couldn't load the products.")).map(toProduct);
  }

  override async get(id: string): Promise<Product> {
    return toProduct(await this.call(this.http.get<ProductDto>(`${this.base}/${id}`), "Couldn't load the product."));
  }

  override async create(content: ProductWrite): Promise<Product> {
    return toProduct(
      await this.write(this.http.post<ProductDto>(this.base, content), "Couldn't create the product."),
    );
  }

  override async update(id: string, content: ProductWrite): Promise<Product> {
    return toProduct(
      await this.write(this.http.put<ProductDto>(`${this.base}/${id}`, content), "Couldn't save the changes."),
    );
  }

  override async slugAvailability(slug: string, excludeId?: string): Promise<SlugAvailability> {
    let params = new HttpParams().set('slug', slug);
    if (excludeId) params = params.set('excludeId', excludeId);
    const result = await this.call(
      this.http.get<SlugAvailability>(`${this.base}/slug-availability`, { params }),
      "Couldn't check the URL.",
    );
    return { slug: result.slug, valid: result.valid, available: result.available };
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), "Couldn't delete the product.");
  }

  override async reorder(ids: string[]): Promise<Product[]> {
    return (
      await this.call(this.http.put<ProductDto[]>(`${this.base}/order`, { ids }), "Couldn't change the order.")
    ).map(toProduct);
  }

  override async uploadImage(id: string, image: Blob): Promise<Product> {
    const body = new FormData();
    body.append('image', image);
    return toProduct(
      await this.call(this.http.post<ProductDto>(`${this.base}/${id}/images`, body), "Couldn't upload the photo."),
    );
  }

  override async removeImage(id: string, imageId: string): Promise<Product> {
    return toProduct(
      await this.call(this.http.delete<ProductDto>(`${this.base}/${id}/images/${imageId}`), "Couldn't remove the photo."),
    );
  }

  override async reorderImages(id: string, imageIds: string[]): Promise<Product> {
    return toProduct(
      await this.call(
        this.http.put<ProductDto>(`${this.base}/${id}/images/order`, { ids: imageIds }),
        "Couldn't change the photo order.",
      ),
    );
  }

  /** Create or save: the backend 409 means the slug is taken (the editor flags it on that field). */
  private async write<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await this.call(request, fallback);
    } catch (error) {
      if (error instanceof DomainError && error.code === 'HTTP_409') {
        throw new DomainError(error.message, PRODUCT_SLUG_TAKEN);
      }
      throw error;
    }
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request, { defaultValue: undefined as T });
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toProduct(dto: ProductDto): Product {
  return {
    id: dto.id,
    position: dto.position,
    isActive: dto.isActive,
    isBestSeller: dto.isBestSeller ?? false,
    name: dto.name,
    slug: dto.slug ?? '',
    subtitle: dto.subtitle ?? null,
    description: dto.description ?? null,
    longDescription: dto.longDescription ?? null,
    specs: (dto.specs ?? []).map((s) => ({ label: s.label, value: s.value })),
    categoryId: dto.categoryId ?? null,
    category: dto.category
      ? { id: dto.category.id, name: dto.category.name, isActive: dto.category.isActive ?? true }
      : null,
    images: dto.images.map((image) => ({ id: image.id, url: image.url })),
    colors: (dto.colors ?? []).map((c) => ({ id: c.id, name: c.name, hex: c.hex, isActive: c.isActive ?? true })),
    stemLengths: (dto.stemLengths ?? []).map((s) => ({
      id: s.id,
      label: s.label,
      detail: s.detail ?? null,
      isActive: s.isActive ?? true,
    })),
    boxes: (dto.boxes ?? []).map((b) => ({
      boxTypeId: b.boxTypeId,
      name: b.name,
      detail: b.detail ?? null,
      isActive: b.isActive ?? true,
      stemsPerBox: b.stemsPerBox,
      stemsPerBunch: b.stemsPerBunch ?? null,
    })),
    updatedAt: new Date(dto.updatedAt),
  };
}

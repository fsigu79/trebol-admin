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

/** Respuesta del backend (fechas como texto ISO). */
interface ProductDto extends ProductContent {
  id: string;
  position: number;
  images: ProductImage[];
  category: CategoryOption | null;
  /** Opcionales: un backend sin variaciones no las manda. */
  colors?: ProductColor[];
  stemLengths?: ProductStemLength[];
  boxes?: ProductBox[];
  /** Opcionales: un backend sin página de producto no los manda. */
  slug?: string;
  subtitle?: string | null;
  description?: string | null;
  specs?: ProductSpec[];
  updatedAt: string;
}

/** Adaptador HTTP: {apiUrl}/products. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpProductRepository extends ProductRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/products`;

  override async list(): Promise<Product[]> {
    return (await this.call(this.http.get<ProductDto[]>(this.base), 'No se pudieron cargar los productos.')).map(toProduct);
  }

  override async get(id: string): Promise<Product> {
    return toProduct(await this.call(this.http.get<ProductDto>(`${this.base}/${id}`), 'No se pudo cargar el producto.'));
  }

  override async create(content: ProductWrite): Promise<Product> {
    return toProduct(
      await this.write(this.http.post<ProductDto>(this.base, content), 'No se pudo crear el producto.'),
    );
  }

  override async update(id: string, content: ProductWrite): Promise<Product> {
    return toProduct(
      await this.write(this.http.put<ProductDto>(`${this.base}/${id}`, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async slugAvailability(slug: string, excludeId?: string): Promise<SlugAvailability> {
    let params = new HttpParams().set('slug', slug);
    if (excludeId) params = params.set('excludeId', excludeId);
    const result = await this.call(
      this.http.get<SlugAvailability>(`${this.base}/slug-availability`, { params }),
      'No se pudo comprobar la URL.',
    );
    return { slug: result.slug, valid: result.valid, available: result.available };
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), 'No se pudo borrar el producto.');
  }

  override async reorder(ids: string[]): Promise<Product[]> {
    return (
      await this.call(this.http.put<ProductDto[]>(`${this.base}/order`, { ids }), 'No se pudo cambiar el orden.')
    ).map(toProduct);
  }

  override async uploadImage(id: string, image: Blob): Promise<Product> {
    const body = new FormData();
    body.append('image', image);
    return toProduct(
      await this.call(this.http.post<ProductDto>(`${this.base}/${id}/images`, body), 'No se pudo subir la foto.'),
    );
  }

  override async removeImage(id: string, imageId: string): Promise<Product> {
    return toProduct(
      await this.call(this.http.delete<ProductDto>(`${this.base}/${id}/images/${imageId}`), 'No se pudo quitar la foto.'),
    );
  }

  override async reorderImages(id: string, imageIds: string[]): Promise<Product> {
    return toProduct(
      await this.call(
        this.http.put<ProductDto>(`${this.base}/${id}/images/order`, { ids: imageIds }),
        'No se pudo cambiar el orden de las fotos.',
      ),
    );
  }

  /** Crear o guardar: el 409 del backend es el slug ocupado (el editor lo marca en ese campo). */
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
    })),
    updatedAt: new Date(dto.updatedAt),
  };
}

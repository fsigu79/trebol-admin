import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import {
  CategoryOption,
  Product,
  ProductBox,
  ProductColor,
  ProductContent,
  ProductImage,
  ProductStemLength,
  ProductWrite,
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
    return toProduct(await this.call(this.http.post<ProductDto>(this.base, content), 'No se pudo crear el producto.'));
  }

  override async update(id: string, content: ProductWrite): Promise<Product> {
    return toProduct(
      await this.call(this.http.put<ProductDto>(`${this.base}/${id}`, content), 'No se pudieron guardar los cambios.'),
    );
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

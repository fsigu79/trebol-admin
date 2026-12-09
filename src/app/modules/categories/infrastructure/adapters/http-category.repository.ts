import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { Category } from '../../domain/models/category';
import { CategoryRepository } from '../../domain/ports/category.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface CategoryDto {
  id: string;
  name: string;
  isActive: boolean;
  productCount: number;
  updatedAt: string;
}

/** Adaptador HTTP: {apiUrl}/categories. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpCategoryRepository extends CategoryRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/categories`;

  override async list(): Promise<Category[]> {
    return (await this.call(this.http.get<CategoryDto[]>(this.base), 'No se pudieron cargar las categorías.')).map(
      toCategory,
    );
  }

  override async create(name: string): Promise<Category> {
    return toCategory(await this.call(this.http.post<CategoryDto>(this.base, { name }), 'No se pudo crear la categoría.'));
  }

  override async rename(id: string, name: string): Promise<Category> {
    return toCategory(
      await this.call(this.http.put<CategoryDto>(`${this.base}/${id}`, { name }), 'No se pudo renombrar la categoría.'),
    );
  }

  override async setActive(id: string, isActive: boolean): Promise<Category> {
    return toCategory(
      await this.call(
        this.http.patch<CategoryDto>(`${this.base}/${id}/active`, { isActive }),
        isActive ? 'No se pudo activar la categoría.' : 'No se pudo desactivar la categoría.',
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), 'No se pudo borrar la categoría.');
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request, { defaultValue: undefined as T });
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toCategory(dto: CategoryDto): Category {
  return {
    id: dto.id,
    name: dto.name,
    isActive: dto.isActive,
    productCount: dto.productCount,
    updatedAt: new Date(dto.updatedAt),
  };
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { Category, CategorySection } from '../../domain/models/category';
import { CategoryInput, CategoryRepository } from '../../domain/ports/category.repository';

/** Backend response (dates as ISO strings). */
interface CategoryDto {
  id: string;
  name: string;
  isActive: boolean;
  sectionId: string | null;
  position: number;
  productCount: number;
  updatedAt: string;
}

interface SectionDto {
  id: string;
  name: string;
  position: number;
  categoryCount: number;
}

/** HTTP adapter: {apiUrl}/categories and {apiUrl}/category-sections. Translates HTTP errors to DomainError. */
@Injectable()
export class HttpCategoryRepository extends CategoryRepository {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  private readonly base = `${this.api}/categories`;
  private readonly sections = `${this.api}/category-sections`;

  override async list(): Promise<Category[]> {
    return (await this.call(this.http.get<CategoryDto[]>(this.base), "Couldn't load the categories.")).map(
      toCategory,
    );
  }

  override async create(input: CategoryInput): Promise<Category> {
    return toCategory(await this.call(this.http.post<CategoryDto>(this.base, input), "Couldn't create the category."));
  }

  override async update(id: string, input: CategoryInput): Promise<Category> {
    return toCategory(
      await this.call(this.http.put<CategoryDto>(`${this.base}/${id}`, input), "Couldn't save the category."),
    );
  }

  override async setActive(id: string, isActive: boolean): Promise<Category> {
    return toCategory(
      await this.call(
        this.http.patch<CategoryDto>(`${this.base}/${id}/active`, { isActive }),
        isActive ? "Couldn't activate the category." : "Couldn't deactivate the category.",
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), "Couldn't delete the category.");
  }

  override async reorder(sectionId: string | null, ids: string[]): Promise<Category[]> {
    return (
      await this.call(this.http.put<CategoryDto[]>(`${this.base}/order`, { sectionId, ids }), "Couldn't save the order.")
    ).map(toCategory);
  }

  override async listSections(): Promise<CategorySection[]> {
    return (await this.call(this.http.get<SectionDto[]>(this.sections), "Couldn't load the menu sections.")).map(
      toSection,
    );
  }

  override async createSection(name: string): Promise<CategorySection> {
    return toSection(await this.call(this.http.post<SectionDto>(this.sections, { name }), "Couldn't create the section."));
  }

  override async renameSection(id: string, name: string): Promise<CategorySection> {
    return toSection(
      await this.call(this.http.put<SectionDto>(`${this.sections}/${id}`, { name }), "Couldn't rename the section."),
    );
  }

  override async removeSection(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.sections}/${id}`), "Couldn't delete the section.");
  }

  override async reorderSections(ids: string[]): Promise<CategorySection[]> {
    return (
      await this.call(this.http.put<SectionDto[]>(`${this.sections}/order`, { ids }), "Couldn't save the order.")
    ).map(toSection);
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
    sectionId: dto.sectionId ?? null,
    position: dto.position ?? 0,
    productCount: dto.productCount,
    updatedAt: new Date(dto.updatedAt),
  };
}

function toSection(dto: SectionDto): CategorySection {
  return { id: dto.id, name: dto.name, position: dto.position, categoryCount: dto.categoryCount };
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { CatalogPage, CatalogPageContent } from '../../domain/models/catalog-page';
import { CatalogPageRepository } from '../../domain/ports/catalog-page.repository';

/** Backend response (dates as ISO strings). */
interface CatalogPageDto extends Omit<CatalogPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/catalog. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpCatalogPageRepository extends CatalogPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/catalog`;

  override async get(): Promise<CatalogPage> {
    return toPage(await this.call(this.http.get<CatalogPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: CatalogPageContent): Promise<CatalogPage> {
    return toPage(await this.call(this.http.put<CatalogPageDto>(this.base, content), "Couldn't save the changes."));
  }

  override async uploadBanner(image: Blob): Promise<CatalogPage> {
    const body = new FormData();
    body.append('image', image);
    return toPage(await this.call(this.http.post<CatalogPageDto>(`${this.base}/banner-image`, body), "Couldn't upload the image."));
  }

  override async removeBanner(): Promise<CatalogPage> {
    return toPage(await this.call(this.http.delete<CatalogPageDto>(`${this.base}/banner-image`), "Couldn't remove the image."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toPage(dto: CatalogPageDto): CatalogPage {
  return { ...structuredClone(dto), updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null };
}

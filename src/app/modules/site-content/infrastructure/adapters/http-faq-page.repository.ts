import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { FaqPage, FaqPageContent } from '../../domain/models/faq-page';
import { FaqPageRepository } from '../../domain/ports/faq-page.repository';

/** Backend response (dates as ISO strings). */
interface FaqPageDto extends Omit<FaqPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/faq. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpFaqPageRepository extends FaqPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/faq`;

  override async get(): Promise<FaqPage> {
    return toPage(await this.call(this.http.get<FaqPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: FaqPageContent): Promise<FaqPage> {
    return toPage(await this.call(this.http.put<FaqPageDto>(this.base, content), "Couldn't save the changes."));
  }

  override async uploadBanner(image: Blob): Promise<FaqPage> {
    const body = new FormData();
    body.append('image', image);
    return toPage(await this.call(this.http.post<FaqPageDto>(`${this.base}/banner-image`, body), "Couldn't upload the image."));
  }

  override async removeBanner(): Promise<FaqPage> {
    return toPage(await this.call(this.http.delete<FaqPageDto>(`${this.base}/banner-image`), "Couldn't remove the image."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toPage(dto: FaqPageDto): FaqPage {
  return { ...structuredClone(dto), updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null };
}

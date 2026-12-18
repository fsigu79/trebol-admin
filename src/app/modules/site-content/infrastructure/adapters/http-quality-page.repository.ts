import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { QualityImageSlot, QualityPage, QualityPageContent } from '../../domain/models/quality-page';
import { QualityPageRepository } from '../../domain/ports/quality-page.repository';

/** Backend response (dates as ISO strings). */
interface QualityPageDto extends Omit<QualityPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/quality. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpQualityPageRepository extends QualityPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/quality`;

  override async get(): Promise<QualityPage> {
    return toPage(await this.call(this.http.get<QualityPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: QualityPageContent): Promise<QualityPage> {
    return toPage(await this.call(this.http.put<QualityPageDto>(this.base, content), "Couldn't save the changes."));
  }

  override async uploadImage(slot: QualityImageSlot, image: Blob): Promise<QualityPage> {
    const body = new FormData();
    body.append('image', image);
    return toPage(await this.call(this.http.post<QualityPageDto>(`${this.base}/images/${slot}`, body), "Couldn't upload the image."));
  }

  override async removeImage(slot: QualityImageSlot): Promise<QualityPage> {
    return toPage(await this.call(this.http.delete<QualityPageDto>(`${this.base}/images/${slot}`), "Couldn't remove the image."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toPage(dto: QualityPageDto): QualityPage {
  return { ...structuredClone(dto), updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null };
}

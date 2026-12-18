import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { FarmImageSlot, FarmPage, FarmPageContent } from '../../domain/models/farm-page';
import { FarmPageRepository } from '../../domain/ports/farm-page.repository';

/** Backend response (dates as ISO strings). */
interface FarmPageDto extends Omit<FarmPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/farm. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpFarmPageRepository extends FarmPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/farm`;

  override async get(): Promise<FarmPage> {
    return toPage(await this.call(this.http.get<FarmPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: FarmPageContent): Promise<FarmPage> {
    // A new video goes without an id (the backend assigns it).
    const body = {
      ...content,
      videos: { ...content.videos, items: content.videos.items.map(({ id, ...v }) => (id ? { id, ...v } : v)) },
    };
    return toPage(await this.call(this.http.put<FarmPageDto>(this.base, body), "Couldn't save the changes."));
  }

  override async uploadImage(slot: FarmImageSlot, image: Blob): Promise<FarmPage> {
    return toPage(await this.call(this.http.post<FarmPageDto>(`${this.base}/images/${slot}`, form(image)), "Couldn't upload the image."));
  }

  override async removeImage(slot: FarmImageSlot): Promise<FarmPage> {
    return toPage(await this.call(this.http.delete<FarmPageDto>(`${this.base}/images/${slot}`), "Couldn't remove the image."));
  }

  override async uploadThumbnail(videoId: string, image: Blob): Promise<FarmPage> {
    const url = `${this.base}/videos/${encodeURIComponent(videoId)}/thumbnail`;
    return toPage(await this.call(this.http.post<FarmPageDto>(url, form(image)), "Couldn't upload the thumbnail."));
  }

  override async removeThumbnail(videoId: string): Promise<FarmPage> {
    const url = `${this.base}/videos/${encodeURIComponent(videoId)}/thumbnail`;
    return toPage(await this.call(this.http.delete<FarmPageDto>(url), "Couldn't remove the thumbnail."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function form(image: Blob): FormData {
  const body = new FormData();
  body.append('image', image);
  return body;
}

function toPage(dto: FarmPageDto): FarmPage {
  return { ...structuredClone(dto), updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null };
}

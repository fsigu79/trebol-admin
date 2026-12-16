import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { OriginContent, OriginSection } from '../../domain/models/origin-section';
import { OriginSectionRepository } from '../../domain/ports/origin-section.repository';

/** Backend response (dates as ISO strings). */
interface OriginSectionDto extends OriginContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/home/origin. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpOriginSectionRepository extends OriginSectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/origin`;

  override async get(): Promise<OriginSection> {
    return toSection(await this.call(this.http.get<OriginSectionDto>(this.base), "Couldn't load the section."));
  }

  override async save(content: OriginContent): Promise<OriginSection> {
    return toSection(
      await this.call(this.http.put<OriginSectionDto>(this.base, content), "Couldn't save the changes."),
    );
  }

  override async uploadImage(image: Blob): Promise<OriginSection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<OriginSectionDto>(`${this.base}/image`, body), "Couldn't upload the image."),
    );
  }

  override async removeImage(): Promise<OriginSection> {
    return toSection(
      await this.call(this.http.delete<OriginSectionDto>(`${this.base}/image`), "Couldn't remove the image."),
    );
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toSection(dto: OriginSectionDto): OriginSection {
  return {
    eyebrow: dto.eyebrow,
    title: dto.title,
    text: dto.text,
    cta: { label: dto.cta.label, href: dto.cta.href },
    imageUrl: dto.imageUrl,
    updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null,
  };
}

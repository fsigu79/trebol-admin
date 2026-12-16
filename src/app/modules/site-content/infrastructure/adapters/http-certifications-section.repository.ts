import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { CertificationsContent, CertificationsSection } from '../../domain/models/certifications-section';
import { CertificationsSectionRepository } from '../../domain/ports/certifications-section.repository';

/** Backend response (dates as ISO strings). */
interface CertificationsSectionDto extends CertificationsContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/home/certifications. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpCertificationsSectionRepository extends CertificationsSectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/certifications`;

  override async get(): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.get<CertificationsSectionDto>(this.base), "Couldn't load the section."),
    );
  }

  override async save(content: CertificationsContent): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.put<CertificationsSectionDto>(this.base, content), "Couldn't save the changes."),
    );
  }

  override async uploadImage(image: Blob): Promise<CertificationsSection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<CertificationsSectionDto>(`${this.base}/image`, body), "Couldn't upload the image."),
    );
  }

  override async removeImage(): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.delete<CertificationsSectionDto>(`${this.base}/image`), "Couldn't remove the image."),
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

function toSection(dto: CertificationsSectionDto): CertificationsSection {
  return {
    title: dto.title,
    intro: dto.intro,
    cta: { label: dto.cta.label, href: dto.cta.href },
    items: dto.items.map((item) => ({ name: item.name, text: item.text })),
    imageUrl: dto.imageUrl,
    updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null,
  };
}

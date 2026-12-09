import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { CertificationsContent, CertificationsSection } from '../../domain/models/certifications-section';
import { CertificationsSectionRepository } from '../../domain/ports/certifications-section.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface CertificationsSectionDto extends CertificationsContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** Adaptador HTTP: {apiUrl}/site/home/certifications. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpCertificationsSectionRepository extends CertificationsSectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/certifications`;

  override async get(): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.get<CertificationsSectionDto>(this.base), 'No se pudo cargar la sección.'),
    );
  }

  override async save(content: CertificationsContent): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.put<CertificationsSectionDto>(this.base, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async uploadImage(image: Blob): Promise<CertificationsSection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<CertificationsSectionDto>(`${this.base}/image`, body), 'No se pudo subir la imagen.'),
    );
  }

  override async removeImage(): Promise<CertificationsSection> {
    return toSection(
      await this.call(this.http.delete<CertificationsSectionDto>(`${this.base}/image`), 'No se pudo quitar la imagen.'),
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

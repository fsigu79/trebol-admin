import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { OriginContent, OriginSection } from '../../domain/models/origin-section';
import { OriginSectionRepository } from '../../domain/ports/origin-section.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface OriginSectionDto extends OriginContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** Adaptador HTTP: {apiUrl}/site/home/origin. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpOriginSectionRepository extends OriginSectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/origin`;

  override async get(): Promise<OriginSection> {
    return toSection(await this.call(this.http.get<OriginSectionDto>(this.base), 'No se pudo cargar la sección.'));
  }

  override async save(content: OriginContent): Promise<OriginSection> {
    return toSection(
      await this.call(this.http.put<OriginSectionDto>(this.base, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async uploadImage(image: Blob): Promise<OriginSection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<OriginSectionDto>(`${this.base}/image`, body), 'No se pudo subir la imagen.'),
    );
  }

  override async removeImage(): Promise<OriginSection> {
    return toSection(
      await this.call(this.http.delete<OriginSectionDto>(`${this.base}/image`), 'No se pudo quitar la imagen.'),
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

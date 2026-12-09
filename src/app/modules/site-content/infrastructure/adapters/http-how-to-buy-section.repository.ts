import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { HowToBuyContent, HowToBuySection } from '../../domain/models/how-to-buy-section';
import { HowToBuySectionRepository } from '../../domain/ports/how-to-buy-section.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface HowToBuySectionDto extends HowToBuyContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** Adaptador HTTP: {apiUrl}/site/home/how-to-buy. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpHowToBuySectionRepository extends HowToBuySectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/how-to-buy`;

  override async get(): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.get<HowToBuySectionDto>(this.base), 'No se pudo cargar la sección.'),
    );
  }

  override async save(content: HowToBuyContent): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.put<HowToBuySectionDto>(this.base, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async uploadImage(image: Blob): Promise<HowToBuySection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<HowToBuySectionDto>(`${this.base}/image`, body), 'No se pudo subir la imagen.'),
    );
  }

  override async removeImage(): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.delete<HowToBuySectionDto>(`${this.base}/image`), 'No se pudo quitar la imagen.'),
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

function toSection(dto: HowToBuySectionDto): HowToBuySection {
  return {
    title: dto.title,
    text: dto.text,
    cta: { label: dto.cta.label, href: dto.cta.href },
    items: dto.items.map((item) => ({ title: item.title, text: item.text })),
    imageUrl: dto.imageUrl,
    updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null,
  };
}

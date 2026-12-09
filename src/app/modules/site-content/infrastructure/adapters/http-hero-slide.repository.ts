import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { HeroSlide, HeroSlideContent } from '../../domain/models/hero-slide';
import { HeroSlideRepository } from '../../domain/ports/hero-slide.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface HeroSlideDto extends HeroSlideContent {
  id: string;
  position: number;
  imageUrl: string | null;
  updatedAt: string;
}

/** Adaptador HTTP: {apiUrl}/site/home/hero. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpHeroSlideRepository extends HeroSlideRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/hero`;
  private readonly slides = `${this.base}/slides`;

  override async list(): Promise<HeroSlide[]> {
    const dtos = await this.call(this.http.get<HeroSlideDto[]>(this.slides), 'No se pudieron cargar los slides.');
    return dtos.map(toSlide);
  }

  override async get(id: string): Promise<HeroSlide> {
    return toSlide(await this.call(this.http.get<HeroSlideDto>(`${this.slides}/${id}`), 'No se pudo cargar el slide.'));
  }

  override async create(content: HeroSlideContent): Promise<HeroSlide> {
    return toSlide(await this.call(this.http.post<HeroSlideDto>(this.slides, content), 'No se pudo crear el slide.'));
  }

  override async update(id: string, content: HeroSlideContent): Promise<HeroSlide> {
    return toSlide(
      await this.call(this.http.put<HeroSlideDto>(`${this.slides}/${id}`, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.slides}/${id}`), 'No se pudo borrar el slide.');
  }

  override async reorder(ids: string[]): Promise<HeroSlide[]> {
    const dtos = await this.call(
      this.http.put<HeroSlideDto[]>(`${this.base}/order`, { ids }),
      'No se pudo cambiar el orden.',
    );
    return dtos.map(toSlide);
  }

  override async uploadImage(id: string, image: Blob): Promise<HeroSlide> {
    const body = new FormData();
    body.append('image', image);
    return toSlide(
      await this.call(this.http.post<HeroSlideDto>(`${this.slides}/${id}/image`, body), 'No se pudo subir la imagen.'),
    );
  }

  override async removeImage(id: string): Promise<HeroSlide> {
    return toSlide(
      await this.call(this.http.delete<HeroSlideDto>(`${this.slides}/${id}/image`), 'No se pudo quitar la imagen.'),
    );
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request, { defaultValue: undefined as T });
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toSlide(dto: HeroSlideDto): HeroSlide {
  return {
    id: dto.id,
    position: dto.position,
    isActive: dto.isActive,
    title: dto.title,
    text: dto.text,
    primaryCta: dto.primaryCta,
    secondaryCta: dto.secondaryCta,
    imageUrl: dto.imageUrl,
    updatedAt: new Date(dto.updatedAt),
  };
}

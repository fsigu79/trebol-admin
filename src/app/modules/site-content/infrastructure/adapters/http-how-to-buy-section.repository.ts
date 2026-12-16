import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { HowToBuyContent, HowToBuySection } from '../../domain/models/how-to-buy-section';
import { HowToBuySectionRepository } from '../../domain/ports/how-to-buy-section.repository';

/** Backend response (dates as ISO strings). */
interface HowToBuySectionDto extends HowToBuyContent {
  imageUrl: string | null;
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/home/how-to-buy. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpHowToBuySectionRepository extends HowToBuySectionRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/how-to-buy`;

  override async get(): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.get<HowToBuySectionDto>(this.base), "Couldn't load the section."),
    );
  }

  override async save(content: HowToBuyContent): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.put<HowToBuySectionDto>(this.base, content), "Couldn't save the changes."),
    );
  }

  override async uploadImage(image: Blob): Promise<HowToBuySection> {
    const body = new FormData();
    body.append('image', image);
    return toSection(
      await this.call(this.http.post<HowToBuySectionDto>(`${this.base}/image`, body), "Couldn't upload the image."),
    );
  }

  override async removeImage(): Promise<HowToBuySection> {
    return toSection(
      await this.call(this.http.delete<HowToBuySectionDto>(`${this.base}/image`), "Couldn't remove the image."),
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

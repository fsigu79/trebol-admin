import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { HowToBuyPage, HowToBuyPageContent } from '../../domain/models/how-to-buy-page';
import { HowToBuyPageRepository } from '../../domain/ports/how-to-buy-page.repository';

/** Backend response (dates as ISO strings). */
interface HowToBuyPageDto extends Omit<HowToBuyPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/how-to-buy. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpHowToBuyPageRepository extends HowToBuyPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/how-to-buy`;

  override async get(): Promise<HowToBuyPage> {
    return toPage(await this.call(this.http.get<HowToBuyPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: HowToBuyPageContent): Promise<HowToBuyPage> {
    return toPage(await this.call(this.http.put<HowToBuyPageDto>(this.base, content), "Couldn't save the changes."));
  }

  override async uploadBanner(image: Blob): Promise<HowToBuyPage> {
    const body = new FormData();
    body.append('image', image);
    return toPage(await this.call(this.http.post<HowToBuyPageDto>(`${this.base}/banner-image`, body), "Couldn't upload the image."));
  }

  override async removeBanner(): Promise<HowToBuyPage> {
    return toPage(await this.call(this.http.delete<HowToBuyPageDto>(`${this.base}/banner-image`), "Couldn't remove the image."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toPage(dto: HowToBuyPageDto): HowToBuyPage {
  return { ...structuredClone(dto), updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null };
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { ProductLine, ProductLineContent, ProductLinesHeader } from '../../domain/models/product-line';
import { ProductLineRepository } from '../../domain/ports/product-line.repository';

/** Backend response (dates as ISO strings). */
interface ProductLineDto extends ProductLineContent {
  id: string;
  position: number;
  imageUrl: string | null;
  updatedAt: string;
}

/** HTTP adapter: {apiUrl}/site/home/product-lines. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpProductLineRepository extends ProductLineRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/product-lines`;
  private readonly lines = `${this.base}/lines`;

  override getHeader(): Promise<ProductLinesHeader> {
    return this.call(this.http.get<ProductLinesHeader>(`${this.base}/header`), "Couldn't load the section.");
  }

  override saveHeader(header: ProductLinesHeader): Promise<ProductLinesHeader> {
    return this.call(
      this.http.put<ProductLinesHeader>(`${this.base}/header`, header),
      "Couldn't save the title and description.",
    );
  }

  override async list(): Promise<ProductLine[]> {
    return (await this.call(this.http.get<ProductLineDto[]>(this.lines), "Couldn't load the product lines.")).map(toLine);
  }

  override async get(id: string): Promise<ProductLine> {
    return toLine(await this.call(this.http.get<ProductLineDto>(`${this.lines}/${id}`), "Couldn't load the product line."));
  }

  override async create(content: ProductLineContent): Promise<ProductLine> {
    return toLine(await this.call(this.http.post<ProductLineDto>(this.lines, content), "Couldn't create the product line."));
  }

  override async update(id: string, content: ProductLineContent): Promise<ProductLine> {
    return toLine(
      await this.call(this.http.put<ProductLineDto>(`${this.lines}/${id}`, content), "Couldn't save the changes."),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.lines}/${id}`), "Couldn't delete the product line.");
  }

  override async reorder(ids: string[]): Promise<ProductLine[]> {
    return (
      await this.call(this.http.put<ProductLineDto[]>(`${this.base}/order`, { ids }), "Couldn't change the order.")
    ).map(toLine);
  }

  override async uploadImage(id: string, image: Blob): Promise<ProductLine> {
    const body = new FormData();
    body.append('image', image);
    return toLine(
      await this.call(this.http.post<ProductLineDto>(`${this.lines}/${id}/image`, body), "Couldn't upload the image."),
    );
  }

  override async removeImage(id: string): Promise<ProductLine> {
    return toLine(
      await this.call(this.http.delete<ProductLineDto>(`${this.lines}/${id}/image`), "Couldn't remove the image."),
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

function toLine(dto: ProductLineDto): ProductLine {
  return {
    id: dto.id,
    position: dto.position,
    isActive: dto.isActive,
    name: dto.name,
    href: dto.href,
    linkLabel: dto.linkLabel,
    imageUrl: dto.imageUrl,
    updatedAt: new Date(dto.updatedAt),
  };
}

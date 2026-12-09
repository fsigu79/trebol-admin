import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { ProductLine, ProductLineContent, ProductLinesHeader } from '../../domain/models/product-line';
import { ProductLineRepository } from '../../domain/ports/product-line.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface ProductLineDto extends ProductLineContent {
  id: string;
  position: number;
  imageUrl: string | null;
  updatedAt: string;
}

/** Adaptador HTTP: {apiUrl}/site/home/product-lines. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpProductLineRepository extends ProductLineRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/home/product-lines`;
  private readonly lines = `${this.base}/lines`;

  override getHeader(): Promise<ProductLinesHeader> {
    return this.call(this.http.get<ProductLinesHeader>(`${this.base}/header`), 'No se pudo cargar la sección.');
  }

  override saveHeader(header: ProductLinesHeader): Promise<ProductLinesHeader> {
    return this.call(
      this.http.put<ProductLinesHeader>(`${this.base}/header`, header),
      'No se pudieron guardar el título y la descripción.',
    );
  }

  override async list(): Promise<ProductLine[]> {
    return (await this.call(this.http.get<ProductLineDto[]>(this.lines), 'No se pudieron cargar las líneas.')).map(toLine);
  }

  override async get(id: string): Promise<ProductLine> {
    return toLine(await this.call(this.http.get<ProductLineDto>(`${this.lines}/${id}`), 'No se pudo cargar la línea.'));
  }

  override async create(content: ProductLineContent): Promise<ProductLine> {
    return toLine(await this.call(this.http.post<ProductLineDto>(this.lines, content), 'No se pudo crear la línea.'));
  }

  override async update(id: string, content: ProductLineContent): Promise<ProductLine> {
    return toLine(
      await this.call(this.http.put<ProductLineDto>(`${this.lines}/${id}`, content), 'No se pudieron guardar los cambios.'),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.lines}/${id}`), 'No se pudo borrar la línea.');
  }

  override async reorder(ids: string[]): Promise<ProductLine[]> {
    return (
      await this.call(this.http.put<ProductLineDto[]>(`${this.base}/order`, { ids }), 'No se pudo cambiar el orden.')
    ).map(toLine);
  }

  override async uploadImage(id: string, image: Blob): Promise<ProductLine> {
    const body = new FormData();
    body.append('image', image);
    return toLine(
      await this.call(this.http.post<ProductLineDto>(`${this.lines}/${id}/image`, body), 'No se pudo subir la imagen.'),
    );
  }

  override async removeImage(id: string): Promise<ProductLine> {
    return toLine(
      await this.call(this.http.delete<ProductLineDto>(`${this.lines}/${id}/image`), 'No se pudo quitar la imagen.'),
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

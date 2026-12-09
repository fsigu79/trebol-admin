import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { toDomainError } from '@shared/infrastructure/http-error';
import { BoxType, Color, OptionBase, OptionNoun, StemLength } from '../../domain/models/product-option';
import { OptionRepository } from '../../domain/ports/option.repository';

/** Lo común de las respuestas del backend (fechas como texto ISO). */
interface OptionDto {
  id: string;
  isActive: boolean;
  productCount: number;
  updatedAt: string;
}
export interface ColorDto extends OptionDto {
  name: string;
  hex: string;
}
export interface StemLengthDto extends OptionDto {
  label: string;
  detail?: string | null;
}
export interface BoxTypeDto extends OptionDto {
  name: string;
  detail?: string | null;
}

/**
 * Adaptador HTTP de un catálogo de opciones: {apiUrl}/<recurso>. Las rutas son iguales en los tres
 * (GET /, POST /, PUT /:id, PATCH /:id/active, DELETE /:id); cambian el recurso y cómo se lee cada opción.
 * Traduce errores HTTP a DomainError (un 409 trae el motivo en `message`).
 */
export class HttpOptionRepository<T extends OptionBase, I, D extends OptionDto> extends OptionRepository<T, I> {
  constructor(
    private readonly http: HttpClient,
    private readonly base: string,
    private readonly noun: OptionNoun,
    private readonly toModel: (dto: D) => T,
  ) {
    super();
  }

  override async list(): Promise<T[]> {
    const many = `${this.noun.feminine ? 'las' : 'los'} ${this.noun.many}`;
    return (await this.call(this.http.get<D[]>(this.base), `No se pudieron cargar ${many}.`)).map(this.toModel);
  }

  override async create(input: I): Promise<T> {
    return this.toModel(await this.call(this.http.post<D>(this.base, input), `No se pudo crear ${this.one}.`));
  }

  override async update(id: string, input: I): Promise<T> {
    return this.toModel(await this.call(this.http.put<D>(`${this.base}/${id}`, input), `No se pudo guardar ${this.one}.`));
  }

  override async setActive(id: string, isActive: boolean): Promise<T> {
    return this.toModel(
      await this.call(
        this.http.patch<D>(`${this.base}/${id}/active`, { isActive }),
        `No se pudo ${isActive ? 'activar' : 'desactivar'} ${this.one}.`,
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), `No se pudo borrar ${this.one}.`);
  }

  /** "el color", "la caja". */
  private get one(): string {
    return `${this.noun.feminine ? 'la' : 'el'} ${this.noun.one}`;
  }

  private async call<R>(request: Observable<R>, fallback: string): Promise<R> {
    try {
      return await firstValueFrom(request, { defaultValue: undefined as R });
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

const base = (dto: OptionDto): OptionBase => ({
  id: dto.id,
  isActive: dto.isActive,
  productCount: dto.productCount ?? 0,
  updatedAt: new Date(dto.updatedAt),
});

export const toColor = (dto: ColorDto): Color => ({ ...base(dto), name: dto.name, hex: dto.hex });
export const toStemLength = (dto: StemLengthDto): StemLength => ({ ...base(dto), label: dto.label, detail: dto.detail ?? null });
export const toBoxType = (dto: BoxTypeDto): BoxType => ({ ...base(dto), name: dto.name, detail: dto.detail ?? null });

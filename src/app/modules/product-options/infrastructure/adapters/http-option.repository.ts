import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { toDomainError } from '@shared/infrastructure/http-error';
import { BoxType, Color, OptionBase, OptionNoun, StemLength } from '../../domain/models/product-option';
import { OptionRepository } from '../../domain/ports/option.repository';

/** What backend responses share (dates as ISO strings). */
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
 * HTTP adapter for an option catalog: {apiUrl}/<resource>. Routes are the same for all three
 * (GET /, POST /, PUT /:id, PATCH /:id/active, DELETE /:id); the resource and how each option is read change.
 * Translates HTTP errors to DomainError (a 409 carries the reason in `message`).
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
    return (await this.call(this.http.get<D[]>(this.base), `Couldn't load the ${this.noun.many}.`)).map(this.toModel);
  }

  override async create(input: I): Promise<T> {
    return this.toModel(await this.call(this.http.post<D>(this.base, input), `Couldn't create the ${this.noun.one}.`));
  }

  override async update(id: string, input: I): Promise<T> {
    return this.toModel(await this.call(this.http.put<D>(`${this.base}/${id}`, input), `Couldn't save the ${this.noun.one}.`));
  }

  override async setActive(id: string, isActive: boolean): Promise<T> {
    return this.toModel(
      await this.call(
        this.http.patch<D>(`${this.base}/${id}/active`, { isActive }),
        `Couldn't ${isActive ? 'activate' : 'deactivate'} the ${this.noun.one}.`,
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), `Couldn't delete the ${this.noun.one}.`);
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

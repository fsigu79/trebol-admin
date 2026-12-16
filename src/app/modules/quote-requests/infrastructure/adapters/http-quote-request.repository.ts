import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import {
  QuoteProductReference,
  QuoteRequest,
  QuoteRequestCounts,
  QuoteRequestItem,
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestStatus,
  QuoteRequestSummary,
  QuoteRequestType,
  QuoteRequestTypeCounts,
} from '../../domain/models/quote-request';
import { QuoteRequestRepository } from '../../domain/ports/quote-request.repository';

/** Respuesta del backend (fechas como texto ISO). */
interface QuoteRequestSummaryDto {
  id: string;
  number: number;
  /** 'TR-' y el número con ceros hasta 5 dígitos (la arma el backend). */
  reference: string;
  /** Las anteriores al campo no lo traen: son cotizaciones. */
  type?: QuoteRequestType;
  firstName: string;
  lastName: string;
  company: string | null;
  email: string;
  country: string;
  phone: string;
  importsFromEcuador: boolean;
  message: string | null;
  status: QuoteRequestStatus;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
}

/** Un backend anterior no manda `product`. */
type QuoteRequestItemDto = Omit<QuoteRequestItem, 'product'> & { product?: QuoteProductReference | null };

interface QuoteRequestDto extends Omit<QuoteRequestSummaryDto, 'itemCount'> {
  itemCount?: number;
  items: QuoteRequestItemDto[];
}

interface QuoteRequestPageDto {
  items: QuoteRequestSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
  counts: Partial<QuoteRequestCounts>;
  typeCounts?: Partial<QuoteRequestTypeCounts>;
}

/** Adaptador HTTP: {apiUrl}/quote-requests. Traduce errores HTTP a DomainError. */
@Injectable()
export class HttpQuoteRequestRepository extends QuoteRequestRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/quote-requests`;

  override async list({ status, type, page, pageSize }: QuoteRequestQuery): Promise<QuoteRequestPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    if (type) params = params.set('type', type);
    const dto = await this.call(
      this.http.get<QuoteRequestPageDto>(this.base, { params }),
      'No se pudieron cargar las solicitudes.',
    );
    return {
      items: dto.items.map(toSummary),
      total: dto.total,
      page: dto.page,
      pageSize: dto.pageSize,
      counts: { new: dto.counts.new ?? 0, in_progress: dto.counts.in_progress ?? 0, closed: dto.counts.closed ?? 0 },
      typeCounts: { quote: dto.typeCounts?.quote ?? 0, contact: dto.typeCounts?.contact ?? 0 },
    };
  }

  override async get(id: string): Promise<QuoteRequest> {
    return toQuoteRequest(
      await this.call(this.http.get<QuoteRequestDto>(`${this.base}/${id}`), 'No se pudo cargar la solicitud.'),
    );
  }

  override async setStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest> {
    return toQuoteRequest(
      await this.call(
        this.http.patch<QuoteRequestDto>(`${this.base}/${id}`, { status }),
        'No se pudo cambiar el estado de la solicitud.',
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), 'No se pudo borrar la solicitud.');
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request, { defaultValue: undefined as T });
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toSummary(dto: QuoteRequestSummaryDto): QuoteRequestSummary {
  return {
    id: dto.id,
    number: dto.number,
    reference: dto.reference,
    type: dto.type ?? 'quote',
    firstName: dto.firstName,
    lastName: dto.lastName,
    company: dto.company ?? null,
    email: dto.email,
    country: dto.country,
    phone: dto.phone,
    importsFromEcuador: dto.importsFromEcuador,
    message: dto.message ?? null,
    status: dto.status,
    createdAt: new Date(dto.createdAt),
    updatedAt: new Date(dto.updatedAt),
    itemCount: dto.itemCount,
  };
}

function toQuoteRequest(dto: QuoteRequestDto): QuoteRequest {
  const items = (dto.items ?? []).map(
    (item): QuoteRequestItem => ({
      productId: item.productId ?? null,
      productName: item.productName,
      productSlug: item.productSlug,
      categoryName: item.categoryName ?? null,
      product: item.product ? toProductReference(item.product) : null,
    }),
  );
  return { ...toSummary({ ...dto, itemCount: dto.itemCount ?? items.length }), items };
}

function toProductReference(dto: QuoteProductReference): QuoteProductReference {
  return {
    id: dto.id,
    isPublished: dto.isPublished,
    imageUrl: dto.imageUrl ?? null,
    colors: dto.colors ?? [],
    stemLengths: (dto.stemLengths ?? []).map(({ label, detail }) => ({ label, detail: detail ?? null })),
    boxes: (dto.boxes ?? []).map(({ name, detail, stemsPerBox }) => ({ name, detail: detail ?? null, stemsPerBox })),
    specs: dto.specs ?? [],
  };
}

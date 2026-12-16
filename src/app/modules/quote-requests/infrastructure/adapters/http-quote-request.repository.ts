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

/** Backend response (dates as ISO strings). */
interface QuoteRequestSummaryDto {
  id: string;
  number: number;
  /** 'TR-' plus the number zero-padded to 5 digits (built by the backend). */
  reference: string;
  /** Requests older than this field don't have it: they are quotes. */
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

/** An older backend doesn't send `product`. */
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

/** HTTP adapter: {apiUrl}/quote-requests. Maps HTTP errors to DomainError. */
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
      "Couldn't load the requests.",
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
      await this.call(this.http.get<QuoteRequestDto>(`${this.base}/${id}`), "Couldn't load the request."),
    );
  }

  override async setStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest> {
    return toQuoteRequest(
      await this.call(
        this.http.patch<QuoteRequestDto>(`${this.base}/${id}`, { status }),
        "Couldn't change the request status.",
      ),
    );
  }

  override async remove(id: string): Promise<void> {
    await this.call(this.http.delete<void>(`${this.base}/${id}`), "Couldn't delete the request.");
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

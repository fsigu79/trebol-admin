import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import {
  CategorySnapshot,
  ProductSnapshot,
  RecentRequest,
  RequestInbox,
  RequestStats,
  RequestStatus,
  RequestType,
} from '../../domain/models/dashboard';
import { DashboardRepository } from '../../domain/ports/dashboard.repository';

/** Only the fields the dashboard uses; the backend sends more. */
interface RecentRequestDto {
  id: string;
  reference: string;
  /** Those created before the field existed don't have it: they are quotes. */
  type?: RequestType;
  firstName: string;
  lastName: string;
  company: string | null;
  country: string;
  status: RequestStatus;
  createdAt: string;
  itemCount: number;
}

interface InboxDto {
  items: RecentRequestDto[];
  counts: Record<RequestStatus, number>;
  typeCounts?: Record<RequestType, number>;
}

interface ProductDto {
  id: string;
  name: string;
  isActive: boolean;
  isBestSeller: boolean;
  images: unknown[];
  categoryId: string | null;
}

interface CategoryDto {
  id: string;
  name: string;
  isActive: boolean;
  productCount: number;
}

@Injectable()
export class HttpDashboardRepository extends DashboardRepository {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);

  requestStats(): Promise<RequestStats> {
    return this.call(this.http.get<RequestStats>(`${this.api}/quote-requests/stats`));
  }

  async inbox(limit: number): Promise<RequestInbox> {
    const params = new HttpParams().set('page', 1).set('pageSize', limit);
    const dto = await this.call(this.http.get<InboxDto>(`${this.api}/quote-requests`, { params }));
    return {
      recent: dto.items.map(toRecentRequest),
      counts: dto.counts,
      typeCounts: dto.typeCounts ?? { quote: 0, contact: 0 },
    };
  }

  async products(): Promise<ProductSnapshot[]> {
    const dto = await this.call(this.http.get<ProductDto[]>(`${this.api}/products`));
    return dto.map((p) => ({
      id: p.id,
      name: p.name,
      isActive: p.isActive,
      isBestSeller: p.isBestSeller,
      imageCount: p.images?.length ?? 0,
      categoryId: p.categoryId,
    }));
  }

  async categories(): Promise<CategorySnapshot[]> {
    const dto = await this.call(this.http.get<CategoryDto[]>(`${this.api}/categories`));
    return dto.map(({ id, name, isActive, productCount }) => ({ id, name, isActive, productCount }));
  }

  private async call<T>(request: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error);
    }
  }
}

function toRecentRequest(dto: RecentRequestDto): RecentRequest {
  return {
    id: dto.id,
    reference: dto.reference,
    type: dto.type ?? 'quote',
    firstName: dto.firstName,
    lastName: dto.lastName,
    company: dto.company,
    country: dto.country,
    status: dto.status,
    createdAt: new Date(dto.createdAt),
    itemCount: dto.itemCount,
  };
}

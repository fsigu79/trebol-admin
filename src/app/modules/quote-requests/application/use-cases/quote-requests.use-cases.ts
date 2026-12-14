import { DomainError } from '@shared/domain/domain-error';
import {
  QuoteRequest,
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestStatus,
  isQuoteRequestStatus,
} from '../../domain/models/quote-request';
import { QuoteRequestRepository } from '../../domain/ports/quote-request.repository';

export class ListQuoteRequestsUseCase {
  constructor(private readonly repository: QuoteRequestRepository) {}

  execute(query: QuoteRequestQuery): Promise<QuoteRequestPage> {
    return this.repository.list(query);
  }
}

/** Solo lee: abrir una solicitud nueva no la marca como "En proceso". */
export class GetQuoteRequestUseCase {
  constructor(private readonly repository: QuoteRequestRepository) {}

  execute(id: string): Promise<QuoteRequest> {
    return this.repository.get(id);
  }
}

export class ChangeQuoteRequestStatusUseCase {
  constructor(private readonly repository: QuoteRequestRepository) {}

  async execute(request: QuoteRequest, status: QuoteRequestStatus): Promise<QuoteRequest> {
    if (!isQuoteRequestStatus(status)) throw new DomainError('Estado no válido', 'QUOTE_REQUEST_INVALID_STATUS');
    if (request.status === status) return request;
    return this.repository.setStatus(request.id, status);
  }
}

export class DeleteQuoteRequestUseCase {
  constructor(private readonly repository: QuoteRequestRepository) {}

  execute(id: string): Promise<void> {
    return this.repository.remove(id);
  }
}

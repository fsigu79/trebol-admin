import { QuoteRequest, QuoteRequestPage, QuoteRequestQuery, QuoteRequestStatus } from '../models/quote-request';

/** Port to where requests live: quotes and contact messages (backend /quote-requests). */
export abstract class QuoteRequestRepository {
  /** One page, newest first, with totals by status and by type. */
  abstract list(query: QuoteRequestQuery): Promise<QuoteRequestPage>;
  /** Not found: DomainError HTTP_404. */
  abstract get(id: string): Promise<QuoteRequest>;
  abstract setStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest>;
  abstract remove(id: string): Promise<void>;
}

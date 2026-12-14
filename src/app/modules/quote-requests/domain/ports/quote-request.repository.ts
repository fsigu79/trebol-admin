import { QuoteRequest, QuoteRequestPage, QuoteRequestQuery, QuoteRequestStatus } from '../models/quote-request';

/** Puerto hacia donde viven las solicitudes: cotizaciones y mensajes de contacto (backend /quote-requests). */
export abstract class QuoteRequestRepository {
  /** Una página, las más nuevas primero, con los totales por estado y por tipo. */
  abstract list(query: QuoteRequestQuery): Promise<QuoteRequestPage>;
  /** No existe: DomainError HTTP_404. */
  abstract get(id: string): Promise<QuoteRequest>;
  abstract setStatus(id: string, status: QuoteRequestStatus): Promise<QuoteRequest>;
  abstract remove(id: string): Promise<void>;
}

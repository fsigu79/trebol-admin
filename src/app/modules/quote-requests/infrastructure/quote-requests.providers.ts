import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  ChangeQuoteRequestStatusUseCase,
  DeleteQuoteRequestUseCase,
  GetQuoteRequestUseCase,
  ListQuoteRequestsUseCase,
} from '../application/use-cases/quote-requests.use-cases';
import { QuoteRequestRepository } from '../domain/ports/quote-request.repository';
import { HttpQuoteRequestRepository } from './adapters/http-quote-request.repository';

const QUOTE_REQUEST_USE_CASES = [
  ListQuoteRequestsUseCase,
  GetQuoteRequestUseCase,
  ChangeQuoteRequestStatusUseCase,
  DeleteQuoteRequestUseCase,
] as const;

/** quote-requests composition root: port → adapter, and use cases. */
export function provideQuoteRequests(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: QuoteRequestRepository, useClass: HttpQuoteRequestRepository },
    ...QUOTE_REQUEST_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: QuoteRequestRepository) => new UseCase(r),
      deps: [QuoteRequestRepository],
    })),
  ]);
}

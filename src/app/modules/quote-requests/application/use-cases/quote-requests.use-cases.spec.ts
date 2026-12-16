import { DomainError } from '@shared/domain/domain-error';
import {
  QuoteRequest,
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestStatus,
  parsePageNumber,
  parsePageSize,
  parseQuoteRequestFilter,
} from '../../domain/models/quote-request';
import { QuoteRequestRepository } from '../../domain/ports/quote-request.repository';
import {
  ChangeQuoteRequestStatusUseCase,
  DeleteQuoteRequestUseCase,
  GetQuoteRequestUseCase,
  ListQuoteRequestsUseCase,
} from './quote-requests.use-cases';

const request = (status: QuoteRequestStatus = 'new'): QuoteRequest => ({
  id: 'q1',
  number: 1,
  reference: 'TR-00001',
  type: 'quote',
  firstName: 'Ana',
  lastName: 'Torres',
  company: null,
  email: 'ana@example.com',
  country: 'US',
  phone: '+15551234567',
  importsFromEcuador: true,
  message: null,
  status,
  createdAt: new Date('2026-12-10T10:00:00Z'),
  updatedAt: new Date('2026-12-10T10:00:00Z'),
  itemCount: 0,
  items: [],
});

class FakeQuoteRequestRepository extends QuoteRequestRepository {
  readonly calls: string[] = [];
  override async list(query: QuoteRequestQuery): Promise<QuoteRequestPage> {
    this.calls.push(`list:${query.status ?? 'all'}:${query.page}:${query.pageSize}`);
    return { items: [], total: 0, page: query.page, pageSize: query.pageSize, counts: { new: 0, in_progress: 0, closed: 0 }, typeCounts: { quote: 0, contact: 0 } };
  }
  override async get(id: string) {
    this.calls.push(`get:${id}`);
    return request();
  }
  override async setStatus(id: string, status: QuoteRequestStatus) {
    this.calls.push(`status:${id}:${status}`);
    return request(status);
  }
  override async remove(id: string) {
    this.calls.push(`remove:${id}`);
  }
}

describe('Quote request use cases', () => {
  it('lists with the requested filter and page', async () => {
    const repo = new FakeQuoteRequestRepository();
    await new ListQuoteRequestsUseCase(repo).execute({ status: 'new', page: 2, pageSize: 20 });
    await new ListQuoteRequestsUseCase(repo).execute({ page: 1, pageSize: 10 });
    expect(repo.calls).toEqual(['list:new:2:20', 'list:all:1:10']);
  });

  it('opening a request only reads it: its status does not change', async () => {
    const repo = new FakeQuoteRequestRepository();
    const opened = await new GetQuoteRequestUseCase(repo).execute('q1');
    expect(opened.status).toBe('new');
    expect(repo.calls).toEqual(['get:q1']);
  });

  it('changes the status, and skips the backend if it already has it', async () => {
    const repo = new FakeQuoteRequestRepository();
    const useCase = new ChangeQuoteRequestStatusUseCase(repo);
    expect((await useCase.execute(request('new'), 'in_progress')).status).toBe('in_progress');
    await useCase.execute(request('closed'), 'closed');
    expect(repo.calls).toEqual(['status:q1:in_progress']);
  });

  it('rejects an unknown status', async () => {
    const repo = new FakeQuoteRequestRepository();
    await expect(
      new ChangeQuoteRequestStatusUseCase(repo).execute(request(), 'archived' as QuoteRequestStatus),
    ).rejects.toThrow(DomainError);
    expect(repo.calls).toEqual([]);
  });

  it('deletes by id', async () => {
    const repo = new FakeQuoteRequestRepository();
    await new DeleteQuoteRequestUseCase(repo).execute('q1');
    expect(repo.calls).toEqual(['remove:q1']);
  });
});

describe('List parameters (URL)', () => {
  it('the filter accepts only known statuses', () => {
    expect(parseQuoteRequestFilter('in_progress')).toBe('in_progress');
    expect(parseQuoteRequestFilter('other')).toBe('all');
    expect(parseQuoteRequestFilter(undefined)).toBe('all');
  });

  it('the page is an integer from 1 and the size one of those offered', () => {
    expect([parsePageNumber('3'), parsePageNumber('0'), parsePageNumber('-2'), parsePageNumber('1.5'), parsePageNumber(null)]).toEqual([
      3, 1, 1, 1, 1,
    ]);
    expect([parsePageSize('50'), parsePageSize('7'), parsePageSize(undefined)]).toEqual([50, 20, 20]);
  });
});

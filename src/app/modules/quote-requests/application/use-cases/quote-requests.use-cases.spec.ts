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

describe('Casos de uso de cotizaciones', () => {
  it('lista con el filtro y la página pedidos', async () => {
    const repo = new FakeQuoteRequestRepository();
    await new ListQuoteRequestsUseCase(repo).execute({ status: 'new', page: 2, pageSize: 20 });
    await new ListQuoteRequestsUseCase(repo).execute({ page: 1, pageSize: 10 });
    expect(repo.calls).toEqual(['list:new:2:20', 'list:all:1:10']);
  });

  it('abrir una solicitud solo la lee: no cambia su estado', async () => {
    const repo = new FakeQuoteRequestRepository();
    const opened = await new GetQuoteRequestUseCase(repo).execute('q1');
    expect(opened.status).toBe('new');
    expect(repo.calls).toEqual(['get:q1']);
  });

  it('cambia el estado, y no llama al backend si ya lo tiene', async () => {
    const repo = new FakeQuoteRequestRepository();
    const useCase = new ChangeQuoteRequestStatusUseCase(repo);
    expect((await useCase.execute(request('new'), 'in_progress')).status).toBe('in_progress');
    await useCase.execute(request('closed'), 'closed');
    expect(repo.calls).toEqual(['status:q1:in_progress']);
  });

  it('rechaza un estado desconocido', async () => {
    const repo = new FakeQuoteRequestRepository();
    await expect(
      new ChangeQuoteRequestStatusUseCase(repo).execute(request(), 'archived' as QuoteRequestStatus),
    ).rejects.toThrow(DomainError);
    expect(repo.calls).toEqual([]);
  });

  it('borra por id', async () => {
    const repo = new FakeQuoteRequestRepository();
    await new DeleteQuoteRequestUseCase(repo).execute('q1');
    expect(repo.calls).toEqual(['remove:q1']);
  });
});

describe('Parámetros de la lista (URL)', () => {
  it('el filtro acepta solo estados conocidos', () => {
    expect(parseQuoteRequestFilter('in_progress')).toBe('in_progress');
    expect(parseQuoteRequestFilter('otro')).toBe('all');
    expect(parseQuoteRequestFilter(undefined)).toBe('all');
  });

  it('la página es un entero desde 1 y el tamaño uno de los ofrecidos', () => {
    expect([parsePageNumber('3'), parsePageNumber('0'), parsePageNumber('-2'), parsePageNumber('1.5'), parsePageNumber(null)]).toEqual([
      3, 1, 1, 1, 1,
    ]);
    expect([parsePageSize('50'), parsePageSize('7'), parsePageSize(undefined)]).toEqual([50, 20, 20]);
  });
});

import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { DomainError } from '@shared/domain/domain-error';
import { ListQuoteRequestsUseCase } from '../../../application/use-cases/quote-requests.use-cases';
import {
  QuoteRequestPage,
  QuoteRequestQuery,
  QuoteRequestStatus,
  QuoteRequestSummary,
} from '../../../domain/models/quote-request';
import { QuoteRequestsPage } from './quote-requests.page';

const summary = (id: string, firstName: string, status: QuoteRequestStatus, extra: Partial<QuoteRequestSummary> = {}): QuoteRequestSummary => ({
  id,
  number: id === 'a' ? 4 : 3,
  reference: id === 'a' ? 'TR-00004' : 'TR-00003',
  type: 'quote',
  firstName,
  lastName: 'Pérez',
  company: null,
  email: `${id}@example.com`,
  country: 'EC',
  phone: '+593991234567',
  importsFromEcuador: false,
  message: null,
  status,
  createdAt: new Date(Date.now() - 5 * 60 * 1000),
  updatedAt: new Date(),
  itemCount: 2,
  ...extra,
});

const COUNTS = { new: 2, in_progress: 1, closed: 0 };
const TYPE_COUNTS = { quote: 2, contact: 1 };

const pageOf = (items: QuoteRequestSummary[], query: QuoteRequestQuery, total = items.length): QuoteRequestPage => ({
  items,
  total,
  page: query.page,
  pageSize: query.pageSize,
  counts: COUNTS,
  typeCounts: TYPE_COUNTS,
});

describe('QuoteRequestsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(
    params: { status?: string; type?: string; page?: string; pageSize?: string } = {},
    list = vi.fn(async (query: QuoteRequestQuery) =>
      pageOf(
        [
          summary('a', 'Ana', 'new', { company: 'Flores SA' }),
          summary('b', 'Luis', 'in_progress', { type: 'contact', itemCount: 0 }),
        ],
        query,
      ),
    ),
  ) {
    TestBed.configureTestingModule({
      imports: [QuoteRequestsPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListQuoteRequestsUseCase, useValue: { execute: list } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(QuoteRequestsPage);
    for (const [key, value] of Object.entries(params)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const rows = () => [...el.querySelectorAll('tbody tr[id]')];
    const tab = (value: string) => el.querySelector<HTMLButtonElement>(`#quote-requests-filter-${value}`)!;
    const typeTab = (value: string) => el.querySelector<HTMLButtonElement>(`#quote-requests-type-${value}`)!;
    return { fixture, el, settle, rows, tab, typeTab, list, navigate };
  }

  it('título "Solicitudes" con subtítulo que menciona cotizaciones y mensajes de contacto', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Solicitudes');
    const subtitle = el.querySelector('h1 + p')!.textContent!;
    expect(subtitle).toContain('Cotizaciones');
    expect(subtitle).toContain('mensajes de contacto');
  });

  it('muestra una fila por solicitud con referencia, fecha relativa, tipo, nombre, empresa, país, productos y estado', async () => {
    const { el, rows, list } = await setup();
    expect(list).toHaveBeenCalledWith({ status: undefined, type: undefined, page: 1, pageSize: 20 });
    expect([...el.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toEqual([
      'N.º', 'Recibida', 'Tipo', 'Nombre', 'Empresa', 'Email', 'País', 'Productos', 'Estado', 'Acciones',
    ]);
    expect(rows().map((r) => r.querySelector('.quote-request-type')!.textContent!.trim())).toEqual(['Cotización', 'Contacto']);
    // Un mensaje de contacto no tiene productos: "—" en lugar de 0.
    expect(rows().map((r) => r.querySelector('.quote-request-products')!.textContent!.trim())).toEqual(['2', '—']);
    const first = rows()[0];
    expect(first.id).toBe('quote-request-a');
    expect(rows().map((r) => r.querySelector('.quote-request-reference')!.textContent!.trim())).toEqual(['TR-00004', 'TR-00003']);
    expect(first.querySelector('.quote-request-reference')!.getAttribute('href')).toBe('/a');
    expect(first.querySelector('.quote-request-date')!.textContent!.trim()).toBe('hace 5 minutos');
    expect(first.querySelector('.quote-request-name')!.textContent!.trim()).toBe('Ana Pérez');
    expect(first.querySelector('.quote-request-name')!.getAttribute('href')).toBe('/a');
    expect(first.textContent).toContain('Flores SA');
    expect(first.textContent).toContain('Ecuador');
    expect(rows().map((r) => r.querySelector('.quote-request-status')!.textContent!.trim())).toEqual(['Nueva', 'En proceso']);
  });

  it('las pestañas muestran los totales globales y marcan el filtro de la URL', async () => {
    const { tab, list } = await setup({ status: 'new' });
    expect(list).toHaveBeenCalledWith({ status: 'new', type: undefined, page: 1, pageSize: 20 });
    expect(tab('all').textContent!.replace(/\s+/g, ' ').trim()).toBe('Todas 3');
    expect(tab('new').textContent!.replace(/\s+/g, ' ').trim()).toBe('Nuevas 2');
    expect(tab('in_progress').textContent!.replace(/\s+/g, ' ').trim()).toBe('En proceso 1');
    expect(tab('closed').textContent!.replace(/\s+/g, ' ').trim()).toBe('Cerradas 0');
    expect(tab('new').getAttribute('aria-pressed')).toBe('true');
    expect(tab('all').getAttribute('aria-pressed')).toBe('false');
  });

  it('elegir un estado lo pone en la URL y vuelve a la primera página', async () => {
    const { tab, settle, navigate } = await setup({ page: '2' });
    tab('in_progress').click();
    await settle();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { status: 'in_progress', type: null, page: null, pageSize: null },
    }));
  });

  it('el filtro por tipo muestra los totales globales por tipo y marca el de la URL', async () => {
    const { typeTab, list } = await setup({ type: 'contact', status: 'new' });
    expect(list).toHaveBeenCalledWith({ status: 'new', type: 'contact', page: 1, pageSize: 20 });
    expect(typeTab('all').textContent!.replace(/\s+/g, ' ').trim()).toBe('Todas 3');
    expect(typeTab('quote').textContent!.replace(/\s+/g, ' ').trim()).toBe('Cotizaciones 2');
    expect(typeTab('contact').textContent!.replace(/\s+/g, ' ').trim()).toBe('Mensajes de contacto 1');
    expect(typeTab('contact').getAttribute('aria-pressed')).toBe('true');
    expect(typeTab('all').getAttribute('aria-pressed')).toBe('false');
  });

  it('elegir un tipo lo pone en la URL (conservando el estado) y vuelve a la primera página', async () => {
    const { typeTab, settle, navigate } = await setup({ status: 'closed', page: '3' });
    typeTab('contact').click();
    await settle();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { status: 'closed', type: 'contact', page: null, pageSize: null },
    }));
    // El tipo ya elegido (la URL de la prueba no cambia: "Todas") no vuelve a navegar.
    navigate.mockClear();
    typeTab('all').click();
    await settle();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('cambiar de página la pone en la URL (desde 1)', async () => {
    const list = vi.fn(async (query: QuoteRequestQuery) =>
      pageOf(Array.from({ length: 10 }, (_, i) => summary(`q${i}`, `Cliente ${i}`, 'new')), query, 25),
    );
    const { el, settle, navigate } = await setup({ pageSize: '10' }, list);
    el.querySelector<HTMLButtonElement>('button[aria-label="Página siguiente"]')!.click();
    await settle();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { status: null, type: null, page: 2, pageSize: 10 },
    }));
  });

  it('una página que ya no existe lleva a la última', async () => {
    const list = vi.fn(async (query: QuoteRequestQuery) => pageOf([], query, 3));
    const { settle, navigate } = await setup({ page: '9' }, list);
    await settle();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      replaceUrl: true,
      queryParams: { status: null, type: null, page: null, pageSize: null },
    }));
  });

  it('sin solicitudes en el filtro muestra el estado vacío y "Ver todas" quita ambos filtros', async () => {
    const list = vi.fn(async (query: QuoteRequestQuery) => pageOf([], query));
    const { el, settle, navigate } = await setup({ status: 'closed' }, list);
    expect(el.querySelector('#quote-requests-empty')!.textContent!.trim()).toBe('No hay solicitudes cerradas.');
    expect(el.querySelector('table')).toBeNull();
    [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Ver todas'))!.click();
    await settle();
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { status: null, type: null, page: null, pageSize: null },
    }));
  });

  it('el estado vacío nombra el tipo filtrado', async () => {
    const list = vi.fn(async (query: QuoteRequestQuery) => pageOf([], query));
    const { el } = await setup({ status: 'new', type: 'contact' }, list);
    expect(el.querySelector('#quote-requests-empty')!.textContent!.trim()).toBe('No hay mensajes de contacto nuevos.');
  });

  it('si falla la carga muestra el error y permite reintentar', async () => {
    let fail = true;
    const list = vi.fn(async (query: QuoteRequestQuery) => {
      if (fail) throw new DomainError('No hay conexión con el servidor.', 'NETWORK');
      return pageOf([summary('a', 'Ana', 'new')], query);
    });
    const { el, settle, rows } = await setup({}, list);
    expect(el.querySelector('[role=alert]')!.textContent).toContain('No hay conexión con el servidor.');
    fail = false;
    [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Reintentar'))!.click();
    await settle();
    expect(el.querySelector('[role=alert]')).toBeNull();
    expect(rows()).toHaveLength(1);
  });
});

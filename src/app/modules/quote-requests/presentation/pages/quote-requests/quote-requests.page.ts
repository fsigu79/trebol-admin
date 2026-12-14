import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { DomainError } from '@shared/domain/domain-error';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPaginatorComponent, pageCountOf } from '@shared/ui/paginator.component';
import { UiPillComponent } from '@shared/ui/pill.component';
import { ListQuoteRequestsUseCase } from '../../../application/use-cases/quote-requests.use-cases';
import {
  DEFAULT_QUOTE_REQUEST_PAGE_SIZE,
  QUOTE_REQUEST_PAGE_SIZES,
  QUOTE_REQUEST_STATUS_LABELS,
  QUOTE_REQUEST_TYPE_LABELS,
  QuoteRequestFilter,
  QuoteRequestPage,
  QuoteRequestTypeFilter,
  fullNameOf,
  parsePageNumber,
  parsePageSize,
  parseQuoteRequestFilter,
  parseQuoteRequestTypeFilter,
  totalOf,
} from '../../../domain/models/quote-request';
import {
  QUOTE_REQUEST_STATUS_TONES,
  QUOTE_REQUEST_TYPE_TONES,
  absoluteDate,
  countryName,
  relativeTime,
} from '../../quote-request-format';

/** Cómo se nombra cada tipo en el texto de la lista (plural y género, para el estado vacío). */
const TYPE_NOUNS: Readonly<Record<QuoteRequestTypeFilter, { plural: string; feminine: boolean }>> = {
  all: { plural: 'solicitudes', feminine: true },
  quote: { plural: 'cotizaciones', feminine: true },
  contact: { plural: 'mensajes de contacto', feminine: false },
};

interface ListState {
  filter: QuoteRequestFilter;
  type: QuoteRequestTypeFilter;
  /** Desde 1, como en la URL. */
  page: number;
  pageSize: number;
}

/**
 * Ventas › Solicitudes: el buzón de los formularios "Get your quote" (cotizaciones) y "Contact us"
 * (mensajes de contacto) del sitio, las más nuevas primero. Los filtros por estado y por tipo, la página
 * y las filas por página viven en la URL (?status=new&type=contact&page=2&pageSize=50),
 * así se pueden recargar o compartir.
 */
@Component({
  selector: 'app-quote-requests-page',
  imports: [MaterialModule, RouterLink, TablerIconsModule, UiPillComponent, UiPaginatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quote-requests.page.html',
})
export class QuoteRequestsPage {
  private readonly listQuoteRequests = inject(ListQuoteRequestsUseCase);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Parámetros de la URL (withComponentInputBinding). */
  readonly status = input<string>();
  readonly type = input<string>();
  readonly page = input<string>();
  readonly pageSize = input<string>();

  protected readonly state = computed<ListState>(() => ({
    filter: parseQuoteRequestFilter(this.status()),
    type: parseQuoteRequestTypeFilter(this.type()),
    page: parsePageNumber(this.page()),
    pageSize: parsePageSize(this.pageSize()),
  }));

  protected readonly result = signal<QuoteRequestPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);

  protected readonly pageSizes = QUOTE_REQUEST_PAGE_SIZES;
  protected readonly labels = QUOTE_REQUEST_STATUS_LABELS;
  protected readonly tones = QUOTE_REQUEST_STATUS_TONES;
  protected readonly typeLabels = QUOTE_REQUEST_TYPE_LABELS;
  protected readonly typeTones = QUOTE_REQUEST_TYPE_TONES;
  protected readonly fullNameOf = fullNameOf;
  protected readonly totalOf = totalOf;
  protected readonly countryName = countryName;
  protected readonly absoluteDate = absoluteDate;
  protected readonly relativeTime = (date: Date) => relativeTime(date, this.now);

  /** Pestañas de estado con su contador (los contadores son globales, no dependen del filtro). */
  protected readonly tabs = computed(() => {
    const counts = this.result()?.counts;
    const tabs: { value: QuoteRequestFilter; label: string; count: number | null }[] = [
      { value: 'all', label: 'Todas', count: counts ? totalOf(counts) : null },
      { value: 'new', label: 'Nuevas', count: counts?.new ?? null },
      { value: 'in_progress', label: 'En proceso', count: counts?.in_progress ?? null },
      { value: 'closed', label: 'Cerradas', count: counts?.closed ?? null },
    ];
    return tabs;
  });

  /** Filtro por tipo con su contador (también global). */
  protected readonly typeTabs = computed(() => {
    const typeCounts = this.result()?.typeCounts;
    const tabs: { value: QuoteRequestTypeFilter; label: string; count: number | null }[] = [
      { value: 'all', label: 'Todas', count: typeCounts ? typeCounts.quote + typeCounts.contact : null },
      { value: 'quote', label: 'Cotizaciones', count: typeCounts?.quote ?? null },
      { value: 'contact', label: 'Mensajes de contacto', count: typeCounts?.contact ?? null },
    ];
    return tabs;
  });

  /** Hay algún filtro aplicado (estado o tipo). */
  protected readonly filtered = computed(() => this.state().filter !== 'all' || this.state().type !== 'all');

  /** Texto del estado vacío según los filtros ("No hay mensajes de contacto nuevos."). */
  protected readonly emptyMessage = computed(() => {
    const { filter, type } = this.state();
    const noun = TYPE_NOUNS[type];
    if (filter === 'all') {
      return type === 'all' ? 'Aún no llegan solicitudes.' : `Aún no llegan ${noun.plural}.`;
    }
    const adjective = {
      new: noun.feminine ? 'nuevas' : 'nuevos',
      in_progress: 'en proceso',
      closed: noun.feminine ? 'cerradas' : 'cerrados',
    }[filter];
    return `No hay ${noun.plural} ${adjective}.`;
  });

  /** Para el paginador (que cuenta desde 0). */
  protected readonly pageIndex = computed(() => this.state().page - 1);

  /** "Ahora" fijo por carga: así "hace 5 minutos" no cambia entre una detección de cambios y otra. */
  private now = new Date();
  /** Cambios de la URL pedidos en el mismo instante (p. ej. filas por página + página) van juntos. */
  private pending: Partial<ListState> | null = null;
  private request = 0;

  constructor() {
    effect(() => {
      const state = this.state();
      untracked(() => void this.load(state));
    });
  }

  protected reload(): Promise<void> {
    return this.load(this.state());
  }

  protected setFilter(filter: QuoteRequestFilter): void {
    if (filter === this.state().filter) return;
    this.navigate({ filter, page: 1 });
  }

  protected setType(type: QuoteRequestTypeFilter): void {
    if (type === this.state().type) return;
    this.navigate({ type, page: 1 });
  }

  protected clearFilters(): void {
    this.navigate({ filter: 'all', type: 'all', page: 1 });
  }

  protected setPageIndex(index: number): void {
    this.navigate({ page: index + 1 });
  }

  protected setPageSize(size: number): void {
    this.navigate({ pageSize: size });
  }

  private async load(state: ListState): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const result = await this.listQuoteRequests.execute({
        status: state.filter === 'all' ? undefined : state.filter,
        type: state.type === 'all' ? undefined : state.type,
        page: state.page,
        pageSize: state.pageSize,
      });
      if (request !== this.request) return;
      // Una página que ya no existe (p. ej. ?page=99): a la última que tiene algo.
      const last = pageCountOf(result.total, state.pageSize);
      if (state.page > last && result.total > 0) {
        this.navigate({ page: last }, true);
        return;
      }
      this.now = new Date();
      this.result.set(result);
    } catch (error) {
      if (request !== this.request) return;
      this.loadError.set(error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  private navigate(change: Partial<ListState>, replaceUrl = false): void {
    const first = this.pending === null;
    this.pending = { ...this.pending, ...change };
    if (!first) return;
    queueMicrotask(() => {
      const next = { ...this.state(), ...this.pending };
      this.pending = null;
      void this.router.navigate([], {
        relativeTo: this.route,
        replaceUrl,
        queryParams: {
          status: next.filter === 'all' ? null : next.filter,
          type: next.type === 'all' ? null : next.type,
          page: next.page > 1 ? next.page : null,
          pageSize: next.pageSize === DEFAULT_QUOTE_REQUEST_PAGE_SIZE ? null : next.pageSize,
        },
      });
    });
  }
}

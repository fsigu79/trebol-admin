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

/** How each type is named in the list text (plural, for the empty state). */
const TYPE_NOUNS: Readonly<Record<QuoteRequestTypeFilter, string>> = {
  all: 'requests',
  quote: 'quotes',
  contact: 'contact messages',
};

/** Status adjective for the empty state ("No new quotes."). */
const STATUS_ADJECTIVES: Readonly<Record<Exclude<QuoteRequestFilter, 'all'>, string>> = {
  new: 'new',
  in_progress: 'in-progress',
  closed: 'closed',
};

interface ListState {
  filter: QuoteRequestFilter;
  type: QuoteRequestTypeFilter;
  /** 1-based, as in the URL. */
  page: number;
  pageSize: number;
}

/**
 * Sales › Requests: the inbox for the site's "Get your quote" (quotes) and "Contact us"
 * (contact messages) forms, newest first. The status and type filters, the page
 * and the rows per page live in the URL (?status=new&type=contact&page=2&pageSize=50),
 * so they can be reloaded or shared.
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

  /** URL parameters (withComponentInputBinding). */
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

  /** Status tabs with their counter (counters are global, independent of the filter). */
  protected readonly tabs = computed(() => {
    const counts = this.result()?.counts;
    const tabs: { value: QuoteRequestFilter; label: string; count: number | null }[] = [
      { value: 'all', label: 'All', count: counts ? totalOf(counts) : null },
      { value: 'new', label: 'New', count: counts?.new ?? null },
      { value: 'in_progress', label: 'In progress', count: counts?.in_progress ?? null },
      { value: 'closed', label: 'Closed', count: counts?.closed ?? null },
    ];
    return tabs;
  });

  /** Type filter with its counter (also global). */
  protected readonly typeTabs = computed(() => {
    const typeCounts = this.result()?.typeCounts;
    const tabs: { value: QuoteRequestTypeFilter; label: string; count: number | null }[] = [
      { value: 'all', label: 'All', count: typeCounts ? typeCounts.quote + typeCounts.contact : null },
      { value: 'quote', label: 'Quotes', count: typeCounts?.quote ?? null },
      { value: 'contact', label: 'Contact messages', count: typeCounts?.contact ?? null },
    ];
    return tabs;
  });

  /** Some filter is applied (status or type). */
  protected readonly filtered = computed(() => this.state().filter !== 'all' || this.state().type !== 'all');

  /** Empty-state text for the filters ("No new contact messages."). */
  protected readonly emptyMessage = computed(() => {
    const { filter, type } = this.state();
    const noun = TYPE_NOUNS[type];
    if (filter === 'all') return `No ${noun} yet.`;
    return `No ${STATUS_ADJECTIVES[filter]} ${noun}.`;
  });

  /** For the paginator (which counts from 0). */
  protected readonly pageIndex = computed(() => this.state().page - 1);

  /** "Now" fixed per load: so "5 minutes ago" doesn't change between change detection runs. */
  private now = new Date();
  /** URL changes requested at the same moment (e.g. rows per page + page) go together. */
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
      // A page that no longer exists (e.g. ?page=99): go to the last one with items.
      const last = pageCountOf(result.total, state.pageSize);
      if (state.page > last && result.total > 0) {
        this.navigate({ page: last }, true);
        return;
      }
      this.now = new Date();
      this.result.set(result);
    } catch (error) {
      if (request !== this.request) return;
      this.loadError.set(error instanceof DomainError ? error.message : 'Something went wrong. Please try again.');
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

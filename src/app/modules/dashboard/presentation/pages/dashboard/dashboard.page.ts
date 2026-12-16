import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import {
  QUOTE_REQUEST_STATUS_LABELS,
  QUOTE_REQUEST_STATUS_TONES,
  QUOTE_REQUEST_TYPE_LABELS,
  QUOTE_REQUEST_TYPE_TONES,
  absoluteDate,
  countryName,
  relativeTime,
} from '@modules/quote-requests/public-api';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiPillComponent } from '@shared/ui/pill.component';
import {
  LoadCatalogHealthUseCase,
  LoadRequestsOverviewUseCase,
  RequestsOverview,
} from '../../../application/use-cases/dashboard.use-cases';
import {
  CatalogHealth,
  greeting,
  longMonthLabel,
  monthLabel,
  monthOverMonth,
  niceMax,
  percentOf,
  totalOfMonth,
} from '../../../domain/models/dashboard';

/** Loading state of a section: each one loads and fails on its own. */
type Section<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

const ERROR_FALLBACK = "Couldn't load the data.";
const todayFormat = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Admin home with real data: request inbox, activity over the last 6 months,
 * most requested products and countries, and the catalog status. Each section requires its read permission.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, TablerIconsModule, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.page.html',
})
export class DashboardPage {
  private readonly session = inject(CurrentSession);
  private readonly loadRequests = inject(LoadRequestsOverviewUseCase);
  private readonly loadCatalog = inject(LoadCatalogHealthUseCase);

  protected readonly canReadRequests = this.session.hasPermission('quote-requests.read');
  protected readonly canReadProducts = this.session.hasPermission('products.read');
  protected readonly canReadCategories = this.session.hasPermission('categories.read');

  private readonly now = new Date();
  protected readonly greeting = greeting(this.now);
  protected readonly todayLabel = todayFormat.format(this.now);
  protected readonly firstName = computed(() => this.session.user()?.firstName ?? '');

  protected readonly requests = signal<Section<RequestsOverview>>({ status: 'loading' });
  protected readonly catalog = signal<Section<CatalogHealth>>({ status: 'loading' });

  protected readonly statusLabels = QUOTE_REQUEST_STATUS_LABELS;
  protected readonly statusTones = QUOTE_REQUEST_STATUS_TONES;
  protected readonly typeLabels = QUOTE_REQUEST_TYPE_LABELS;
  protected readonly typeTones = QUOTE_REQUEST_TYPE_TONES;
  protected readonly countryName = countryName;
  protected readonly absoluteDate = absoluteDate;
  protected readonly relativeTime = (date: Date) => relativeTime(date, this.now);
  protected readonly percentOf = percentOf;

  protected readonly overview = computed(() => {
    const section = this.requests();
    return section.status === 'ready' ? section.data : null;
  });
  protected readonly requestsError = computed(() => {
    const section = this.requests();
    return section.status === 'error' ? section.message : null;
  });
  protected readonly catalogHealth = computed(() => {
    const section = this.catalog();
    return section.status === 'ready' ? section.data : null;
  });
  protected readonly catalogError = computed(() => {
    const section = this.catalog();
    return section.status === 'error' ? section.message : null;
  });

  /** Monthly chart columns, with heights as % of the axis max. */
  protected readonly chart = computed(() => {
    const months = this.overview()?.stats.months ?? [];
    const max = niceMax(Math.max(0, ...months.map(totalOfMonth)));
    const columns = months.map((m, i) => ({
      month: m.month,
      label: monthLabel(m.month, this.now),
      longLabel: longMonthLabel(m.month),
      quote: m.quote,
      contact: m.contact,
      total: totalOfMonth(m),
      quoteHeight: (m.quote / max) * 100,
      contactHeight: (m.contact / max) * 100,
      isCurrent: i === months.length - 1,
    }));
    return {
      columns,
      ticks: [max, max / 2, 0],
      quotes: months.reduce((sum, m) => sum + m.quote, 0),
      contacts: months.reduce((sum, m) => sum + m.contact, 0),
    };
  });

  protected readonly trend = computed(() => monthOverMonth(this.overview()?.stats.months ?? []));

  /** Ranking bars: width relative to the first one. */
  protected readonly topProducts = computed(() => ranked(this.overview()?.stats.topProducts ?? []));
  protected readonly topCountries = computed(() => ranked(this.overview()?.stats.topCountries ?? []));

  protected readonly importers = computed(() => {
    const data = this.overview()?.stats.importsFromEcuador;
    if (!data) return null;
    const total = data.yes + data.no;
    return { ...data, total, percent: percentOf(data.yes, total) };
  });

  protected readonly categoryBars = computed(() => {
    const health = this.catalogHealth();
    return health ? ranked(health.byCategory.map((c) => ({ ...c, requests: c.products }))) : [];
  });

  constructor() {
    if (this.canReadRequests) void this.reloadRequests();
    if (this.canReadProducts) void this.reloadCatalog();
  }

  protected async reloadRequests(): Promise<void> {
    this.requests.set({ status: 'loading' });
    try {
      this.requests.set({ status: 'ready', data: await this.loadRequests.execute() });
    } catch (error) {
      this.requests.set({ status: 'error', message: messageOf(error) });
    }
  }

  protected async reloadCatalog(): Promise<void> {
    this.catalog.set({ status: 'loading' });
    try {
      this.catalog.set({ status: 'ready', data: await this.loadCatalog.execute(this.canReadCategories) });
    } catch (error) {
      this.catalog.set({ status: 'error', message: messageOf(error) });
    }
  }
}

function ranked<T extends { requests: number }>(rows: readonly T[]): (T & { width: number })[] {
  const max = Math.max(1, ...rows.map((r) => r.requests));
  return rows.map((r) => ({ ...r, width: (r.requests / max) * 100 }));
}

function messageOf(error: unknown): string {
  return error instanceof DomainError ? error.message : ERROR_FALLBACK;
}

import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { PageDetail } from '@core/navigation/page-detail';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPillComponent } from '@shared/ui/pill.component';
import {
  ChangeQuoteRequestStatusUseCase,
  DeleteQuoteRequestUseCase,
  GetQuoteRequestUseCase,
} from '../../../application/use-cases/quote-requests.use-cases';
import {
  QUOTE_REQUEST_STATUSES,
  QUOTE_REQUEST_STATUS_LABELS,
  QUOTE_REQUEST_TYPE_LABELS,
  QuoteRequest,
  QuoteRequestStatus,
  fullNameOf,
} from '../../../domain/models/quote-request';
import {
  QUOTE_REQUEST_STATUS_TONES,
  QUOTE_REQUEST_TYPE_TONES,
  absoluteDate,
  countryName,
  relativeTime,
} from '../../quote-request-format';

export const QUOTE_REQUESTS_URL = '/quote-requests';
/** Editor de productos del admin (módulo products): se enlaza por URL. */
export const PRODUCTS_URL = '/products';

/**
 * Ventas › Solicitudes › <nombre>: el tipo (cotización o mensaje de contacto), los datos de contacto,
 * el mensaje y, en una cotización, los productos pedidos.
 * Abrirla no cambia su estado; cambiarlo (quote-requests.update) y borrarla (quote-requests.delete)
 * se hacen desde la barra superior. Los filtros de la lista viajan en la URL para volver a ella igual.
 */
@Component({
  selector: 'app-quote-request-detail-page',
  imports: [MaterialModule, RouterLink, TablerIconsModule, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quote-request-detail.page.html',
})
export class QuoteRequestDetailPage implements OnInit {
  private readonly getQuoteRequest = inject(GetQuoteRequestUseCase);
  private readonly changeStatus = inject(ChangeQuoteRequestStatusUseCase);
  private readonly deleteQuoteRequest = inject(DeleteQuoteRequestUseCase);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);
  private readonly session = inject(CurrentSession);

  /** Parámetro de ruta (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly canUpdate = this.session.hasPermission('quote-requests.update');
  protected readonly canDelete = this.session.hasPermission('quote-requests.delete');
  /** El enlace al editor de productos solo si se puede abrir. */
  protected readonly canOpenProducts = this.session.hasPermission('products.read');

  protected readonly listUrl = QUOTE_REQUESTS_URL;
  protected readonly productsUrl = PRODUCTS_URL;
  protected readonly statuses = QUOTE_REQUEST_STATUSES;
  protected readonly labels = QUOTE_REQUEST_STATUS_LABELS;
  protected readonly tones = QUOTE_REQUEST_STATUS_TONES;
  protected readonly typeLabels = QUOTE_REQUEST_TYPE_LABELS;
  protected readonly typeTones = QUOTE_REQUEST_TYPE_TONES;

  protected readonly request = signal<QuoteRequest | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Productos con el detalle desplegado (por posición). Empiezan todos cerrados. */
  private readonly expandedItems = signal<ReadonlySet<number>>(new Set());
  /** 'status' o 'delete' mientras se guarda. */
  protected readonly busy = signal<'status' | 'delete' | null>(null);

  protected readonly name = computed(() => {
    const request = this.request();
    return request ? fullNameOf(request) : '';
  });
  protected readonly country = computed(() => {
    const request = this.request();
    return request ? countryName(request.country) : '';
  });
  protected readonly received = computed(() => {
    const request = this.request();
    return request ? { absolute: absoluteDate(request.createdAt), relative: relativeTime(request.createdAt) } : null;
  });

  constructor() {
    // Último tramo de la ruta en la barra superior: Ventas › Solicitudes › <nombre>.
    const pageDetail = inject(PageDetail);
    effect(() => pageDetail.set(this.name() || null));
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.request.set(await this.getQuoteRequest.execute(this.id()));
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected async setStatus(status: QuoteRequestStatus): Promise<void> {
    const current = this.request();
    if (!current || current.status === status || this.busy()) return;
    this.busy.set('status');
    this.errorMessage.set(null);
    try {
      this.request.set(await this.changeStatus.execute(current, status));
      this.notify(`Marcada como "${this.labels[status]}"`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  protected async remove(): Promise<void> {
    const current = this.request();
    if (!current || this.busy()) return;
    const what = current.type === 'contact' ? 'el mensaje de contacto' : 'la cotización';
    if (!confirm(`¿Borrar ${what} de ${fullNameOf(current)}? No se puede deshacer.`)) return;
    this.busy.set('delete');
    this.errorMessage.set(null);
    try {
      await this.deleteQuoteRequest.execute(current.id);
      this.notify(current.type === 'contact' ? 'Mensaje de contacto borrado' : 'Cotización borrada');
      await this.router.navigate([this.listUrl], { queryParams: this.route.snapshot.queryParams });
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  protected isExpanded(index: number): boolean {
    return this.expandedItems().has(index);
  }

  protected toggleItem(index: number): void {
    this.expandedItems.update((open) => {
      const next = new Set(open);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  }

  protected telHref(phone: string): string {
    return `tel:${phone.replace(/[^\d+]/g, '')}`;
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

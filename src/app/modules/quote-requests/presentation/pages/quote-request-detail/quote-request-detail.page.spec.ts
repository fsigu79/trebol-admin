import { importProvidersFrom, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { PageDetail } from '@core/navigation/page-detail';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import {
  ChangeQuoteRequestStatusUseCase,
  DeleteQuoteRequestUseCase,
  GetQuoteRequestUseCase,
} from '../../../application/use-cases/quote-requests.use-cases';
import { QuoteRequest, QuoteRequestStatus } from '../../../domain/models/quote-request';
import { QuoteRequestDetailPage } from './quote-request-detail.page';

const REQUEST: QuoteRequest = {
  id: 'q1',
  number: 4,
  reference: 'TR-00004',
  type: 'quote',
  firstName: 'Ana',
  lastName: 'Torres',
  company: 'Flores Ana LLC',
  email: 'ana@example.com',
  country: 'US',
  phone: '+1 555 123 4567',
  importsFromEcuador: true,
  message: 'Hi,\nI need prices for Valentine\'s Day.',
  status: 'new',
  createdAt: new Date('2026-12-10T10:00:00Z'),
  updatedAt: new Date('2026-12-10T10:00:00Z'),
  itemCount: 2,
  items: [
    {
      productId: 'p1',
      productName: 'Freedom',
      productSlug: 'freedom',
      categoryName: 'Roses',
      product: {
        id: 'p1',
        isPublished: true,
        imageUrl: 'https://cdn/freedom.png',
        colors: [{ name: 'Deep red', hex: '#B91C1C' }],
        stemLengths: [{ label: '60 cm', detail: null }],
        boxes: [{ name: 'QB', detail: 'Quarter box', stemsPerBox: 100 }],
        specs: [{ label: 'Head size', value: '5.5 - 6.0 cm' }],
      },
    },
    { productId: null, productName: 'Old variety', productSlug: 'old', categoryName: null, product: null },
  ],
};

describe('QuoteRequestDetailPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(
    options: { permissions?: string[]; get?: () => Promise<QuoteRequest> } = {},
  ) {
    const permissions = options.permissions ?? ['quote-requests.read', 'quote-requests.update', 'quote-requests.delete', 'products.read'];
    const get = vi.fn(options.get ?? (async () => REQUEST));
    const change = vi.fn(async (r: QuoteRequest, status: QuoteRequestStatus) => ({ ...r, status }));
    const remove = vi.fn(async () => undefined);
    const snack = vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [QuoteRequestDetailPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        {
          provide: CurrentSession,
          useValue: { user: signal({ id: 'u' }), hasPermission: (p: string) => permissions.includes(p) },
        },
        { provide: GetQuoteRequestUseCase, useValue: { execute: get } },
        { provide: ChangeQuoteRequestStatusUseCase, useValue: { execute: change } },
        { provide: DeleteQuoteRequestUseCase, useValue: { execute: remove } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(QuoteRequestDetailPage);
    fixture.componentRef.setInput('id', 'q1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const statusButton = (label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('#quote-request-status-control button')].find(
        (b) => b.textContent!.trim() === label,
      )!;
    return { el, fixture, settle, get, change, remove, snack, navigate, statusButton };
  }

  it('shows the contact with mailto: and tel: links, the country in English and whether they import from Ecuador', async () => {
    const { el, get } = await setup();
    expect(get).toHaveBeenCalledWith('q1');
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Ana Torres');
    expect(el.querySelector('#quote-request-reference')!.textContent!.trim()).toBe('TR-00004');
    expect(el.querySelector('#quote-request-email')!.getAttribute('href')).toBe('mailto:ana@example.com');
    expect(el.querySelector('#quote-request-phone')!.getAttribute('href')).toBe('tel:+15551234567');
    expect(el.querySelector('#quote-request-country')!.textContent).toContain('United States');
    expect(el.querySelector('#quote-request-imports')!.textContent!.trim()).toBe('Yes');
    expect(el.querySelector('#quote-request-contact')!.textContent).toContain('Flores Ana LLC');
    expect(TestBed.inject(PageDetail).label()).toBe('Ana Torres');
  });

  it('keeps the message line breaks', async () => {
    const { el } = await setup();
    const message = el.querySelector('#quote-request-message')!;
    expect(message.textContent).toBe('Hi,\nI need prices for Valentine\'s Day.');
    expect(message.className).toContain('whitespace-pre-line');
  });

  it('shows the customer text as text, never as HTML', async () => {
    const html = '<img src=x onerror="alert(1)"><b>hello</b>';
    const { el } = await setup({ get: async () => ({ ...REQUEST, company: html, message: html }) });
    expect(el.querySelector('#quote-request-message')!.textContent).toBe(html);
    expect(el.querySelector('#quote-request-message img, #quote-request-message b')).toBeNull();
    expect(el.querySelector('#quote-request-contact img')).toBeNull();
    expect(el.querySelector('#quote-request-contact')!.textContent).toContain(html);
  });

  it('lists the products: link to the editor if it exists, "Product deleted" if not, and its category', async () => {
    const { el } = await setup();
    const items = [...el.querySelectorAll('.quote-request-item')];
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('a.item-name')!.getAttribute('href')).toBe('/products/p1');
    expect(items[0].querySelector('.item-category')!.textContent!.trim()).toBe('Roses');
    expect(items[0].querySelector('.item-deleted')).toBeNull();
    expect(items[1].querySelector('a')).toBeNull();
    expect(items[1].querySelector('.item-deleted')!.textContent!.trim()).toBe('Product deleted');
    expect(items[1].querySelector('.item-category')!.textContent!.trim()).toBe('No category');
    expect(el.querySelector('#quote-request-type')!.textContent!.trim()).toBe('Quote');
  });

  it('shows each product\'s current data: photo, colors, stem lengths, boxes and specifications', async () => {
    const { el, fixture } = await setup();
    const [freedom, deleted] = [...el.querySelectorAll('.quote-request-item')];
    // Collapsed: only the header and the arrow; the deleted one has no details to expand.
    const toggle = freedom.querySelector<HTMLButtonElement>('button.item-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(freedom.querySelector('.item-options')).toBeNull();
    expect(deleted.querySelector('button.item-toggle')).toBeNull();
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(freedom.querySelector('.item-options')!.id).toBe(toggle.getAttribute('aria-controls'));
    expect(freedom.querySelector('img.item-image')!.getAttribute('src')).toBe('https://cdn/freedom.png');
    expect(freedom.querySelector('img.item-image')!.getAttribute('alt')).toBe('Freedom');
    const text = (selector: string) => freedom.querySelector(`${selector} > dd`)!.textContent!.replace(/\s+/g, ' ').trim();
    expect(text('.item-colors')).toBe('Deep red');
    expect(text('.item-lengths')).toBe('60 cm');
    expect(text('.item-boxes')).toBe('QB · 100 stems');
    expect(text('.item-specs')).toBe('Head size5.5 - 6.0 cm');
    expect(freedom.querySelector('.item-unpublished')).toBeNull();
    expect(deleted.querySelector('img, .item-options')).toBeNull();
    toggle.click();
    fixture.detectChanges();
    expect(freedom.querySelector('.item-options')).toBeNull();
  });

  it('flags a product that is not published and has no options', async () => {
    const bare = {
      ...REQUEST.items[0],
      product: { ...REQUEST.items[0].product!, isPublished: false, imageUrl: null, colors: [], stemLengths: [], boxes: [], specs: [] },
    };
    const { el, fixture } = await setup({ get: async () => ({ ...REQUEST, items: [bare] }) });
    const item = el.querySelector('.quote-request-item')!;
    item.querySelector<HTMLButtonElement>('button.item-toggle')!.click();
    fixture.detectChanges();
    expect(item.querySelector('.item-unpublished')!.textContent!.trim()).toBe('Not published');
    expect(item.querySelector('img')).toBeNull();
    expect(item.querySelector('.item-colors')!.textContent).toContain('Not set');
    expect(item.querySelector('.item-specs')).toBeNull();
  });

  it('a contact message shows its type and message, and no products card', async () => {
    const contact: QuoteRequest = { ...REQUEST, type: 'contact', itemCount: 0, items: [] };
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { el, settle, snack } = await setup({ get: async () => contact });
    expect(el.querySelector('#quote-request-type')!.textContent!.trim()).toBe('Contact');
    expect(el.textContent).toContain('Contact message (no products)');
    expect(el.textContent).not.toContain('Requested products');
    expect(el.querySelector('#quote-request-items')).toBeNull();
    expect(el.querySelector('#quote-request-message')!.textContent).toContain('Valentine');
    expect(el.querySelector('#quote-request-contact')!.textContent).toContain('Flores Ana LLC');
    el.querySelector<HTMLButtonElement>('#quote-request-delete')!.click();
    await settle();
    expect(confirm).toHaveBeenCalledWith("Delete the contact message from Ana Torres? This can't be undone.");
    expect(snack).toHaveBeenCalledWith('Contact message deleted', 'OK', expect.anything());
  });

  it('opening a new request does not change its status', async () => {
    const { el, change } = await setup();
    expect(el.querySelector('#quote-request-status')!.textContent!.trim()).toBe('New');
    expect(change).not.toHaveBeenCalled();
  });

  it('changes the status and notifies', async () => {
    const { el, settle, change, snack, statusButton } = await setup();
    expect(statusButton('New').getAttribute('aria-pressed')).toBe('true');
    statusButton('In progress').click();
    await settle();
    expect(change).toHaveBeenCalledWith(REQUEST, 'in_progress');
    expect(el.querySelector('#quote-request-status')!.textContent!.trim()).toBe('In progress');
    expect(statusButton('In progress').getAttribute('aria-pressed')).toBe('true');
    expect(snack).toHaveBeenCalledWith('Marked as "In progress"', 'OK', expect.anything());
  });

  it('deletes after confirming and goes back to the list', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { el, settle, remove, navigate } = await setup();
    el.querySelector<HTMLButtonElement>('#quote-request-delete')!.click();
    await settle();
    expect(confirm).toHaveBeenCalledWith("Delete the quote from Ana Torres? This can't be undone.");
    expect(remove).toHaveBeenCalledWith('q1');
    expect(navigate).toHaveBeenCalledWith(['/quote-requests'], expect.anything());
  });

  it('does not delete if not confirmed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { el, settle, remove } = await setup();
    el.querySelector<HTMLButtonElement>('#quote-request-delete')!.click();
    await settle();
    expect(remove).not.toHaveBeenCalled();
  });

  it('without write permissions offers no status change or delete, and no product links without products.read', async () => {
    const { el } = await setup({ permissions: ['quote-requests.read'] });
    expect(el.querySelector('#quote-request-status-control')).toBeNull();
    expect(el.querySelector('#quote-request-delete')).toBeNull();
    expect(el.querySelector('.quote-request-item a')).toBeNull();
  });

  it('shows the backend error if it does not exist', async () => {
    const { el } = await setup({
      get: async () => {
        throw new DomainError('Quote request not found', 'HTTP_404');
      },
    });
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Quote request not found');
    expect(el.textContent).toContain('Back to requests');
  });
});

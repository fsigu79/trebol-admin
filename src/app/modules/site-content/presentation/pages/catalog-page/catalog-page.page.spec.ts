import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetCatalogPageUseCase, SaveCatalogPageUseCase } from '../../../application/use-cases/catalog-page.use-cases';
import { CatalogPage, CatalogPageContent } from '../../../domain/models/catalog-page';
import { CatalogPagePage } from './catalog-page.page';

const current: CatalogPage = {
  banner: { title: 'All Products', subtitle: 'Browse our roses.' },
  bannerImageUrl: 'http://x/b.jpg',
  updatedAt: null,
};

type SaveArg = { content: CatalogPageContent; banner: { kind: string } };

describe('CatalogPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageError: null }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [CatalogPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetCatalogPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveCatalogPageUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(CatalogPagePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const type = async (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await settle();
    };
    return { el, button, settle, type, save };
  }

  it('loads the banner texts and image, with nothing to publish', async () => {
    const { el, button } = await setup();
    expect(el.querySelector<HTMLInputElement>('#catalog-page-banner-title')!.value).toBe('All Products');
    expect(el.querySelector<HTMLTextAreaElement>('#catalog-page-banner-subtitle')!.value).toBe('Browse our roses.');
    expect(el.querySelector<HTMLImageElement>('#catalog-page-banner-image-image')!.src).toBe('http://x/b.jpg');
    expect(el.querySelector('#catalog-page-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('publishes the edited texts and keeps the banner', async () => {
    const { el, button, settle, type, save } = await setup();
    await type(el.querySelector<HTMLTextAreaElement>('#catalog-page-banner-subtitle')!, 'Farm-direct flowers.');
    button('Publish changes').click();
    await settle();
    expect((save.mock.calls[0] as unknown as [SaveArg])[0]).toEqual({
      content: { banner: { title: 'All Products', subtitle: 'Farm-direct flowers.' } },
      banner: { kind: 'keep' },
    });
    expect(el.querySelector('#catalog-page-status')!.textContent).toContain('Published');
  });

  it('does not publish without a title', async () => {
    const { el, button, settle, type, save } = await setup();
    await type(el.querySelector<HTMLInputElement>('#catalog-page-banner-title')!, '  ');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Title is required');
  });
});

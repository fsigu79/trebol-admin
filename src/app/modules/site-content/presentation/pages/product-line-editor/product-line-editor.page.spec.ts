import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { PageDetail } from '@core/navigation/page-detail';
import {
  GetProductLineUseCase,
  ListProductLinesUseCase,
  SaveProductLineUseCase,
} from '../../../application/use-cases/product-lines.use-cases';
import { ProductLine } from '../../../domain/models/product-line';
import { ProductLineEditorPage } from './product-line-editor.page';

const existing: ProductLine = {
  id: 'a',
  name: 'Fresh-Cut Roses',
  position: 0,
  isActive: true,
  href: '#product-lines',
  linkLabel: 'View products',
  imageUrl: null,
  updatedAt: new Date(),
};

describe('ProductLineEditorPage', () => {
  async function setup(id: string) {
    const save = vi.fn(async () => ({ line: existing }));
    TestBed.configureTestingModule({
      imports: [ProductLineEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetProductLineUseCase, useValue: { execute: async () => existing } },
        { provide: ListProductLinesUseCase, useValue: { execute: async () => [existing] } },
        { provide: SaveProductLineUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(ProductLineEditorPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, button, settle, save };
  }

  it('shows the name and the published status, and sets the breadcrumb detail', async () => {
    const { el, button } = await setup('a');
    expect(el.querySelector('h1')!.textContent).toContain('Fresh-Cut Roses');
    expect(el.querySelector('#product-line-status')!.textContent).toContain('Published');
    expect(button('Publish changes').disabled).toBe(true);
    expect(TestBed.inject(PageDetail).label()).toBe('Fresh-Cut Roses');
  });

  it('editing flags unpublished changes and validates the link', async () => {
    const { el, button, settle } = await setup('a');
    const href = el.querySelector<HTMLInputElement>('#product-line-href')!;
    href.value = 'javascript:alert(1)';
    href.dispatchEvent(new Event('input'));
    href.dispatchEvent(new Event('blur'));
    await settle();
    expect(el.querySelector('#product-line-status')!.textContent).toContain('Unpublished changes');
    expect(href.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#product-line-href-hint')!.textContent).toContain('Must start with #');
    expect(button('Publish changes').disabled).toBe(false);
  });

  it('a new line is titled "New line"', async () => {
    const { el, button } = await setup('new');
    expect(el.querySelector('h1')!.textContent).toContain('New line');
    expect(el.querySelector('#product-line-status')!.textContent).toContain('New');
    expect(button('Create and publish')).toBeTruthy();
  });
});

import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { GetLegalDocumentUseCase, SaveLegalDocumentUseCase } from '../../../application/use-cases/legal-documents.use-cases';
import { LegalDocument } from '../../../domain/models/legal-document';
import { LegalDocumentPage } from './legal-document.page';

const current: LegalDocument = {
  title: 'Privacy Policy',
  subtitle: 'How we protect it.',
  lastUpdated: '[date]',
  sections: [
    { title: 'Who We Are', body: 'Trébol Roses, at [registered address].' },
    { title: 'Your Rights', body: 'You can:\n\n- Access\n- Correct\n\nSee our [Contact page](/contact).' },
  ],
  updatedAt: null,
};

describe('LegalDocumentPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async (_kind: string, content: Omit<LegalDocument, 'updatedAt'>) => ({ ...content, updatedAt: new Date() }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [LegalDocumentPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetLegalDocumentUseCase, useValue: { execute: async () => current } },
        { provide: SaveLegalDocumentUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(LegalDocumentPage);
    fixture.componentRef.setInput('kind', 'privacy-policy');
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

  it('carga el documento: secciones resumidas, datos pendientes y vista previa con lista y enlace', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')!.textContent).toContain('Privacy Policy');
    expect(el.querySelector('#legal-count')!.textContent!.trim()).toBe('2 de 40');
    expect([...el.querySelectorAll('#legal-placeholders li')].map((li) => li.textContent)).toEqual(['[date]', '[registered address]']);
    const preview = el.querySelector('#legal-preview')!;
    expect(preview.querySelectorAll('li')).toHaveLength(2);
    expect(preview.querySelector('[title="/contact"]')!.textContent).toBe('Contact page');
  });

  it('edita una sección, pone la fecha de hoy y publica todo en orden', async () => {
    const { el, button, settle, save } = await setup();
    (el.querySelector('[data-index="0"] button[aria-expanded]') as HTMLButtonElement).click();
    await settle();
    const body = el.querySelector<HTMLTextAreaElement>('#section-body-0')!;
    body.value = 'Trébol Roses, at Av. Siempre Viva 123.';
    body.dispatchEvent(new Event('input'));
    button('Hoy').click();
    (el.querySelector('[data-index="1"] [aria-label="Subir"]') as HTMLButtonElement).click();
    await settle();
    expect(el.querySelector('#legal-status')!.textContent).toContain('Cambios sin publicar');

    button('Publicar cambios').click();
    await settle();
    const [kind, sent] = save.mock.calls[0];
    expect(kind).toBe('privacy-policy');
    expect(sent.sections.map((s) => s.title)).toEqual(['Your Rights', 'Who We Are']);
    expect(sent.sections[1].body).toBe('Trébol Roses, at Av. Siempre Viva 123.');
    expect(sent.lastUpdated).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    expect(el.querySelector('#legal-status')!.textContent).toContain('Publicado');
    expect(el.querySelector('#legal-placeholders-done')).not.toBeNull();
  });

  it('no publica con un enlace peligroso: abre la sección y muestra el error', async () => {
    const { el, button, settle, save } = await setup();
    (el.querySelector('[data-index="1"] button[aria-expanded]') as HTMLButtonElement).click();
    await settle();
    const body = el.querySelector<HTMLTextAreaElement>('#section-body-1')!;
    body.value = '[click](javascript:alert(1))';
    body.dispatchEvent(new Event('input'));
    await settle();
    button('Publicar cambios').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#section-body-hint-1')!.textContent).toContain('enlace no es válido');
  });
});

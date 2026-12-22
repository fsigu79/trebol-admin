import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetLegalDocumentUseCase, SaveLegalDocumentUseCase } from '../../../application/use-cases/legal-documents.use-cases';
import { LegalDocument, todayIsoDate } from '../../../domain/models/legal-document';
import { LegalDocumentPage } from './legal-document.page';

const current: LegalDocument = {
  title: 'Privacy Policy',
  subtitle: 'How we protect it.',
  lastUpdated: null,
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
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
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

  it('loads the document: collapsed sections, pending details and a preview with a list and a link', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')!.textContent).toContain('Privacy Policy');
    expect(el.querySelector('#legal-count')!.textContent!.trim()).toBe('2 of 40');
    expect([...el.querySelectorAll('#legal-placeholders li')].map((li) => li.textContent)).toEqual(['[registered address]']);
    const preview = el.querySelector('#legal-preview')!;
    expect(preview.querySelectorAll('li')).toHaveLength(2);
    expect(preview.querySelector('[title="/contact"]')!.textContent).toBe('Contact page');
  });

  it("edits a section, sets today's date and publishes everything in order", async () => {
    const { el, button, settle, save } = await setup();
    (el.querySelector('[data-index="0"] button[aria-expanded]') as HTMLButtonElement).click();
    await settle();
    const body = el.querySelector<HTMLTextAreaElement>('#section-body-0')!;
    body.value = 'Trébol Roses, at Av. Siempre Viva 123.';
    body.dispatchEvent(new Event('input'));
    button('Today').click();
    (el.querySelector('[data-index="1"] [aria-label="Move up"]') as HTMLButtonElement).click();
    await settle();
    expect(el.querySelector('#legal-status')!.textContent).toContain('Unpublished changes');

    button('Publish changes').click();
    await settle();
    const [kind, sent] = save.mock.calls[0];
    expect(kind).toBe('privacy-policy');
    expect(sent.sections.map((s) => s.title)).toEqual(['Your Rights', 'Who We Are']);
    expect(sent.sections[1].body).toBe('Trébol Roses, at Av. Siempre Viva 123.');
    expect(sent.lastUpdated).toBe(todayIsoDate());
    expect(el.querySelector('#legal-status')!.textContent).toContain('Published');
    expect(el.querySelector('#legal-placeholders-done')).not.toBeNull();
  });

  it('does not publish with an unsafe link: opens the section and shows the error', async () => {
    const { el, button, settle, save } = await setup();
    (el.querySelector('[data-index="1"] button[aria-expanded]') as HTMLButtonElement).click();
    await settle();
    const body = el.querySelector<HTMLTextAreaElement>('#section-body-1')!;
    body.value = '[click](javascript:alert(1))';
    body.dispatchEvent(new Event('input'));
    await settle();
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#section-body-hint-1')!.textContent).toContain('link is invalid');
  });
  it('the date is picked from a calendar: localized in the field, in English on the site, no future days', async () => {
    const { el, button, settle, save } = await setup();
    const input = el.querySelector<HTMLInputElement>('#legal-last-updated')!;
    expect(input.readOnly).toBe(true);

    button('Today').click();
    await settle();
    const today = new Date();
    expect(input.value).toBe(today.toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }));
    const shown = today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    expect(el.querySelector('#legal-last-updated-hint')!.textContent).toContain(`Last updated: ${shown}`);
    expect(el.querySelector('#legal-preview')!.textContent).toContain(shown);

    (el.querySelector('[aria-label="Open calendar"]') as HTMLButtonElement).click();
    await settle();
    const calendar = document.querySelector('mat-calendar.ui-datepicker')!;
    expect(calendar).not.toBeNull();
    // Tomorrow (if it's in this month) is disabled: future dates aren't allowed.
    const cells = [...calendar.querySelectorAll<HTMLButtonElement>('.mat-calendar-body-cell')];
    const tomorrow = cells.find((c) => Number(c.textContent!.trim()) === today.getDate() + 1);
    if (tomorrow) expect(tomorrow.getAttribute('aria-disabled')).toBe('true');
    // Picks day 1 of the month.
    cells.find((c) => c.textContent!.trim() === '1')!.click();
    await settle();
    const first = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
    button('Publish changes').click();
    await settle();
    expect(save.mock.calls[0][1].lastUpdated).toBe(first);
  });
});

import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetFaqPageUseCase, SaveFaqPageUseCase } from '../../../application/use-cases/faq-page.use-cases';
import { FaqPage, FaqPageContent } from '../../../domain/models/faq-page';
import { FaqPagePage } from './faq-page.page';

const current: FaqPage = {
  banner: { title: 'Frequently Asked Questions', subtitle: 'Answers.' },
  sections: [
    {
      title: 'Payment',
      items: [
        { question: 'What payment methods do you accept?', answer: 'ACH and wire transfer.' },
        { question: 'Do you offer credit terms?', answer: 'Yes.' },
      ],
    },
    { title: 'Shipping', items: [{ question: 'How are your flowers shipped?', answer: 'Refrigerated trucks.' }] },
  ],
  closing: { title: 'Still have questions?', text: 'We help.', ctaLabel: 'Contact Sales' },
  bannerImageUrl: null,
  updatedAt: null,
};

type SaveArg = { content: FaqPageContent; banner: { kind: string } };

describe('FaqPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup(permissions = ['site-faq.update']) {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageError: null }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [FaqPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetFaqPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveFaqPageUseCase, useValue: { execute: save } },
        { provide: CurrentSession, useValue: { hasPermission: (p: string) => permissions.includes(p) } },
      ],
    });
    const fixture = TestBed.createComponent(FaqPagePage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string, root: ParentNode = el) =>
      [...root.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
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
    const sent = () => (save.mock.calls[0] as unknown as [SaveArg])[0];
    return { el, button, settle, type, save, sent };
  }

  it('loads the sections with their questions', async () => {
    const { el, button } = await setup();
    expect(el.querySelector<HTMLInputElement>('#faq-page-banner-title')!.value).toBe('Frequently Asked Questions');
    expect(el.querySelectorAll('[data-section]')).toHaveLength(2);
    expect(el.querySelector('#faq-page-sections-count')!.textContent).toContain('2 of 8 sections · 3 questions');
    expect(el.querySelector<HTMLTextAreaElement>('#faq-page-answer-0-1')!.value).toBe('Yes.');
    expect(el.querySelector('#faq-page-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('publishes a new section, a reordered question and the edited closing', async () => {
    const { el, button, settle, type, sent } = await setup();
    el.querySelector('[data-question="0-1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.click();
    await settle();
    button('Add section').click();
    await settle();
    await type(el.querySelector('#faq-page-section-title-2')!, 'Returns');
    await type(el.querySelector('#faq-page-question-2-0')!, 'Can I return a box?');
    await type(el.querySelector('#faq-page-answer-2-0')!, 'Talk to sales.');
    await type(el.querySelector('#faq-page-cta-label')!, 'Talk to Sales');
    expect(el.querySelector('#faq-page-status')!.textContent).toContain('Unpublished changes');

    button('Publish changes').click();
    await settle();
    const arg = sent();
    expect(arg.content.sections.map((s) => s.title)).toEqual(['Payment', 'Shipping', 'Returns']);
    expect(arg.content.sections[0].items.map((i) => i.question)).toEqual(['Do you offer credit terms?', 'What payment methods do you accept?']);
    expect(arg.content.sections[2].items).toEqual([{ question: 'Can I return a box?', answer: 'Talk to sales.' }]);
    expect(arg.content.closing.ctaLabel).toBe('Talk to Sales');
    expect(arg.banner.kind).toBe('keep');
  });

  it("marks a repeated question and doesn't publish", async () => {
    const { el, button, settle, type, save } = await setup();
    const question = el.querySelector<HTMLInputElement>('#faq-page-question-1-0')!;
    await type(question, 'Do you offer credit terms');
    expect(question.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector<HTMLInputElement>('#faq-page-question-0-1')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('[data-question="1-0"]')!.textContent).toContain('Repeated');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#faq-page-error')!.textContent).toContain('repeated');
  });

  it('collapses a section and shows its summary', async () => {
    const { el, settle } = await setup();
    el.querySelector('[data-section="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Collapse section"]')!.click();
    await settle();
    const section = el.querySelector('[data-section="0"]')!;
    expect(section.querySelector('[data-question]')).toBeNull();
    expect(section.textContent).toContain('Payment · 2 questions');
  });

  it('is read-only without site-faq.update', async () => {
    const { el, button } = await setup([]);
    expect(el.querySelector('#faq-page-read-only')).not.toBeNull();
    expect(button('Publish changes')).toBeUndefined();
    expect(button('Add section')).toBeUndefined();
    expect(button('Add question')).toBeUndefined();
    expect(el.querySelector('button[aria-label="Remove section"]')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#faq-page-banner-title')!.disabled).toBe(true);
    expect(el.querySelector<HTMLTextAreaElement>('#faq-page-answer-0-1')!.disabled).toBe(true);
    expect(el.querySelector('#faq-page-status')!.textContent).toContain('Default');
  });
});

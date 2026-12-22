import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetHowToBuyPageUseCase, SaveHowToBuyPageUseCase } from '../../../application/use-cases/how-to-buy-page.use-cases';
import { HowToBuyPage, HowToBuyPageContent } from '../../../domain/models/how-to-buy-page';
import { HowToBuyPagePage } from './how-to-buy-page.page';

const current: HowToBuyPage = {
  banner: { title: 'How to Buy', subtitle: 'Choose your path below.' },
  paths: [
    {
      title: 'I Already Import From Ecuador',
      steps: [
        { icon: 'list-dashes', title: 'Share your details', text: 'Form.' },
        { icon: 'user-check', title: 'Our team gets in touch', text: 'One day.' },
      ],
    },
    { title: "I'm New to Importing", steps: [{ icon: 'map-trifold', title: 'Register', text: 'First.' }] },
  ],
  freight: { title: 'Air or Sea Freight', text: 'FOB Quito.', faqBefore: 'More questions? Read our', faqLabel: 'FAQ' },
  closing: { title: 'Ready to Start?', text: 'We are here.' },
  bannerImageUrl: 'http://x/b.jpg',
  updatedAt: null,
};

type SaveArg = { content: HowToBuyPageContent; banner: { kind: string } };

describe('HowToBuyPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageError: null }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    TestBed.configureTestingModule({
      imports: [HowToBuyPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetHowToBuyPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveHowToBuyPageUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(HowToBuyPagePage);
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

  it('loads the banner, both paths with their steps, freight and closing', async () => {
    const { el, button } = await setup();
    expect(el.querySelector<HTMLInputElement>('#how-to-buy-page-banner-title')!.value).toBe('How to Buy');
    expect(el.querySelector<HTMLImageElement>('#how-to-buy-page-banner-image-image')!.src).toBe('http://x/b.jpg');
    expect(el.querySelectorAll('[data-path]')).toHaveLength(2);
    expect(el.querySelector('#how-to-buy-page-steps-count-0')!.textContent!.trim()).toBe('2 of 6');
    expect(el.querySelector<HTMLSelectElement>('#how-to-buy-page-step-icon-1-0')!.value).toBe('map-trifold');
    expect(el.querySelector<HTMLInputElement>('#how-to-buy-page-faq-label')!.value).toBe('FAQ');
    expect(el.querySelector('#how-to-buy-page-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('publishes a new step moved to the top of the second path and a removed banner', async () => {
    const { el, button, settle, type, sent } = await setup();
    await type(el.querySelector('#how-to-buy-page-path-title-0')!, 'I Already Import');
    const second = el.querySelector('[data-path="1"]')!;
    button('Add step', second).click();
    await settle();
    const step = el.querySelector('[data-step="1-1"]')!;
    const icon = step.querySelector<HTMLSelectElement>('select')!;
    icon.value = 'truck';
    icon.dispatchEvent(new Event('change'));
    await type(step.querySelector('input[formcontrolname=title]')!, 'Ship it');
    await type(step.querySelector('textarea[formcontrolname=text]')!, 'By sea.');
    step.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.click();
    await settle();
    el.querySelector<HTMLButtonElement>('button[aria-label="Remove banner image"]')!.click();
    await settle();
    expect(el.querySelector('#how-to-buy-page-status')!.textContent).toContain('Unpublished changes');

    button('Publish changes').click();
    await settle();
    const arg = sent();
    expect(arg.content.paths[0].title).toBe('I Already Import');
    expect(arg.content.paths[0].steps).toHaveLength(2);
    expect(arg.content.paths[1].steps.map((s) => [s.icon, s.title])).toEqual([
      ['truck', 'Ship it'],
      ['map-trifold', 'Register'],
    ]);
    expect(arg.content.freight).toEqual(current.freight);
    expect(arg.banner.kind).toBe('remove');
  });

  it("marks an empty step and doesn't publish", async () => {
    const { el, button, settle, type, save } = await setup();
    const text = el.querySelector<HTMLTextAreaElement>('#how-to-buy-page-step-text-0-1')!;
    await type(el.querySelector('#how-to-buy-page-freight-title')!, 'Freight');
    await type(text, '');
    expect(text.getAttribute('aria-invalid')).toBe('true');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#how-to-buy-page-error')!.textContent).toContain('marked in red');
  });

  it("a path can't go below one step", async () => {
    const { el } = await setup();
    const only = el.querySelector('[data-step="1-0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!;
    expect(only.disabled).toBe(true);
  });
});

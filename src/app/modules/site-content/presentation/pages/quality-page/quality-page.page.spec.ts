import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetQualityPageUseCase, SaveQualityPageUseCase } from '../../../application/use-cases/quality-page.use-cases';
import { QualityPage, QualityPageContent } from '../../../domain/models/quality-page';
import { QualityPagePage } from './quality-page.page';

const t = (title: string) => ({ title, text: `${title} text` });
const current: QualityPage = {
  banner: { title: 'Our Quality Standards', subtitle: 'Every stem.' },
  grading: {
    title: 'How We Grade Every Rose',
    intro: 'Intro',
    headers: ['Parameter', 'Standard'],
    rows: [
      { parameter: 'Stem length', standard: '40–90 cm' },
      { parameter: 'Bud size', standard: '5–7 cm' },
    ],
    note: '',
  },
  dailyControl: { items: [t('Daily inspection')], imageAlt: 'Inspection' },
  path: { title: 'From Field to Quito', text: '', steps: [{ icon: 'scissors', ...t('Harvest') }, { icon: 'drop', ...t('Hydration') }] },
  coldChain: { title: 'Cold Chain', text: '', measures: ['1–3 °C', '90% humidity'] },
  traceability: { title: 'Traceability', intro: '', points: ['Bed', 'Date'], outro: '', imageAlt: '' },
  certifications: {
    title: 'Certifications',
    items: [
      { name: 'Flor Ecuador', text: 'FE text' },
      { name: 'BASC', text: 'BASC text' },
    ],
    affiliation: { before: 'Members of', name: 'Expoflores', after: '.' },
  },
  closing: t('Quality you can count on'),
  images: { banner: 'http://x/b.jpg', 'daily-control': null, traceability: 'http://x/t.jpg' },
  updatedAt: null,
};

type SaveArg = { content: QualityPageContent; images: Record<string, { kind: string }> };

describe('QualityPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageErrors: [] as string[] }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    TestBed.configureTestingModule({
      imports: [QualityPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetQualityPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveQualityPageUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(QualityPagePage);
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
    const pickFile = async (input: HTMLInputElement) => {
      Object.defineProperty(input, 'files', { value: [new File(['x'], 'a.png', { type: 'image/png' })], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle();
    };
    const sent = () => (save.mock.calls[0] as unknown as [SaveArg])[0];
    return { el, button, settle, type, pickFile, save, sent };
  }

  it('loads every section and its images', async () => {
    const { el, button } = await setup();
    expect(el.querySelector<HTMLInputElement>('#quality-banner-title')!.value).toBe('Our Quality Standards');
    expect(el.querySelector<HTMLImageElement>('#quality-image-banner-image')!.src).toBe('http://x/b.jpg');
    expect(el.querySelector('#quality-rows-count')!.textContent!.trim()).toBe('2 of 8 rows');
    expect(el.querySelectorAll('[data-step]')).toHaveLength(2);
    expect(el.querySelector<HTMLSelectElement>('#quality-step-icon-1')!.value).toBe('drop');
    expect(el.querySelectorAll('[data-cert]')).toHaveLength(2);
    expect(el.querySelector('#quality-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('publishes edited texts, a reordered and added step, a new image and a removed one', async () => {
    const { el, button, settle, type, pickFile, sent } = await setup();
    await type(el.querySelector('#quality-grading-title')!, 'How We Grade');
    await pickFile(el.querySelector<HTMLInputElement>('app-image-picker[pickerid="quality-image-daily-control"] input[type=file]')!);
    el.querySelector<HTMLButtonElement>('button[aria-label="Remove banner image"]')!.click();
    await settle();

    button('Add step').click();
    await settle();
    const step = el.querySelector('[data-step="2"]')!;
    const icon = step.querySelector<HTMLSelectElement>('select')!;
    icon.value = 'cube';
    icon.dispatchEvent(new Event('change'));
    await type(step.querySelector('input[formcontrolname=title]')!, 'Packing');
    await type(step.querySelector('textarea[formcontrolname=text]')!, 'Boxed by hand');
    step.querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!.click();
    await settle();
    await type(el.querySelector('#quality-measure-1')!, '85% humidity');
    expect(el.querySelector('#quality-status')!.textContent).toContain('Unpublished changes');

    button('Publish changes').click();
    await settle();
    const arg = sent();
    expect(arg.content.grading.title).toBe('How We Grade');
    expect(arg.content.path.steps.map((s) => [s.icon, s.title])).toEqual([
      ['scissors', 'Harvest'],
      ['cube', 'Packing'],
      ['drop', 'Hydration'],
    ]);
    expect(arg.content.coldChain.measures).toEqual(['1–3 °C', '85% humidity']);
    expect(arg.content.certifications.items.map((c) => c.name)).toEqual(['Flor Ecuador', 'BASC']);
    expect(arg.images['daily-control'].kind).toBe('replace');
    expect(arg.images['banner'].kind).toBe('remove');
    expect(arg.images['traceability'].kind).toBe('keep');
  });

  it("marks an empty required field and doesn't publish", async () => {
    const { el, button, settle, type, save } = await setup();
    await type(el.querySelector('#quality-cert-text-0')!, '');
    expect(el.querySelector('#quality-cert-text-0')!.getAttribute('aria-invalid')).toBe('true');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#quality-error')!.textContent).toContain('marked in red');
  });

  it("lists can't go below one item", async () => {
    const { el, settle } = await setup();
    el.querySelector('[data-trace-point="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.click();
    await settle();
    expect(el.querySelectorAll('[data-trace-point]')).toHaveLength(1);
    expect(el.querySelector('[data-trace-point="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.disabled).toBe(true);
  });
});

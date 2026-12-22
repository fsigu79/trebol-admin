import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { GetFarmPageUseCase, SaveFarmPageUseCase } from '../../../application/use-cases/farm-page.use-cases';
import { FarmPage } from '../../../domain/models/farm-page';
import { FarmPagePage } from './farm-page.page';

const t = (title: string) => ({ title, text: `${title} text` });
const current: FarmPage = {
  banner: { title: 'Our Farm', subtitle: 'Since 1997.' },
  stats: [
    { value: '1997', label: 'Founded' },
    { value: '12 ha', label: 'Of production' },
  ],
  story: { title: 'A Family Farm', text: 'Story.', growing: { title: 'Where Our Flowers Grow', intro: 'Intro', points: [{ label: 'Altitude', text: 'High' }] } },
  pillars: [t('Responsible Practices'), t('Our Mission'), t('Our Purpose')],
  difference: { title: 'What makes us different', intro: '', items: [t('One Farm'), t('Year-Round')] },
  videos: {
    title: 'See Our Farm',
    text: '',
    channel: { label: 'Visit Our YouTube Channel', url: 'https://youtube.com/@trebol' },
    items: [
      { id: 'v1', title: 'Greenhouses', url: 'https://youtu.be/AHplyuSiSzg' },
      { id: 'v2', title: 'Harvest', url: 'https://vimeo.com/2' },
    ],
  },
  closing: t('Start Working With Our Farm'),
  images: { banner: 'http://x/b.jpg', 'story-main': null, 'story-detail': null, difference: null },
  updatedAt: null,
};

type SaveArg = {
  content: FarmPage & { videos: { items: { id: string | null; title: string }[] } };
  images: Record<string, { kind: string }>;
};

describe('FarmPagePage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async () => ({ page: { ...current, updatedAt: new Date() }, imageErrors: [] as string[] }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    TestBed.configureTestingModule({
      imports: [FarmPagePage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetFarmPageUseCase, useValue: { execute: async () => current } },
        { provide: SaveFarmPageUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(FarmPagePage);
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
    expect(el.querySelector<HTMLInputElement>('#farm-banner-title')!.value).toBe('Our Farm');
    expect(el.querySelector<HTMLImageElement>('#farm-image-banner-image')!.src).toBe('http://x/b.jpg');
    expect(el.querySelector('#farm-stats-count')!.textContent!.trim()).toBe('2 of 4');
    expect(el.querySelectorAll('[data-pillar]')).toHaveLength(3);
    expect(el.querySelector<HTMLImageElement>('#farm-video-preview-0')!.src).toBe('https://i.ytimg.com/vi/AHplyuSiSzg/hqdefault.jpg');
    expect(el.querySelector('#farm-video-preview-1')).toBeNull();
    expect(el.querySelector('[data-video="1"]')!.textContent).toContain('Paste a YouTube video link');
    expect(el.querySelector('#farm-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('publishes edited texts, a new video with its preview, a new image and a removed one', async () => {
    const { el, button, settle, type, pickFile, sent } = await setup();
    await type(el.querySelector('#farm-story-title')!, 'A Family Farm in the Andes');
    await pickFile(el.querySelector<HTMLInputElement>('app-image-picker[pickerid="farm-image-story-main"] input[type=file]')!);
    el.querySelector<HTMLButtonElement>('button[aria-label="Remove banner image"]')!.click();
    await settle();

    button('Add video').click();
    await settle();
    const row = el.querySelector('[data-video="2"]')!;
    await type(row.querySelector('input[formcontrolname=title]')!, 'Packing');
    await type(row.querySelector('input[formcontrolname=url]')!, 'https://www.youtube.com/watch?v=jo05aeYsjc0');
    expect(el.querySelector<HTMLImageElement>('#farm-video-preview-2')!.src).toContain('/vi/jo05aeYsjc0/');
    // Move it first: its preview goes with it.
    row.querySelector<HTMLButtonElement>('button[aria-label="Move left"]')!.click();
    await settle();
    el.querySelector('[data-video="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Move left"]')!.click();
    await settle();
    expect(el.querySelector<HTMLImageElement>('#farm-video-preview-0')!.src).toContain('/vi/jo05aeYsjc0/');
    expect(el.querySelector('#farm-status')!.textContent).toContain('Unpublished changes');

    button('Publish changes').click();
    await settle();
    const arg = sent();
    expect(arg.content.story.title).toBe('A Family Farm in the Andes');
    expect(arg.content.videos.items.map((v) => [v.id, v.title])).toEqual([
      [null, 'Packing'],
      ['v1', 'Greenhouses'],
      ['v2', 'Harvest'],
    ]);
    expect(arg.images['story-main'].kind).toBe('replace');
    expect(arg.images['banner'].kind).toBe('remove');
    expect(arg.images['difference'].kind).toBe('keep');
  });

  it("marks an invalid video link and doesn't publish", async () => {
    const { el, button, settle, type, save } = await setup();
    const url = el.querySelector<HTMLInputElement>('#farm-video-url-0')!;
    await type(url, 'javascript:alert(1)');
    expect(url.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('[data-video="0"]')!.textContent).toContain('Must start with http');
    button('Publish changes').click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('#farm-error')!.textContent).toContain('marked in red');
  });

  it("lists can't go below one item", async () => {
    const { el, settle } = await setup();
    el.querySelector('[data-point="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.click();
    await settle();
    expect(el.querySelectorAll('[data-point]')).toHaveLength(1);
    expect(el.querySelector('[data-point="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.disabled).toBe(true);
  });
});

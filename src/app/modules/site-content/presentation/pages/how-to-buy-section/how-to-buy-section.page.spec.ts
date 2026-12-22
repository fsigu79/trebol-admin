import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import {
  GetHowToBuySectionUseCase,
  SaveHowToBuySectionUseCase,
} from '../../../application/use-cases/how-to-buy-section.use-cases';
import { HowToBuySection } from '../../../domain/models/how-to-buy-section';
import { HowToBuySectionPage } from './how-to-buy-section.page';

const current: HowToBuySection = {
  title: 'Two Paths to Your First Order',
  text: 'Our sales team will guide you.',
  cta: { label: 'See How It Works', href: '#how-to-buy' },
  items: [
    { title: 'I Already Import From Ecuador', text: 'Share your details.' },
    { title: "I'm New to Importing", text: 'Register as an importer.' },
  ],
  imageUrl: null,
  updatedAt: null,
};

describe('HowToBuySectionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async ({ content }) => ({ section: { ...current, ...content, updatedAt: new Date() } }));
    // MaterialModule brings its own MatSnackBar: without the stub, the toast leaves a 3 s timer behind.
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [HowToBuySectionPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetHowToBuySectionUseCase, useValue: { execute: async () => current } },
        { provide: SaveHowToBuySectionUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(HowToBuySectionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    /** Path fields (inside each [data-index] block). */
    const pathField = (i: number, field: 'title' | 'text') =>
      el.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-index="${i}"] [formcontrolname=${field}]`)!;
    return { el, button, settle, save, pathField };
  }

  it('loads the current paths', async () => {
    const { el, button, pathField } = await setup();
    expect(pathField(0, 'title').value).toBe('I Already Import From Ecuador');
    expect(pathField(1, 'title').value).toBe("I'm New to Importing");
    expect(el.querySelector('#how-to-buy-count')!.textContent!.trim()).toBe('2 of 4');
    expect(el.querySelector('#how-to-buy-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('adding a path and filling it in publishes all three in order', async () => {
    const { el, button, settle, save, pathField } = await setup();
    button('Add path').click();
    await settle();
    const title = pathField(2, 'title');
    title.value = 'I Am a Distributor';
    title.dispatchEvent(new Event('input'));
    const text = pathField(2, 'text');
    text.value = 'Ask for volume pricing.';
    text.dispatchEvent(new Event('input'));
    await settle();
    expect(el.querySelector('[aria-label="Preview"]')!.textContent).toContain('I Am a Distributor');

    button('Publish changes').click();
    await settle();
    expect(save.mock.calls[0][0].content.items.map((i: { title: string }) => i.title)).toEqual([
      'I Already Import From Ecuador',
      "I'm New to Importing",
      'I Am a Distributor',
    ]);
  });
});

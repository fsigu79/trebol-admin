import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import {
  GetCertificationsSectionUseCase,
  SaveCertificationsSectionUseCase,
} from '../../../application/use-cases/certifications-section.use-cases';
import { CertificationsSection } from '../../../domain/models/certifications-section';
import { CertificationsSectionPage } from './certifications-section.page';

const current: CertificationsSection = {
  title: 'Certified From Field to Shipment',
  intro: 'Independent audits.',
  cta: { label: 'Our Quality Standards', href: '#certifications' },
  items: [
    { name: 'Flor Ecuador', text: 'Good practices.' },
    { name: 'BASC Certified', text: 'Secure shipments.' },
  ],
  imageUrl: null,
  updatedAt: null,
};

describe('CertificationsSectionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async ({ content }) => ({ section: { ...current, ...content, updatedAt: new Date() } }));
    // MaterialModule brings its own MatSnackBar: without the stub, the toast leaves a 3 s timer behind.
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [CertificationsSectionPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
        { provide: GetCertificationsSectionUseCase, useValue: { execute: async () => current } },
        { provide: SaveCertificationsSectionUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(CertificationsSectionPage);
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
      await settle();
    };
    return { el, button, settle, type, save };
  }

  it('loads the current certifications', async () => {
    const { el, button } = await setup();
    const names = [...el.querySelectorAll<HTMLInputElement>('input[formcontrolname=name]')].map((i) => i.value);
    expect(names).toEqual(['Flor Ecuador', 'BASC Certified']);
    expect(el.querySelector('#certifications-count')!.textContent!.trim()).toBe('2 of 4');
    expect(el.querySelector('#certifications-status')!.textContent).toContain('Default');
    expect(button('Publish changes').disabled).toBe(true);
  });

  it('adding a certification, filling it in and moving the first one down publishes the list in that order', async () => {
    const { el, button, settle, type, save } = await setup();
    button('Add certification').click();
    await settle();
    const names = el.querySelectorAll<HTMLInputElement>('input[formcontrolname=name]');
    const texts = el.querySelectorAll<HTMLTextAreaElement>('textarea[formcontrolname=text]');
    expect(names).toHaveLength(3);
    expect(el.querySelector('#certifications-status')!.textContent).toContain('Unpublished changes');
    await type(names[2], 'Rainforest Alliance');
    await type(texts[2], 'Sustainable farming.');
    el.querySelector('[data-index="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Move down"]')!.click();
    await settle();
    expect(el.querySelector('[aria-label="Preview"]')!.textContent).toContain('Rainforest Alliance');

    button('Publish changes').click();
    await settle();
    expect(save.mock.calls[0][0].content.items.map((i: { name: string }) => i.name)).toEqual([
      'BASC Certified',
      'Flor Ecuador',
      'Rainforest Alliance',
    ]);
  });

  it("doesn't allow removing the only certification", async () => {
    const { el, settle } = await setup();
    el.querySelector('[data-index="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.click();
    await settle();
    const remove = el.querySelector('[data-index="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!;
    expect(remove.disabled).toBe(true);
  });

  it('flags a cleared field even when another field was touched first', async () => {
    const { el, type, settle } = await setup();
    const blur = async (input: HTMLElement) => {
      input.dispatchEvent(new Event('blur'));
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await settle();
    };
    await blur(el.querySelector('#certifications-intro')!);
    const name = el.querySelector<HTMLInputElement>('#certification-name-1')!;
    await type(name, '');
    await blur(name);
    expect(name.getAttribute('aria-invalid')).toBe('true');
  });
});

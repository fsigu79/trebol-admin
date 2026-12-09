import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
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
    // MaterialModule trae su propio MatSnackBar: sin el stub, el aviso deja un temporizador de 3 s.
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [CertificationsSectionPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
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

  it('carga las certificaciones actuales', async () => {
    const { el, button } = await setup();
    const names = [...el.querySelectorAll<HTMLInputElement>('input[formcontrolname=name]')].map((i) => i.value);
    expect(names).toEqual(['Flor Ecuador', 'BASC Certified']);
    expect(el.querySelector('#certifications-count')!.textContent!.trim()).toBe('2 de 4');
    expect(el.querySelector('#certifications-status')!.textContent).toContain('Por defecto');
    expect(button('Publicar cambios').disabled).toBe(true);
  });

  it('agregar una certificación, completarla y bajar la primera publica la lista en ese orden', async () => {
    const { el, button, settle, type, save } = await setup();
    button('Agregar certificación').click();
    await settle();
    const names = el.querySelectorAll<HTMLInputElement>('input[formcontrolname=name]');
    const texts = el.querySelectorAll<HTMLTextAreaElement>('textarea[formcontrolname=text]');
    expect(names).toHaveLength(3);
    expect(el.querySelector('#certifications-status')!.textContent).toContain('Cambios sin publicar');
    await type(names[2], 'Rainforest Alliance');
    await type(texts[2], 'Sustainable farming.');
    el.querySelector('[data-index="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Bajar"]')!.click();
    await settle();
    expect(el.querySelector('[aria-label="Vista previa"]')!.textContent).toContain('Rainforest Alliance');

    button('Publicar cambios').click();
    await settle();
    expect(save.mock.calls[0][0].content.items.map((i: { name: string }) => i.name)).toEqual([
      'BASC Certified',
      'Flor Ecuador',
      'Rainforest Alliance',
    ]);
  });

  it('no deja quitar la única certificación', async () => {
    const { el, settle } = await setup();
    el.querySelector('[data-index="1"]')!.querySelector<HTMLButtonElement>('button[aria-label="Quitar"]')!.click();
    await settle();
    const remove = el.querySelector('[data-index="0"]')!.querySelector<HTMLButtonElement>('button[aria-label="Quitar"]')!;
    expect(remove.disabled).toBe(true);
  });
});

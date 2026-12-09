import { MatSnackBar } from '@angular/material/snack-bar';
import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import {
  GetOriginSectionUseCase,
  SaveOriginSectionUseCase,
} from '../../../application/use-cases/origin-section.use-cases';
import { OriginSection } from '../../../domain/models/origin-section';
import { OriginSectionPage } from './origin-section.page';

const current: OriginSection = {
  eyebrow: 'Our Origin',
  title: 'The Valley Behind Every Stem',
  text: 'Our farm sits at 3,000 meters.',
  cta: { label: 'Meet Our Farm', href: '#origin' },
  imageUrl: null,
  updatedAt: null,
};

describe('OriginSectionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const save = vi.fn(async ({ content }) => ({ section: { ...current, ...content, updatedAt: new Date() } }));
    // MaterialModule trae su propio MatSnackBar: sin el stub, el aviso deja un temporizador de 3 s.
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    TestBed.configureTestingModule({
      imports: [OriginSectionPage],
      providers: [
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetOriginSectionUseCase, useValue: { execute: async () => current } },
        { provide: SaveOriginSectionUseCase, useValue: { execute: save } },
      ],
    });
    const fixture = TestBed.createComponent(OriginSectionPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const publish = () => [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('Publicar'))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { el, publish, settle, save };
  }

  it('carga el contenido actual y avisa que aún no se ha editado', async () => {
    const { el, publish } = await setup();
    expect(el.querySelector<HTMLInputElement>('input[formcontrolname=title]')!.value).toBe(current.title);
    expect(el.textContent).toContain('aún no se ha editado');
    expect(el.querySelector('#origin-status')!.textContent).toContain('Por defecto');
    expect(publish().disabled).toBe(true);
  });

  it('un campo obligatorio vacío se marca y no se publica', async () => {
    const { el, publish, settle, save } = await setup();
    const title = el.querySelector<HTMLInputElement>('input[formcontrolname=title]')!;
    title.value = '';
    title.dispatchEvent(new Event('input'));
    title.dispatchEvent(new Event('blur'));
    await settle();
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#origin-title-hint .text-danger')!.textContent).toContain('El título es obligatorio');
    publish().click();
    await settle();
    expect(save).not.toHaveBeenCalled();
  });

  it('editar el título actualiza la vista previa y publica el contenido', async () => {
    const { el, publish, settle, save } = await setup();
    const title = el.querySelector<HTMLInputElement>('input[formcontrolname=title]')!;
    title.value = 'Grown in the Andes';
    title.dispatchEvent(new Event('input'));
    await settle();
    expect(el.querySelector('[aria-label="Vista previa"]')!.textContent).toContain('Grown in the Andes');
    expect(el.querySelector('#origin-status')!.textContent).toContain('Cambios sin publicar');
    publish().click();
    await settle();
    expect(save).toHaveBeenCalledWith({
      content: { eyebrow: current.eyebrow, title: 'Grown in the Andes', text: current.text, cta: current.cta },
      image: { kind: 'keep' },
    });
    expect(el.querySelector('#origin-status')!.textContent).toContain('Publicado');
  });
});

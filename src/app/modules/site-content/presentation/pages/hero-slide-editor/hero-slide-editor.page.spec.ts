import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { Router, provideRouter } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DomainError } from '@shared/domain/domain-error';
import {
  GetHeroSlideUseCase,
  ListHeroSlidesUseCase,
  SaveHeroSlideInput,
  SaveHeroSlideUseCase,
} from '../../../application/use-cases/hero-slides.use-cases';
import { HeroSlide } from '../../../domain/models/hero-slide';
import { HeroSlideEditorPage } from './hero-slide-editor.page';

const SLIDE: HeroSlide = {
  id: 'slide-1',
  position: 0,
  isActive: true,
  title: 'An Ecuadorian Rose Farm Since 1997',
  text: 'Roses grown near Cuenca.',
  primaryCta: { label: 'Explore Products', href: '#product-lines' },
  secondaryCta: { label: 'Request a quote', href: '#closing' },
  imageUrl: null,
  updatedAt: new Date('2026-12-08'),
};
const UPLOADED = 'http://localhost:3000/media/site/home/hero/nueva.png';

describe('HeroSlideEditorPage', () => {
  async function setup(id: string, slide: HeroSlide = SLIDE) {
    const save = vi.fn(async (input: SaveHeroSlideInput) => ({
      slide: {
        ...slide,
        ...input.content,
        id: input.id ?? 'creado',
        imageUrl: input.image.kind === 'replace' ? UPLOADED : input.image.kind === 'remove' ? null : slide.imageUrl,
      },
    }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue(undefined as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:vista-previa');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [HeroSlideEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: GetHeroSlideUseCase, useValue: { execute: async () => slide } },
        { provide: ListHeroSlidesUseCase, useValue: { execute: async () => [slide] } },
        { provide: SaveHeroSlideUseCase, useValue: { execute: save } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HeroSlideEditorPage);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent!.trim().startsWith(text))!;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const type = async (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle();
    };
    const chooseImage = async (file: File) => {
      const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle();
    };
    return { el, button, settle, type, chooseImage, save, navigate };
  }

  const png = () => new File([new Uint8Array(10)], 'hero.png', { type: 'image/png' });

  describe('editar', () => {
    it('sin cambios, "Publicar cambios" está deshabilitado', async () => {
      const { el, button } = await setup('slide-1');
      expect(el.textContent).toContain('Editar slide 1');
      expect(el.querySelector('#hero-slide-status')?.textContent).toContain('Publicado');
      expect(button('Publicar cambios').disabled).toBe(true);
    });

    it('elegir solo una imagen la deja pendiente y habilita publicar', async () => {
      const { el, button, chooseImage, save } = await setup('slide-1');
      await chooseImage(png());
      expect(button('Publicar cambios').disabled).toBe(false);
      expect(el.textContent).toContain('Pendiente de publicar');
      expect(el.querySelector('#hero-slide-status')?.textContent).toContain('Cambios sin publicar');
      expect(el.querySelector('app-hero-preview img')?.getAttribute('src')).toBe('blob:vista-previa');
      expect(save).not.toHaveBeenCalled();
    });

    it('"Publicar cambios" envía textos e imagen y vuelve a la lista', async () => {
      const { button, settle, chooseImage, save, navigate } = await setup('slide-1');
      const file = png();
      await chooseImage(file);
      button('Publicar cambios').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'slide-1', image: { kind: 'replace', file } }),
      );
      expect(navigate).toHaveBeenCalledWith('/site/home/hero');
    });

    it('un archivo que no es imagen se rechaza al elegirlo', async () => {
      const { el, button, chooseImage } = await setup('slide-1');
      await chooseImage(new File(['hola'], 'nota.txt', { type: 'text/plain' }));
      expect(el.textContent).toContain('La imagen debe ser JPG, PNG, WebP o AVIF');
      expect(button('Publicar cambios').disabled).toBe(true);
    });

    it('"Descartar" deshace la imagen elegida', async () => {
      const { el, button, settle, chooseImage } = await setup('slide-1');
      await chooseImage(png());
      button('Descartar').click();
      await settle();
      expect(el.textContent).not.toContain('Pendiente de publicar');
      expect(button('Publicar cambios').disabled).toBe(true);
    });

    it('"Quitar imagen" queda pendiente y se envía al publicar', async () => {
      const { button, settle, save } = await setup('slide-1', { ...SLIDE, imageUrl: UPLOADED });
      button('Quitar imagen').click();
      await settle();
      button('Publicar cambios').click();
      await settle();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ image: { kind: 'remove' } }));
    });

    it('el interruptor de activo forma parte de lo que se publica', async () => {
      const { el, button, settle, save } = await setup('slide-1');
      el.querySelector<HTMLButtonElement>('mat-slide-toggle button')!.click();
      await settle();
      button('Publicar cambios').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ content: expect.objectContaining({ isActive: false }) }),
      );
    });
  });

  describe('crear', () => {
    it('parte vacío y "Crear y publicar" crea el slide con su imagen', async () => {
      const { el, button, settle, type, chooseImage, save, navigate } = await setup('new');
      expect(el.textContent).toContain('Nuevo slide');
      await type('input[formcontrolname=title]', 'Rosas tinturadas');
      await type('textarea[formcontrolname=text]', 'Colores para cada ocasión.');
      const file = png();
      await chooseImage(file);

      button('Crear y publicar').click();
      await settle();

      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: undefined,
          currentCount: 1,
          image: { kind: 'replace', file },
          content: expect.objectContaining({ title: 'Rosas tinturadas', isActive: true }),
        }),
      );
      expect(navigate).toHaveBeenCalledWith('/site/home/hero');
    });

    it('sin título no llama al backend', async () => {
      const { el, button, settle, save } = await setup('new');
      button('Crear y publicar').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(el.textContent).toContain('El título es obligatorio');
      expect(el.querySelector('#hero-slide-title')?.getAttribute('aria-invalid')).toBe('true');
    });

    it('si la imagen falla, avisa que los textos sí se guardaron', async () => {
      const { el, button, settle, type, chooseImage, save } = await setup('new');
      save.mockImplementationOnce(async (input) => ({
        slide: { ...SLIDE, ...input.content, id: 'creado' },
        imageError: new DomainError('No se pudo subir la imagen.', 'X'),
      }));
      await type('input[formcontrolname=title]', 'Rosas');
      await type('textarea[formcontrolname=text]', 'Texto');
      await chooseImage(png());
      button('Crear y publicar').click();
      await settle();
      expect(el.textContent).toContain('Se guardaron los textos, pero no la imagen');
      expect(el.textContent).toContain('Pendiente de publicar'); // la imagen sigue lista para reintentar
    });
  });
});

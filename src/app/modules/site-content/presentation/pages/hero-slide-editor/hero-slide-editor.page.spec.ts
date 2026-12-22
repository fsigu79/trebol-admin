import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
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
const UPLOADED = 'http://localhost:3000/media/site/home/hero/new.png';

describe('HeroSlideEditorPage', () => {
  async function setup(id: string, slide: HeroSlide = SLIDE) {
    const save = vi.fn(async (input: SaveHeroSlideInput) => ({
      slide: {
        ...slide,
        ...input.content,
        id: input.id ?? 'created',
        imageUrl: input.image.kind === 'replace' ? UPLOADED : input.image.kind === 'remove' ? null : slide.imageUrl,
      },
    }));
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue(undefined as never);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [HeroSlideEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: CurrentSession, useValue: { hasPermission: () => true } },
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

  describe('edit', () => {
    it('with no changes, "Publish changes" is disabled', async () => {
      const { el, button } = await setup('slide-1');
      expect(el.textContent).toContain('Edit slide 1');
      expect(el.querySelector('#hero-slide-status')?.textContent).toContain('Published');
      expect(button('Publish changes').disabled).toBe(true);
    });

    it('choosing only an image leaves it pending and enables publishing', async () => {
      const { el, button, chooseImage, save } = await setup('slide-1');
      await chooseImage(png());
      expect(button('Publish changes').disabled).toBe(false);
      expect(el.textContent).toContain('Pending publish');
      expect(el.querySelector('#hero-slide-status')?.textContent).toContain('Unpublished changes');
      expect(el.querySelector('app-hero-preview img')?.getAttribute('src')).toBe('blob:preview');
      expect(save).not.toHaveBeenCalled();
    });

    it('"Publish changes" sends text and image and goes back to the list', async () => {
      const { button, settle, chooseImage, save, navigate } = await setup('slide-1');
      const file = png();
      await chooseImage(file);
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'slide-1', image: { kind: 'replace', file } }),
      );
      expect(navigate).toHaveBeenCalledWith('/site/home/hero');
    });

    it('a non-image file is rejected when chosen', async () => {
      const { el, button, chooseImage } = await setup('slide-1');
      await chooseImage(new File(['hello'], 'note.txt', { type: 'text/plain' }));
      expect(el.textContent).toContain('The image must be JPG, PNG, WebP or AVIF');
      expect(button('Publish changes').disabled).toBe(true);
    });

    it('"Discard" undoes the chosen image', async () => {
      const { el, button, settle, chooseImage } = await setup('slide-1');
      await chooseImage(png());
      button('Discard').click();
      await settle();
      expect(el.textContent).not.toContain('Pending publish');
      expect(button('Publish changes').disabled).toBe(true);
    });

    it('"Remove image" stays pending and is sent on publish', async () => {
      const { button, settle, save } = await setup('slide-1', { ...SLIDE, imageUrl: UPLOADED });
      button('Remove image').click();
      await settle();
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ image: { kind: 'remove' } }));
    });

    it('the active toggle is part of what gets published', async () => {
      const { el, button, settle, save } = await setup('slide-1');
      el.querySelector<HTMLButtonElement>('mat-slide-toggle button')!.click();
      await settle();
      button('Publish changes').click();
      await settle();
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ content: expect.objectContaining({ isActive: false }) }),
      );
    });
  });

  describe('create', () => {
    it('starts empty and "Create and publish" creates the slide with its image', async () => {
      const { el, button, settle, type, chooseImage, save, navigate } = await setup('new');
      expect(el.textContent).toContain('New slide');
      await type('input[formcontrolname=title]', 'Tinted roses');
      await type('textarea[formcontrolname=text]', 'Colors for every occasion.');
      const file = png();
      await chooseImage(file);

      button('Create and publish').click();
      await settle();

      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: undefined,
          currentCount: 1,
          image: { kind: 'replace', file },
          content: expect.objectContaining({ title: 'Tinted roses', isActive: true }),
        }),
      );
      expect(navigate).toHaveBeenCalledWith('/site/home/hero');
    });

    it("without a title it doesn't call the backend", async () => {
      const { el, button, settle, save } = await setup('new');
      button('Create and publish').click();
      await settle();
      expect(save).not.toHaveBeenCalled();
      expect(el.textContent).toContain('Title is required');
      expect(el.querySelector('#hero-slide-title')?.getAttribute('aria-invalid')).toBe('true');
    });

    it('if the image fails, says the text was still saved', async () => {
      const { el, button, settle, type, chooseImage, save } = await setup('new');
      save.mockImplementationOnce(async (input) => ({
        slide: { ...SLIDE, ...input.content, id: 'created' },
        imageError: new DomainError("Couldn't upload the image.", 'X'),
      }));
      await type('input[formcontrolname=title]', 'Roses');
      await type('textarea[formcontrolname=text]', 'Text');
      await chooseImage(png());
      button('Create and publish').click();
      await settle();
      expect(el.textContent).toContain("The text was saved, but the image wasn't");
      expect(el.textContent).toContain('Pending publish'); // the image is still ready to retry
    });
  });
});

import { DomainError } from '@shared/domain/domain-error';
import { HeroSlide, HeroSlideContent, MAX_HERO_SLIDES } from '../../domain/models/hero-slide';
import { HeroSlideRepository } from '../../domain/ports/hero-slide.repository';
import { MoveHeroSlideUseCase, SaveHeroSlideUseCase, SetHeroSlideActiveUseCase } from './hero-slides.use-cases';

const content: HeroSlideContent = {
  title: ' Rosas ',
  text: 'Desde Cuenca',
  primaryCta: { label: 'Ver', href: '#product-lines' },
  secondaryCta: { label: 'Cotizar', href: '#closing' },
  isActive: true,
};

const slide = (id: string, overrides: Partial<HeroSlide> = {}): HeroSlide => ({
  ...content,
  title: 'Rosas',
  id,
  position: 0,
  imageUrl: null,
  updatedAt: new Date(),
  ...overrides,
});

function fakeRepository() {
  return {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(async (c: HeroSlideContent) => slide('nuevo', c)),
    update: vi.fn(async (id: string, c: HeroSlideContent) => slide(id, { ...c, imageUrl: 'http://x/actual.png' })),
    remove: vi.fn(),
    reorder: vi.fn(async (ids: string[]) => ids.map((id, position) => slide(id, { position }))),
    uploadImage: vi.fn(async (id: string) => slide(id, { imageUrl: 'http://x/nueva.png' })),
    removeImage: vi.fn(async (id: string) => slide(id, { imageUrl: null })),
  } satisfies HeroSlideRepository;
}

const png = { type: 'image/png', size: 10 } as Blob & { type: string; size: number };

describe('SaveHeroSlideUseCase', () => {
  it('crea el slide (normalizado) y luego sube su imagen', async () => {
    const repo = fakeRepository();
    const { slide: saved, imageError } = await new SaveHeroSlideUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(repo.create).toHaveBeenCalledWith({ ...content, title: 'Rosas' });
    expect(repo.uploadImage).toHaveBeenCalledWith('nuevo', png);
    expect(saved.imageUrl).toBe('http://x/nueva.png');
    expect(imageError).toBeUndefined();
  });

  it('edita sin tocar la imagen si no cambió', async () => {
    const repo = fakeRepository();
    await new SaveHeroSlideUseCase(repo).execute({ id: 'a', content, image: { kind: 'keep' } });
    expect(repo.update).toHaveBeenCalledWith('a', expect.objectContaining({ title: 'Rosas' }));
    expect(repo.uploadImage).not.toHaveBeenCalled();
    expect(repo.removeImage).not.toHaveBeenCalled();
  });

  it('quita la imagen si se pidió', async () => {
    const repo = fakeRepository();
    const { slide: saved } = await new SaveHeroSlideUseCase(repo).execute({ id: 'a', content, image: { kind: 'remove' } });
    expect(repo.removeImage).toHaveBeenCalledWith('a');
    expect(saved.imageUrl).toBeNull();
  });

  it('un archivo inválido se rechaza antes de guardar nada', async () => {
    const repo = fakeRepository();
    const bad = { type: 'text/plain', size: 10 } as Blob & { type: string; size: number };
    await expect(
      new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'replace', file: bad } }),
    ).rejects.toThrow(DomainError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it(`no crea más de ${MAX_HERO_SLIDES} slides`, async () => {
    const repo = fakeRepository();
    await expect(
      new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'keep' }, currentCount: MAX_HERO_SLIDES }),
    ).rejects.toThrow(/hasta 10/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('si la imagen falla, devuelve el slide guardado y el error para reintentar', async () => {
    const repo = fakeRepository();
    repo.uploadImage.mockRejectedValueOnce(new DomainError('La imagen debe ser JPG, PNG, WebP o AVIF', 'X'));
    const result = await new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(result.slide.id).toBe('nuevo');
    expect(result.imageError?.message).toMatch(/JPG/);
  });
});

describe('SetHeroSlideActiveUseCase', () => {
  it('cambia solo el estado, conservando textos y botones', async () => {
    const repo = fakeRepository();
    await new SetHeroSlideActiveUseCase(repo).execute(slide('a'), false);
    expect(repo.update).toHaveBeenCalledWith('a', {
      title: 'Rosas',
      text: content.text,
      primaryCta: content.primaryCta,
      secondaryCta: content.secondaryCta,
      isActive: false,
    });
  });
});

describe('MoveHeroSlideUseCase', () => {
  it('envía al backend todos los ids en el nuevo orden', async () => {
    const repo = fakeRepository();
    const result = await new MoveHeroSlideUseCase(repo).execute([slide('a'), slide('b'), slide('c')], 2, 1);
    expect(repo.reorder).toHaveBeenCalledWith(['a', 'c', 'b']);
    expect(result.map((s) => s.id)).toEqual(['a', 'c', 'b']);
  });
});

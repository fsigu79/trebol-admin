import { DomainError } from '@shared/domain/domain-error';
import { HeroSlide, HeroSlideContent, MAX_HERO_SLIDES } from '../../domain/models/hero-slide';
import { HeroSlideRepository } from '../../domain/ports/hero-slide.repository';
import { MoveHeroSlideUseCase, SaveHeroSlideUseCase, SetHeroSlideActiveUseCase } from './hero-slides.use-cases';

const content: HeroSlideContent = {
  title: ' Roses ',
  text: 'From Cuenca',
  primaryCta: { label: 'View', href: '#product-lines' },
  secondaryCta: { label: 'Get a quote', href: '#closing' },
  isActive: true,
};

const slide = (id: string, overrides: Partial<HeroSlide> = {}): HeroSlide => ({
  ...content,
  title: 'Roses',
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
    create: vi.fn(async (c: HeroSlideContent) => slide('new', c)),
    update: vi.fn(async (id: string, c: HeroSlideContent) => slide(id, { ...c, imageUrl: 'http://x/current.png' })),
    remove: vi.fn(),
    reorder: vi.fn(async (ids: string[]) => ids.map((id, position) => slide(id, { position }))),
    uploadImage: vi.fn(async (id: string) => slide(id, { imageUrl: 'http://x/new.png' })),
    removeImage: vi.fn(async (id: string) => slide(id, { imageUrl: null })),
  } satisfies HeroSlideRepository;
}

const png = { type: 'image/png', size: 10 } as Blob & { type: string; size: number };

describe('SaveHeroSlideUseCase', () => {
  it('creates the (normalized) slide and then uploads its image', async () => {
    const repo = fakeRepository();
    const { slide: saved, imageError } = await new SaveHeroSlideUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(repo.create).toHaveBeenCalledWith({ ...content, title: 'Roses' });
    expect(repo.uploadImage).toHaveBeenCalledWith('new', png);
    expect(saved.imageUrl).toBe('http://x/new.png');
    expect(imageError).toBeUndefined();
  });

  it('edits without touching the image if it did not change', async () => {
    const repo = fakeRepository();
    await new SaveHeroSlideUseCase(repo).execute({ id: 'a', content, image: { kind: 'keep' } });
    expect(repo.update).toHaveBeenCalledWith('a', expect.objectContaining({ title: 'Roses' }));
    expect(repo.uploadImage).not.toHaveBeenCalled();
    expect(repo.removeImage).not.toHaveBeenCalled();
  });

  it('removes the image if requested', async () => {
    const repo = fakeRepository();
    const { slide: saved } = await new SaveHeroSlideUseCase(repo).execute({ id: 'a', content, image: { kind: 'remove' } });
    expect(repo.removeImage).toHaveBeenCalledWith('a');
    expect(saved.imageUrl).toBeNull();
  });

  it('rejects an invalid file before saving anything', async () => {
    const repo = fakeRepository();
    const bad = { type: 'text/plain', size: 10 } as Blob & { type: string; size: number };
    await expect(
      new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'replace', file: bad } }),
    ).rejects.toThrow(DomainError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it(`does not create more than ${MAX_HERO_SLIDES} slides`, async () => {
    const repo = fakeRepository();
    await expect(
      new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'keep' }, currentCount: MAX_HERO_SLIDES }),
    ).rejects.toThrow(/up to 10/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('if the image fails, returns the saved slide and the error to retry', async () => {
    const repo = fakeRepository();
    repo.uploadImage.mockRejectedValueOnce(new DomainError('The image must be JPG, PNG, WebP or AVIF', 'X'));
    const result = await new SaveHeroSlideUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(result.slide.id).toBe('new');
    expect(result.imageError?.message).toMatch(/JPG/);
  });
});

describe('SetHeroSlideActiveUseCase', () => {
  it('changes only the status, keeping texts and buttons', async () => {
    const repo = fakeRepository();
    await new SetHeroSlideActiveUseCase(repo).execute(slide('a'), false);
    expect(repo.update).toHaveBeenCalledWith('a', {
      title: 'Roses',
      text: content.text,
      primaryCta: content.primaryCta,
      secondaryCta: content.secondaryCta,
      isActive: false,
    });
  });
});

describe('MoveHeroSlideUseCase', () => {
  it('sends the backend all ids in the new order', async () => {
    const repo = fakeRepository();
    const result = await new MoveHeroSlideUseCase(repo).execute([slide('a'), slide('b'), slide('c')], 2, 1);
    expect(repo.reorder).toHaveBeenCalledWith(['a', 'c', 'b']);
    expect(result.map((s) => s.id)).toEqual(['a', 'c', 'b']);
  });
});

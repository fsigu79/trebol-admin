import { DomainError } from '@shared/domain/domain-error';
import { OriginContent, OriginSection } from '../../domain/models/origin-section';
import { OriginSectionRepository } from '../../domain/ports/origin-section.repository';
import { SaveOriginSectionUseCase } from './origin-section.use-cases';

const content: OriginContent = {
  eyebrow: ' Our Origin ',
  title: ' The Valley ',
  text: ' Text ',
  cta: { label: ' Meet Our Farm ', href: ' /farm ' },
};
const section = (imageUrl: string | null): OriginSection => ({
  eyebrow: 'Our Origin',
  title: 'The Valley',
  text: 'Text',
  cta: { label: 'Meet Our Farm', href: '/farm' },
  imageUrl,
  updatedAt: new Date(),
});

function fakeRepository(current: string | null = null) {
  return {
    get: vi.fn(),
    save: vi.fn(async () => section(current)),
    uploadImage: vi.fn(async () => section('http://x/new.jpg')),
    removeImage: vi.fn(async () => section(null)),
  } satisfies OriginSectionRepository;
}

const png = new Blob([new Uint8Array(10)], { type: 'image/png' });

describe('Our Origin (admin use case)', () => {
  it('saves the trimmed content and then uploads the image', async () => {
    const repo = fakeRepository();
    const { section: saved } = await new SaveOriginSectionUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(repo.save).toHaveBeenCalledWith({
      eyebrow: 'Our Origin',
      title: 'The Valley',
      text: 'Text',
      cta: { label: 'Meet Our Farm', href: '/farm' },
    });
    expect(repo.uploadImage).toHaveBeenCalledWith(png);
    expect(saved.imageUrl).toBe('http://x/new.jpg');
  });

  it('removing the image only calls the backend if there was one', async () => {
    const withImage = fakeRepository('http://x/old.jpg');
    await new SaveOriginSectionUseCase(withImage).execute({ content, image: { kind: 'remove' } });
    expect(withImage.removeImage).toHaveBeenCalled();

    const without = fakeRepository(null);
    await new SaveOriginSectionUseCase(without).execute({ content, image: { kind: 'remove' } });
    expect(without.removeImage).not.toHaveBeenCalled();
  });

  it('rejects dangerous links without calling the backend', async () => {
    const repo = fakeRepository();
    await expect(
      new SaveOriginSectionUseCase(repo).execute({
        content: { ...content, cta: { label: 'X', href: 'javascript:alert(1)' } },
        image: { kind: 'keep' },
      }),
    ).rejects.toThrow(DomainError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if the image fails, returns the saved text and the error', async () => {
    const repo = fakeRepository();
    repo.uploadImage.mockRejectedValueOnce(new DomainError('too large', 'X'));
    const result = await new SaveOriginSectionUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(result.imageError?.message).toBe('too large');
    expect(result.section.title).toBe('The Valley');
  });
});

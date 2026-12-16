import { DomainError } from '@shared/domain/domain-error';
import { HowToBuyContent, HowToBuySection } from '../../domain/models/how-to-buy-section';
import { HowToBuySectionRepository } from '../../domain/ports/how-to-buy-section.repository';
import { SaveHowToBuySectionUseCase } from './how-to-buy-section.use-cases';

const content: HowToBuyContent = {
  title: ' Certified ',
  text: ' Intro ',
  cta: { label: ' Quality ', href: ' /quality ' },
  items: [
    { title: ' Flor Ecuador ', text: ' One ' },
    { title: ' BASC ', text: ' Two ' },
  ],
};
const section = (imageUrl: string | null): HowToBuySection => ({
  title: 'Certified',
  text: 'Intro',
  cta: { label: 'Quality', href: '/quality' },
  items: [],
  imageUrl,
  updatedAt: new Date(),
});

function fakeRepository(current: string | null = null) {
  return {
    get: vi.fn(),
    save: vi.fn(async () => section(current)),
    uploadImage: vi.fn(async () => section('http://x/new.jpg')),
    removeImage: vi.fn(async () => section(null)),
  } satisfies HowToBuySectionRepository;
}

describe('How to buy (admin use case)', () => {
  it('saves the trimmed content with the list in order', async () => {
    const repo = fakeRepository();
    await new SaveHowToBuySectionUseCase(repo).execute({ content, image: { kind: 'keep' } });
    expect(repo.save).toHaveBeenCalledWith({
      title: 'Certified',
      text: 'Intro',
      cta: { label: 'Quality', href: '/quality' },
      items: [
        { title: 'Flor Ecuador', text: 'One' },
        { title: 'BASC', text: 'Two' },
      ],
    });
  });

  it('requires 1 to 4 complete paths, without calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveHowToBuySectionUseCase(repo);
    await expect(save.execute({ content: { ...content, items: [] }, image: { kind: 'keep' } })).rejects.toThrow(
      /at least one path/,
    );
    const five = Array.from({ length: 5 }, (_, i) => ({ title: `C${i}`, text: 'x' }));
    await expect(save.execute({ content: { ...content, items: five }, image: { kind: 'keep' } })).rejects.toThrow(
      /up to 4/,
    );
    await expect(
      save.execute({ content: { ...content, items: [{ title: 'X', text: '' }] }, image: { kind: 'keep' } }),
    ).rejects.toThrow(DomainError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('uploads the image after the content; if it fails, returns the error', async () => {
    const repo = fakeRepository();
    const png = new Blob([new Uint8Array(10)], { type: 'image/png' });
    const ok = await new SaveHowToBuySectionUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(ok.section.imageUrl).toBe('http://x/new.jpg');

    repo.uploadImage.mockRejectedValueOnce(new DomainError('too large', 'X'));
    const failed = await new SaveHowToBuySectionUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(failed.imageError?.message).toBe('too large');
  });
});

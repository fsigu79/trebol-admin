import { DomainError } from '@shared/domain/domain-error';
import { CertificationsContent, CertificationsSection } from '../../domain/models/certifications-section';
import { CertificationsSectionRepository } from '../../domain/ports/certifications-section.repository';
import { SaveCertificationsSectionUseCase } from './certifications-section.use-cases';

const content: CertificationsContent = {
  title: ' Certified ',
  intro: ' Intro ',
  cta: { label: ' Quality ', href: ' /quality ' },
  items: [
    { name: ' Flor Ecuador ', text: ' One ' },
    { name: ' BASC ', text: ' Two ' },
  ],
};
const section = (imageUrl: string | null): CertificationsSection => ({
  title: 'Certified',
  intro: 'Intro',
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
  } satisfies CertificationsSectionRepository;
}

describe('Certifications (admin use case)', () => {
  it('saves the trimmed content with the list in order', async () => {
    const repo = fakeRepository();
    await new SaveCertificationsSectionUseCase(repo).execute({ content, image: { kind: 'keep' } });
    expect(repo.save).toHaveBeenCalledWith({
      title: 'Certified',
      intro: 'Intro',
      cta: { label: 'Quality', href: '/quality' },
      items: [
        { name: 'Flor Ecuador', text: 'One' },
        { name: 'BASC', text: 'Two' },
      ],
    });
  });

  it('requires 1 to 4 complete certifications, without calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveCertificationsSectionUseCase(repo);
    await expect(save.execute({ content: { ...content, items: [] }, image: { kind: 'keep' } })).rejects.toThrow(
      /at least one/,
    );
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `C${i}`, text: 'x' }));
    await expect(save.execute({ content: { ...content, items: five }, image: { kind: 'keep' } })).rejects.toThrow(
      /up to 4/,
    );
    await expect(
      save.execute({ content: { ...content, items: [{ name: 'X', text: '' }] }, image: { kind: 'keep' } }),
    ).rejects.toThrow(DomainError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('uploads the image after the content; if it fails, returns the error', async () => {
    const repo = fakeRepository();
    const png = new Blob([new Uint8Array(10)], { type: 'image/png' });
    const ok = await new SaveCertificationsSectionUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(ok.section.imageUrl).toBe('http://x/new.jpg');

    repo.uploadImage.mockRejectedValueOnce(new DomainError('too large', 'X'));
    const failed = await new SaveCertificationsSectionUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(failed.imageError?.message).toBe('too large');
  });
});

import { DomainError } from '@shared/domain/domain-error';
import { HowToBuyContent, HowToBuySection } from '../../domain/models/how-to-buy-section';
import { HowToBuySectionRepository } from '../../domain/ports/how-to-buy-section.repository';
import { SaveHowToBuySectionUseCase } from './how-to-buy-section.use-cases';

const content: HowToBuyContent = {
  title: ' Certified ',
  text: ' Intro ',
  cta: { label: ' Quality ', href: ' /quality ' },
  items: [
    { title: ' Flor Ecuador ', text: ' Uno ' },
    { title: ' BASC ', text: ' Dos ' },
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

describe('How to buy (caso de uso del admin)', () => {
  it('guarda el contenido recortado con la lista en orden', async () => {
    const repo = fakeRepository();
    await new SaveHowToBuySectionUseCase(repo).execute({ content, image: { kind: 'keep' } });
    expect(repo.save).toHaveBeenCalledWith({
      title: 'Certified',
      text: 'Intro',
      cta: { label: 'Quality', href: '/quality' },
      items: [
        { title: 'Flor Ecuador', text: 'Uno' },
        { title: 'BASC', text: 'Dos' },
      ],
    });
  });

  it('exige entre 1 y 4 caminos completos, sin llamar al backend', async () => {
    const repo = fakeRepository();
    const save = new SaveHowToBuySectionUseCase(repo);
    await expect(save.execute({ content: { ...content, items: [] }, image: { kind: 'keep' } })).rejects.toThrow(
      /al menos un camino/,
    );
    const five = Array.from({ length: 5 }, (_, i) => ({ title: `C${i}`, text: 'x' }));
    await expect(save.execute({ content: { ...content, items: five }, image: { kind: 'keep' } })).rejects.toThrow(
      /hasta 4/,
    );
    await expect(
      save.execute({ content: { ...content, items: [{ title: 'X', text: '' }] }, image: { kind: 'keep' } }),
    ).rejects.toThrow(DomainError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('sube la imagen después del contenido; si falla, devuelve el error', async () => {
    const repo = fakeRepository();
    const png = new Blob([new Uint8Array(10)], { type: 'image/png' });
    const ok = await new SaveHowToBuySectionUseCase(repo).execute({ content, image: { kind: 'replace', file: png } });
    expect(ok.section.imageUrl).toBe('http://x/new.jpg');

    repo.uploadImage.mockRejectedValueOnce(new DomainError('muy grande', 'X'));
    const failed = await new SaveHowToBuySectionUseCase(repo).execute({
      content,
      image: { kind: 'replace', file: png },
    });
    expect(failed.imageError?.message).toBe('muy grande');
  });
});

import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { HowToBuyPage, HowToBuyPageContent } from '../../domain/models/how-to-buy-page';
import { HowToBuyPageRepository } from '../../domain/ports/how-to-buy-page.repository';
import { SaveHowToBuyPageUseCase } from './how-to-buy-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;

const content = (): HowToBuyPageContent => ({
  banner: { title: ' How to Buy ', subtitle: ' Choose ' },
  paths: [
    { title: ' Existing ', steps: [{ icon: 'list-dashes', title: ' Share ', text: ' Form ' }] },
    { title: ' New ', steps: [{ icon: 'map-trifold', title: ' Register ', text: ' First ' }] },
  ],
  freight: { title: ' Freight ', text: ' FOB Quito ', faqBefore: ' More? ', faqLabel: ' FAQ ' },
  closing: { title: ' Ready? ', text: '' },
});

const saved: HowToBuyPage = { ...content(), bannerImageUrl: 'http://x/b.jpg', updatedAt: new Date() };

function fakeRepository() {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadBanner: vi.fn(async () => saved),
    removeBanner: vi.fn(async () => saved),
  } satisfies HowToBuyPageRepository;
}

describe('How to Buy page (admin use case)', () => {
  it('saves the trimmed texts and leaves the banner alone when unchanged', async () => {
    const repo = fakeRepository();
    await new SaveHowToBuyPageUseCase(repo).execute({ content: content(), banner: { kind: 'keep' } });
    const sent = (repo.save.mock.calls[0] as unknown as [HowToBuyPageContent])[0];
    expect(sent.banner).toEqual({ title: 'How to Buy', subtitle: 'Choose' });
    expect(sent.paths[1].steps[0]).toEqual({ icon: 'map-trifold', title: 'Register', text: 'First' });
    expect(sent.freight.faqLabel).toBe('FAQ');
    expect(repo.uploadBanner).not.toHaveBeenCalled();
    expect(repo.removeBanner).not.toHaveBeenCalled();
  });

  it('uploads or removes the banner after the texts', async () => {
    const repo = fakeRepository();
    const file = png();
    const save = new SaveHowToBuyPageUseCase(repo);
    await save.execute({ content: content(), banner: { kind: 'replace', file } });
    expect(repo.uploadBanner).toHaveBeenCalledWith(file);
    await save.execute({ content: content(), banner: { kind: 'remove' } });
    expect(repo.removeBanner).toHaveBeenCalled();
  });

  it('validates before calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveHowToBuyPageUseCase(repo);
    const run = (patch: (c: HowToBuyPageContent) => void) => {
      const c = content();
      patch(c);
      return save.execute({ content: c, banner: { kind: 'keep' } });
    };
    await expect(run((c) => (c.paths = c.paths.slice(1)))).rejects.toThrow(/exactly 2 paths/);
    await expect(run((c) => (c.paths[0].steps = []))).rejects.toThrow(/1 to 6 steps/);
    await expect(run((c) => (c.freight.text = '  '))).rejects.toThrow(/required/);
    await expect(save.execute({ content: content(), banner: { kind: 'replace', file: png(21 * 1024 * 1024) } })).rejects.toThrow(/20 MB/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if the banner fails, the texts stay published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadBanner.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveHowToBuyPageUseCase(repo).execute({ content: content(), banner: { kind: 'replace', file: png() } });
    expect(result.imageError).toBe('Too large');
    expect(result.page).toBe(saved);
  });
});

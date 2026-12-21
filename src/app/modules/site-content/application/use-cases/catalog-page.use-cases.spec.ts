import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { CatalogPage, CatalogPageContent } from '../../domain/models/catalog-page';
import { CatalogPageRepository } from '../../domain/ports/catalog-page.repository';
import { SaveCatalogPageUseCase } from './catalog-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;

const content = (): CatalogPageContent => ({ banner: { title: ' All Products ', subtitle: ' Browse ' } });

const saved: CatalogPage = { ...content(), bannerImageUrl: 'http://x/b.jpg', updatedAt: new Date() };

function fakeRepository() {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadBanner: vi.fn(async () => saved),
    removeBanner: vi.fn(async () => saved),
  } satisfies CatalogPageRepository;
}

describe('Catalog page (admin use case)', () => {
  it('saves the trimmed texts and leaves the banner alone when unchanged', async () => {
    const repo = fakeRepository();
    await new SaveCatalogPageUseCase(repo).execute({ content: content(), banner: { kind: 'keep' } });
    expect(repo.save).toHaveBeenCalledWith({ banner: { title: 'All Products', subtitle: 'Browse' } });
    expect(repo.uploadBanner).not.toHaveBeenCalled();
    expect(repo.removeBanner).not.toHaveBeenCalled();
  });

  it('uploads or removes the banner after the texts', async () => {
    const repo = fakeRepository();
    const file = png();
    const save = new SaveCatalogPageUseCase(repo);
    await save.execute({ content: content(), banner: { kind: 'replace', file } });
    expect(repo.uploadBanner).toHaveBeenCalledWith(file);
    await save.execute({ content: content(), banner: { kind: 'remove' } });
    expect(repo.removeBanner).toHaveBeenCalled();
  });

  it('validates before calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveCatalogPageUseCase(repo);
    await expect(save.execute({ content: { banner: { title: '  ', subtitle: '' } }, banner: { kind: 'keep' } })).rejects.toThrow(/title/);
    await expect(save.execute({ content: content(), banner: { kind: 'replace', file: png(21 * 1024 * 1024) } })).rejects.toThrow(/20 MB/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if the banner fails, the texts stay published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadBanner.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveCatalogPageUseCase(repo).execute({ content: content(), banner: { kind: 'replace', file: png() } });
    expect(result.imageError).toBe('Too large');
    expect(result.page).toBe(saved);
  });
});

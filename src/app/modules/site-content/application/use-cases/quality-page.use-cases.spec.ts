import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { QualityImageSlot, QualityPage, QualityPageContent } from '../../domain/models/quality-page';
import { QualityPageRepository } from '../../domain/ports/quality-page.repository';
import { ImageChange } from './hero-slides.use-cases';
import { SaveQualityPageUseCase } from './quality-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;
const t = (title: string) => ({ title: ` ${title} `, text: ` ${title} text ` });

const content = (): QualityPageContent => ({
  banner: { title: ' Quality ', subtitle: '' },
  grading: { title: ' Grading ', intro: '', headers: [' Param ', ' Std '], rows: [{ parameter: ' Stem ', standard: ' 8 mm ' }], note: '' },
  dailyControl: { items: [t('Daily')], imageAlt: ' Inspecting ' },
  path: { title: ' Path ', text: '', steps: [{ icon: 'drop', ...t('Hydrate') }] },
  coldChain: { title: ' Cold ', text: '', measures: [' Record '] },
  traceability: { title: ' Trace ', intro: '', points: [' Date '], outro: '', imageAlt: '' },
  certifications: { title: ' Certified ', items: [{ name: 'Flor', text: 'A' }, { name: 'BASC', text: 'B' }], affiliation: { before: '', name: '', after: '' } },
  closing: t('Questions'),
});

const keep: ImageChange = { kind: 'keep' };
const noImages = (): Record<QualityImageSlot, ImageChange> => ({ banner: keep, 'daily-control': keep, traceability: keep });
const saved: QualityPage = { ...content(), images: { banner: 'http://x/b.jpg', 'daily-control': null, traceability: null }, updatedAt: new Date() };

function fakeRepository() {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadImage: vi.fn(async () => saved),
    removeImage: vi.fn(async () => saved),
  } satisfies QualityPageRepository;
}

describe('Quality (admin use case)', () => {
  it('saves the trimmed texts and only touches the images that changed', async () => {
    const repo = fakeRepository();
    const file = png();
    await new SaveQualityPageUseCase(repo).execute({
      content: content(),
      images: { ...noImages(), traceability: { kind: 'replace', file }, banner: { kind: 'remove' } },
    });
    const sent = (repo.save.mock.calls[0] as unknown as [QualityPageContent])[0];
    expect(sent.grading.headers).toEqual(['Param', 'Std']);
    expect(sent.coldChain.measures).toEqual(['Record']);
    expect(sent.path.steps).toEqual([{ icon: 'drop', title: 'Hydrate', text: 'Hydrate text' }]);
    expect(repo.uploadImage).toHaveBeenCalledWith('traceability', file);
    expect(repo.removeImage).toHaveBeenCalledWith('banner');
    expect(repo.uploadImage).toHaveBeenCalledTimes(1);
  });

  it('validates before calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveQualityPageUseCase(repo);
    const run = (patch: (c: QualityPageContent) => void, images = noImages()) => {
      const c = content();
      patch(c);
      return save.execute({ content: c, images });
    };
    await expect(run((c) => (c.certifications.items = c.certifications.items.slice(1)))).rejects.toThrow(/exactly 2/);
    await expect(run((c) => (c.traceability.points = ['  ']))).rejects.toThrow(/required/);
    await expect(run(() => undefined, { ...noImages(), banner: { kind: 'replace', file: png(21 * 1024 * 1024) } })).rejects.toThrow(/20 MB/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if an image fails, the texts stay published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadImage.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveQualityPageUseCase(repo).execute({
      content: content(),
      images: { ...noImages(), 'daily-control': { kind: 'replace', file: png() } },
    });
    expect(result.imageErrors).toEqual(['Daily control photo: Too large']);
  });
});

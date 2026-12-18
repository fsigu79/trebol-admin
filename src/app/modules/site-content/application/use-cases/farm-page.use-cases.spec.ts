import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { FarmImageSlot, FarmPage, FarmPageContent } from '../../domain/models/farm-page';
import { FarmPageRepository } from '../../domain/ports/farm-page.repository';
import { ImageChange } from './hero-slides.use-cases';
import { SaveFarmPageUseCase } from './farm-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;
const t = (title: string) => ({ title: ` ${title} `, text: ` ${title} text ` });

const content = (): FarmPageContent => ({
  banner: { title: ' Our Farm ', subtitle: '' },
  stats: [{ value: ' 1997 ', label: ' Founded ' }],
  story: { title: ' Story ', text: ' Text ', growing: { title: ' Grow ', intro: '', points: [{ label: ' Sun ', text: ' Lots ' }] } },
  pillars: [t('P1'), t('P2'), t('P3')],
  difference: { title: ' Diff ', intro: '', items: [t('A')] },
  videos: {
    title: ' Videos ',
    text: '',
    channel: { label: ' Channel ', url: ' https://youtube.com/@trebol ' },
    items: [
      { id: 'v1', title: 'One', url: 'https://youtu.be/1' },
      { id: null, title: 'New', url: 'https://youtu.be/2' },
    ],
  },
  closing: t('Close'),
});

const keep: ImageChange = { kind: 'keep' };
const noImages = (): Record<FarmImageSlot, ImageChange> => ({ banner: keep, 'story-main': keep, 'story-detail': keep, difference: keep });

const saved: FarmPage = {
  ...content(),
  videos: {
    ...content().videos,
    items: [
      { id: 'v1', title: 'One', url: 'https://youtu.be/1', thumbnailUrl: 'http://x/1.jpg' },
      { id: 'new-id', title: 'New', url: 'https://youtu.be/2', thumbnailUrl: null },
    ],
  },
  images: { banner: 'http://x/b.jpg', 'story-main': null, 'story-detail': null, difference: null },
  updatedAt: new Date(),
};

function fakeRepository() {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadImage: vi.fn(async () => saved),
    removeImage: vi.fn(async () => saved),
    uploadThumbnail: vi.fn(async () => saved),
    removeThumbnail: vi.fn(async () => saved),
  } satisfies FarmPageRepository;
}

describe('Our Farm (admin use case)', () => {
  it('saves the trimmed texts and only touches what changed', async () => {
    const repo = fakeRepository();
    await new SaveFarmPageUseCase(repo).execute({ content: content(), images: noImages(), thumbnails: [keep, keep] });
    const sent = (repo.save.mock.calls[0] as unknown as [FarmPageContent])[0];
    expect(sent.banner.title).toBe('Our Farm');
    expect(sent.pillars[0]).toEqual({ title: 'P1', text: 'P1 text' });
    expect(sent.videos.channel.url).toBe('https://youtube.com/@trebol');
    expect(sent.videos.items.map((v) => v.id)).toEqual(['v1', null]);
    expect(repo.uploadImage).not.toHaveBeenCalled();
    expect(repo.uploadThumbnail).not.toHaveBeenCalled();
  });

  it('uploads images by slot and the thumbnail of a new video with its new id', async () => {
    const repo = fakeRepository();
    const file = png();
    await new SaveFarmPageUseCase(repo).execute({
      content: content(),
      images: { ...noImages(), 'story-main': { kind: 'replace', file }, banner: { kind: 'remove' } },
      thumbnails: [{ kind: 'remove' }, { kind: 'replace', file }],
    });
    expect(repo.uploadImage).toHaveBeenCalledWith('story-main', file);
    expect(repo.removeImage).toHaveBeenCalledWith('banner');
    expect(repo.removeThumbnail).toHaveBeenCalledWith('v1');
    expect(repo.uploadThumbnail).toHaveBeenCalledWith('new-id', file);
  });

  it('validates before calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveFarmPageUseCase(repo);
    const run = (patch: (c: FarmPageContent) => void, images = noImages()) => {
      const c = content();
      patch(c);
      return save.execute({ content: c, images, thumbnails: [] });
    };
    await expect(run((c) => (c.pillars = c.pillars.slice(1)))).rejects.toThrow(/exactly 3 pillars/);
    await expect(run((c) => (c.stats[0].value = '  '))).rejects.toThrow(/required/);
    await expect(run((c) => (c.videos.items[0].url = 'javascript:alert(1)'))).rejects.toThrow(/http/);
    await expect(run(() => undefined, { ...noImages(), banner: { kind: 'replace', file: png(21 * 1024 * 1024) } })).rejects.toThrow(/20 MB/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if an image fails, the texts stay published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadImage.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveFarmPageUseCase(repo).execute({
      content: content(),
      images: { ...noImages(), difference: { kind: 'replace', file: png() } },
      thumbnails: [],
    });
    expect(result.imageErrors).toEqual(['"What makes us different" image: Too large']);
  });
});

import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { FaqPage, FaqPageContent } from '../../domain/models/faq-page';
import { FaqPageRepository } from '../../domain/ports/faq-page.repository';
import { SaveFaqPageUseCase } from './faq-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;

const content = (): FaqPageContent => ({
  banner: { title: ' FAQ ', subtitle: ' Answers ' },
  sections: [
    { title: ' Payment ', items: [{ question: ' How do I pay? ', answer: ' Wire transfer. ' }] },
    { title: ' Shipping ', items: [{ question: ' Where from? ', answer: ' Quito. ' }] },
  ],
  closing: { title: ' Questions? ', text: '', ctaLabel: ' Contact Sales ' },
});

const saved: FaqPage = { ...content(), bannerImageUrl: 'http://x/b.jpg', updatedAt: new Date() };

function fakeRepository() {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadBanner: vi.fn(async () => saved),
    removeBanner: vi.fn(async () => saved),
  } satisfies FaqPageRepository;
}

describe('FAQ page (admin use case)', () => {
  it('saves the trimmed texts and leaves the banner alone when unchanged', async () => {
    const repo = fakeRepository();
    await new SaveFaqPageUseCase(repo).execute({ content: content(), banner: { kind: 'keep' } });
    const sent = (repo.save.mock.calls[0] as unknown as [FaqPageContent])[0];
    expect(sent.sections[0]).toEqual({ title: 'Payment', items: [{ question: 'How do I pay?', answer: 'Wire transfer.' }] });
    expect(sent.closing.ctaLabel).toBe('Contact Sales');
    expect(repo.uploadBanner).not.toHaveBeenCalled();
  });

  it('uploads or removes the banner after the texts', async () => {
    const repo = fakeRepository();
    const file = png();
    const save = new SaveFaqPageUseCase(repo);
    await save.execute({ content: content(), banner: { kind: 'replace', file } });
    expect(repo.uploadBanner).toHaveBeenCalledWith(file);
    await save.execute({ content: content(), banner: { kind: 'remove' } });
    expect(repo.removeBanner).toHaveBeenCalled();
  });

  it('validates before calling the backend, repeated questions included', async () => {
    const repo = fakeRepository();
    const save = new SaveFaqPageUseCase(repo);
    const run = (patch: (c: FaqPageContent) => void) => {
      const c = content();
      patch(c);
      return save.execute({ content: c, banner: { kind: 'keep' } });
    };
    await expect(run((c) => (c.sections = []))).rejects.toThrow(/1 to 8 sections/);
    await expect(run((c) => (c.sections[0].items = []))).rejects.toThrow(/1 to 20 questions/);
    await expect(run((c) => (c.sections[1].items[0].answer = ' '))).rejects.toThrow(/required/);
    await expect(run((c) => (c.sections[1].items[0].question = 'how do I pay'))).rejects.toThrow(/repeated/);
    await expect(run((c) => (c.sections[1].title = 'PAYMENT!'))).rejects.toThrow(/repeated/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if the banner fails, the texts stay published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadBanner.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveFaqPageUseCase(repo).execute({ content: content(), banner: { kind: 'replace', file: png() } });
    expect(result.imageError).toBe('Too large');
  });
});

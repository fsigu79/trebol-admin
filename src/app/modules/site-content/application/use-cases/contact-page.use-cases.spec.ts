import { DomainError } from '@shared/domain/domain-error';
import { ImageFile } from '@shared/domain/image-rules';
import { ContactPage, ContactPageContent, SalesPerson } from '../../domain/models/contact-page';
import { ContactPageRepository } from '../../domain/ports/contact-page.repository';
import { SaveContactPageUseCase } from './contact-page.use-cases';

const png = (size = 10) => ({ type: 'image/png', size }) as unknown as Blob & ImageFile;

const content: ContactPageContent = {
  banner: { title: ' Contact Us ', subtitle: ' Talk ' },
  team: {
    title: ' Team ',
    subtitle: '',
    people: [
      { id: 'juana', name: ' Juana ', role: ' Head ', whatsapp: ' +593 99 869 8662 ', email: ' Juana@Trebol.com ' },
      { id: null, name: 'Ana', role: 'Sales', whatsapp: '+593 98 000 0000', email: 'ana@trebol.com' },
    ],
  },
  hours: { label: ' Hours: ', text: ' Mon ' },
};

const person = (id: string, name: string, photoUrl: string | null = null): SalesPerson => ({
  id,
  name,
  role: 'Sales',
  whatsapp: '+593 99 869 8662',
  email: 'x@trebol.com',
  photoUrl,
});
const page = (people: SalesPerson[], imageUrl: string | null = null): ContactPage => ({
  banner: { title: 'Contact Us', subtitle: 'Talk', imageUrl },
  team: { title: 'Team', subtitle: '', people },
  hours: { label: 'Hours:', text: 'Mon' },
  updatedAt: new Date(),
});

function fakeRepository(saved = page([person('juana', 'Juana', 'http://x/j.jpg'), person('new-id', 'Ana')], 'http://x/b.jpg')) {
  return {
    get: vi.fn(),
    save: vi.fn(async () => saved),
    uploadBannerImage: vi.fn(async () => saved),
    removeBannerImage: vi.fn(async () => saved),
    uploadPhoto: vi.fn(async () => saved),
    removePhoto: vi.fn(async () => saved),
  } satisfies ContactPageRepository;
}

describe('Contact Us (admin use case)', () => {
  it('saves the trimmed content (lowercase email, new people without id)', async () => {
    const repo = fakeRepository();
    await new SaveContactPageUseCase(repo).execute({ content, banner: { kind: 'keep' }, photos: [] });
    expect(repo.save).toHaveBeenCalledWith({
      banner: { title: 'Contact Us', subtitle: 'Talk' },
      team: {
        title: 'Team',
        subtitle: '',
        people: [
          { id: 'juana', name: 'Juana', role: 'Head', whatsapp: '+593 99 869 8662', email: 'juana@trebol.com' },
          { id: null, name: 'Ana', role: 'Sales', whatsapp: '+593 98 000 0000', email: 'ana@trebol.com' },
        ],
      },
      hours: { label: 'Hours:', text: 'Mon' },
    });
    expect(repo.uploadPhoto).not.toHaveBeenCalled();
  });

  it("uploads a new person's photo with the id the backend just assigned", async () => {
    const repo = fakeRepository();
    const file = png();
    await new SaveContactPageUseCase(repo).execute({
      content,
      banner: { kind: 'replace', file },
      photos: [{ kind: 'remove' }, { kind: 'replace', file }],
    });
    expect(repo.uploadBannerImage).toHaveBeenCalledWith(file);
    expect(repo.removePhoto).toHaveBeenCalledWith('juana');
    expect(repo.uploadPhoto).toHaveBeenCalledWith('new-id', file);
  });

  it('validates before calling the backend', async () => {
    const repo = fakeRepository();
    const save = new SaveContactPageUseCase(repo);
    const withPerson = (patch: object) => ({
      ...content,
      team: { ...content.team, people: [{ ...content.team.people[1], ...patch }] },
    });
    await expect(save.execute({ content: withPerson({ whatsapp: '12' }), banner: { kind: 'keep' }, photos: [] })).rejects.toThrow(/WhatsApp/);
    await expect(save.execute({ content: withPerson({ email: 'nope' }), banner: { kind: 'keep' }, photos: [] })).rejects.toThrow(/email/);
    await expect(
      save.execute({ content: { ...content, team: { ...content.team, people: [] } }, banner: { kind: 'keep' }, photos: [] }),
    ).rejects.toThrow(/at least one/);
    await expect(
      save.execute({ content, banner: { kind: 'keep' }, photos: [{ kind: 'replace', file: png(21 * 1024 * 1024) }] }),
    ).rejects.toThrow(/20 MB/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('if a photo fails, the content stays published and the error is reported', async () => {
    const repo = fakeRepository();
    repo.uploadPhoto.mockRejectedValueOnce(new DomainError('Too large', 'X'));
    const result = await new SaveContactPageUseCase(repo).execute({
      content,
      banner: { kind: 'keep' },
      photos: [{ kind: 'keep' }, { kind: 'replace', file: png() }],
    });
    expect(result.imageErrors).toEqual(['Ana: Too large']);
    expect(result.page.team.people).toHaveLength(2);
  });
});

import { DomainError } from '@shared/domain/domain-error';
import { ContactPage, ContactPageContent, normalizeContactPageContent } from '../../domain/models/contact-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { ContactPageRepository } from '../../domain/ports/contact-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetContactPageUseCase {
  constructor(private readonly repository: ContactPageRepository) {}

  execute(): Promise<ContactPage> {
    return this.repository.get();
  }
}

export interface SaveContactPageInput {
  content: ContactPageContent;
  banner: ImageChange;
  /** One per person, in the same order as content.team.people. */
  photos: ImageChange[];
}

export interface SaveContactPageResult {
  page: ContactPage;
  /** The content was saved but some images failed: they can be retried. */
  imageErrors: string[];
}

/**
 * Publishes the page in one go: first texts and team (so new people get their id),
 * then the banner image and each photo that changed.
 */
export class SaveContactPageUseCase {
  constructor(private readonly repository: ContactPageRepository) {}

  async execute({ content, banner, photos }: SaveContactPageInput): Promise<SaveContactPageResult> {
    const normalized = normalizeContactPageContent(content);
    for (const change of [banner, ...photos]) {
      if (change.kind === 'replace') assertValidSiteImage(change.file);
    }

    let page = await this.repository.save(normalized);
    const imageErrors: string[] = [];
    const attempt = async (label: string, run: () => Promise<ContactPage>) => {
      try {
        page = await run();
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        imageErrors.push(`${label}: ${error.message}`);
      }
    };

    if (banner.kind === 'replace') await attempt('Banner', () => this.repository.uploadBannerImage(banner.file));
    if (banner.kind === 'remove' && page.banner.imageUrl) {
      await attempt('Banner', () => this.repository.removeBannerImage());
    }
    // The backend returns people in the order they were sent: the index identifies each one.
    const people = page.team.people;
    for (const [i, change] of photos.entries()) {
      const person = people[i];
      if (!person) continue;
      if (change.kind === 'replace') await attempt(person.name, () => this.repository.uploadPhoto(person.id, change.file));
      if (change.kind === 'remove' && person.photoUrl) {
        await attempt(person.name, () => this.repository.removePhoto(person.id));
      }
    }
    return { page, imageErrors };
  }
}

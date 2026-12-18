import { DomainError } from '@shared/domain/domain-error';
import { FaqPage, FaqPageContent, normalizeFaqPageContent } from '../../domain/models/faq-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { FaqPageRepository } from '../../domain/ports/faq-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetFaqPageUseCase {
  constructor(private readonly repository: FaqPageRepository) {}

  execute(): Promise<FaqPage> {
    return this.repository.get();
  }
}

export interface SaveFaqPageInput {
  content: FaqPageContent;
  banner: ImageChange;
}

export interface SaveFaqPageResult {
  page: FaqPage;
  /** The texts were saved but the banner failed: it can be retried. */
  imageError: string | null;
}

/** Publishes the page in one go: first the texts, then the banner if it changed. */
export class SaveFaqPageUseCase {
  constructor(private readonly repository: FaqPageRepository) {}

  async execute({ content, banner }: SaveFaqPageInput): Promise<SaveFaqPageResult> {
    const normalized = normalizeFaqPageContent(content);
    if (banner.kind === 'replace') assertValidSiteImage(banner.file);
    let page = await this.repository.save(normalized);
    let imageError: string | null = null;
    try {
      if (banner.kind === 'replace') page = await this.repository.uploadBanner(banner.file);
      if (banner.kind === 'remove' && page.bannerImageUrl) page = await this.repository.removeBanner();
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      imageError = error.message;
    }
    return { page, imageError };
  }
}

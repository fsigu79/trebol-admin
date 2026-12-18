import { DomainError } from '@shared/domain/domain-error';
import { HowToBuyPage, HowToBuyPageContent, normalizeHowToBuyPageContent } from '../../domain/models/how-to-buy-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { HowToBuyPageRepository } from '../../domain/ports/how-to-buy-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetHowToBuyPageUseCase {
  constructor(private readonly repository: HowToBuyPageRepository) {}

  execute(): Promise<HowToBuyPage> {
    return this.repository.get();
  }
}

export interface SaveHowToBuyPageInput {
  content: HowToBuyPageContent;
  banner: ImageChange;
}

export interface SaveHowToBuyPageResult {
  page: HowToBuyPage;
  /** The texts were saved but the banner failed: it can be retried. */
  imageError: string | null;
}

/** Publishes the page in one go: first the texts, then the banner if it changed. */
export class SaveHowToBuyPageUseCase {
  constructor(private readonly repository: HowToBuyPageRepository) {}

  async execute({ content, banner }: SaveHowToBuyPageInput): Promise<SaveHowToBuyPageResult> {
    const normalized = normalizeHowToBuyPageContent(content);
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

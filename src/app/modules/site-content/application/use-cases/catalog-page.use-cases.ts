import { DomainError } from '@shared/domain/domain-error';
import { CatalogPage, CatalogPageContent, normalizeCatalogPageContent } from '../../domain/models/catalog-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { CatalogPageRepository } from '../../domain/ports/catalog-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetCatalogPageUseCase {
  constructor(private readonly repository: CatalogPageRepository) {}

  execute(): Promise<CatalogPage> {
    return this.repository.get();
  }
}

export interface SaveCatalogPageInput {
  content: CatalogPageContent;
  banner: ImageChange;
}

export interface SaveCatalogPageResult {
  page: CatalogPage;
  /** The texts were saved but the banner failed: it can be retried. */
  imageError: string | null;
}

/** Publishes the page in one go: first the texts, then the banner if it changed. */
export class SaveCatalogPageUseCase {
  constructor(private readonly repository: CatalogPageRepository) {}

  async execute({ content, banner }: SaveCatalogPageInput): Promise<SaveCatalogPageResult> {
    const normalized = normalizeCatalogPageContent(content);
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

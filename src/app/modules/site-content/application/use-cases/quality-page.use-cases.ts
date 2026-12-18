import { DomainError } from '@shared/domain/domain-error';
import {
  QUALITY_IMAGE_SLOTS,
  QualityImageSlot,
  QualityPage,
  QualityPageContent,
  normalizeQualityPageContent,
} from '../../domain/models/quality-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { QualityPageRepository } from '../../domain/ports/quality-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetQualityPageUseCase {
  constructor(private readonly repository: QualityPageRepository) {}

  execute(): Promise<QualityPage> {
    return this.repository.get();
  }
}

export interface SaveQualityPageInput {
  content: QualityPageContent;
  images: Record<QualityImageSlot, ImageChange>;
}

export interface SaveQualityPageResult {
  page: QualityPage;
  /** The texts were saved but some images failed: they can be retried. */
  imageErrors: string[];
}

const SLOT_LABELS: Record<QualityImageSlot, string> = {
  banner: 'Banner',
  'daily-control': 'Daily control photo',
  traceability: 'Traceability photo',
};

/** Publishes the page in one go: first the texts, then each changed image. */
export class SaveQualityPageUseCase {
  constructor(private readonly repository: QualityPageRepository) {}

  async execute({ content, images }: SaveQualityPageInput): Promise<SaveQualityPageResult> {
    const normalized = normalizeQualityPageContent(content);
    for (const change of Object.values(images)) {
      if (change.kind === 'replace') assertValidSiteImage(change.file);
    }
    let page = await this.repository.save(normalized);
    const imageErrors: string[] = [];
    for (const slot of QUALITY_IMAGE_SLOTS) {
      const change = images[slot];
      try {
        if (change.kind === 'replace') page = await this.repository.uploadImage(slot, change.file);
        if (change.kind === 'remove' && page.images[slot]) page = await this.repository.removeImage(slot);
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        imageErrors.push(`${SLOT_LABELS[slot]}: ${error.message}`);
      }
    }
    return { page, imageErrors };
  }
}

import { DomainError } from '@shared/domain/domain-error';
import {
  HowToBuyContent,
  HowToBuySection,
  normalizeHowToBuyContent,
} from '../../domain/models/how-to-buy-section';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { HowToBuySectionRepository } from '../../domain/ports/how-to-buy-section.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetHowToBuySectionUseCase {
  constructor(private readonly repository: HowToBuySectionRepository) {}

  execute(): Promise<HowToBuySection> {
    return this.repository.get();
  }
}

export interface SaveHowToBuySectionInput {
  content: HowToBuyContent;
  image: ImageChange;
}

export interface SaveHowToBuySectionResult {
  section: HowToBuySection;
  /** The content was saved but the image failed: the image can be retried. */
  imageError?: DomainError;
}

/** Publishes the section in one go: the content (with the list) and then the image (if it changed). */
export class SaveHowToBuySectionUseCase {
  constructor(private readonly repository: HowToBuySectionRepository) {}

  async execute({ content, image }: SaveHowToBuySectionInput): Promise<SaveHowToBuySectionResult> {
    const normalized = normalizeHowToBuyContent(content);
    if (image.kind === 'replace') assertValidSiteImage(image.file);

    const section = await this.repository.save(normalized);
    try {
      if (image.kind === 'replace') return { section: await this.repository.uploadImage(image.file) };
      if (image.kind === 'remove' && section.imageUrl) return { section: await this.repository.removeImage() };
      return { section };
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return { section, imageError: error };
    }
  }
}

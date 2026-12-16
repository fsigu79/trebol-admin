import { DomainError } from '@shared/domain/domain-error';
import { OriginContent, OriginSection, normalizeOriginContent } from '../../domain/models/origin-section';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { OriginSectionRepository } from '../../domain/ports/origin-section.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetOriginSectionUseCase {
  constructor(private readonly repository: OriginSectionRepository) {}

  execute(): Promise<OriginSection> {
    return this.repository.get();
  }
}

export interface SaveOriginSectionInput {
  content: OriginContent;
  image: ImageChange;
}

export interface SaveOriginSectionResult {
  section: OriginSection;
  /** The text was saved but the image failed: the image can be retried. */
  imageError?: DomainError;
}

/** Publishes the section in one go: the content and then the image (if it changed). */
export class SaveOriginSectionUseCase {
  constructor(private readonly repository: OriginSectionRepository) {}

  async execute({ content, image }: SaveOriginSectionInput): Promise<SaveOriginSectionResult> {
    const normalized = normalizeOriginContent(content);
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

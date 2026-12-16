import { DomainError } from '@shared/domain/domain-error';
import {
  CertificationsContent,
  CertificationsSection,
  normalizeCertificationsContent,
} from '../../domain/models/certifications-section';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { CertificationsSectionRepository } from '../../domain/ports/certifications-section.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetCertificationsSectionUseCase {
  constructor(private readonly repository: CertificationsSectionRepository) {}

  execute(): Promise<CertificationsSection> {
    return this.repository.get();
  }
}

export interface SaveCertificationsSectionInput {
  content: CertificationsContent;
  image: ImageChange;
}

export interface SaveCertificationsSectionResult {
  section: CertificationsSection;
  /** The content was saved but the image failed: the image can be retried. */
  imageError?: DomainError;
}

/** Publishes the section in one go: the content (with the list) and then the image (if it changed). */
export class SaveCertificationsSectionUseCase {
  constructor(private readonly repository: CertificationsSectionRepository) {}

  async execute({ content, image }: SaveCertificationsSectionInput): Promise<SaveCertificationsSectionResult> {
    const normalized = normalizeCertificationsContent(content);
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

import { DomainError } from '@shared/domain/domain-error';
import { FARM_IMAGE_SLOTS, FarmImageSlot, FarmPage, FarmPageContent, normalizeFarmPageContent } from '../../domain/models/farm-page';
import { assertValidSiteImage } from '../../domain/models/site-rules';
import { FarmPageRepository } from '../../domain/ports/farm-page.repository';
import { ImageChange } from './hero-slides.use-cases';

export class GetFarmPageUseCase {
  constructor(private readonly repository: FarmPageRepository) {}

  execute(): Promise<FarmPage> {
    return this.repository.get();
  }
}

export interface SaveFarmPageInput {
  content: FarmPageContent;
  images: Record<FarmImageSlot, ImageChange>;
  /** One per video, in the same order as content.videos.items. */
  thumbnails: ImageChange[];
}

export interface SaveFarmPageResult {
  page: FarmPage;
  /** The texts were saved but some images failed: they can be retried. */
  imageErrors: string[];
}

const SLOT_LABELS: Record<FarmImageSlot, string> = {
  banner: 'Banner',
  'story-main': 'Story main photo',
  'story-detail': 'Story detail photo',
  difference: '"What makes us different" image',
};

/** Publishes the page in one go: first the texts (so new videos get their id), then each changed image. */
export class SaveFarmPageUseCase {
  constructor(private readonly repository: FarmPageRepository) {}

  async execute({ content, images, thumbnails }: SaveFarmPageInput): Promise<SaveFarmPageResult> {
    const normalized = normalizeFarmPageContent(content);
    for (const change of [...Object.values(images), ...thumbnails]) {
      if (change.kind === 'replace') assertValidSiteImage(change.file);
    }

    let page = await this.repository.save(normalized);
    const imageErrors: string[] = [];
    const attempt = async (label: string, run: () => Promise<FarmPage>) => {
      try {
        page = await run();
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        imageErrors.push(`${label}: ${error.message}`);
      }
    };

    for (const slot of FARM_IMAGE_SLOTS) {
      const change = images[slot];
      if (change.kind === 'replace') await attempt(SLOT_LABELS[slot], () => this.repository.uploadImage(slot, change.file));
      if (change.kind === 'remove' && page.images[slot]) {
        await attempt(SLOT_LABELS[slot], () => this.repository.removeImage(slot));
      }
    }
    // The backend returns the videos in the order they were sent: the index identifies each one.
    const videos = page.videos.items;
    for (const [i, change] of thumbnails.entries()) {
      const video = videos[i];
      if (!video) continue;
      const label = `Thumbnail of "${video.title}"`;
      if (change.kind === 'replace') await attempt(label, () => this.repository.uploadThumbnail(video.id, change.file));
      if (change.kind === 'remove' && video.thumbnailUrl) await attempt(label, () => this.repository.removeThumbnail(video.id));
    }
    return { page, imageErrors };
  }
}

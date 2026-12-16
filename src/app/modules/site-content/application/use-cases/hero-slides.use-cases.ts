import { DomainError } from '@shared/domain/domain-error';
import {
  HeroSlide,
  HeroSlideContent,
  ImageFile,
  MAX_HERO_SLIDES,
  assertValidHeroImage,
  canAddSlide,
  moveSlide,
  normalizeHeroSlideContent,
} from '../../domain/models/hero-slide';
import { HeroSlideRepository } from '../../domain/ports/hero-slide.repository';

export class ListHeroSlidesUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(): Promise<HeroSlide[]> {
    return this.repository.list();
  }
}

export class GetHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(id: string): Promise<HeroSlide> {
    return this.repository.get(id);
  }
}

/** What to do with the image on save: keep, replace or remove it. */
export type ImageChange =
  | { kind: 'keep' }
  | { kind: 'replace'; file: Blob & ImageFile }
  | { kind: 'remove' };

export interface SaveHeroSlideInput {
  /** No id = new slide (added at the end of the carousel). */
  id?: string;
  content: HeroSlideContent;
  image: ImageChange;
  /** For a new slide: how many there are, to respect the maximum. */
  currentCount?: number;
}

export interface SaveHeroSlideResult {
  slide: HeroSlide;
  /** Texts saved but the image failed: the slide already exists and the image can be retried. */
  imageError?: DomainError;
}

/**
 * Publishes a slide in one go: texts and buttons, and then the image (if it changed).
 * Validates everything before calling the backend, so an invalid file doesn't leave a half-saved slide.
 */
export class SaveHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  async execute({ id, content, image, currentCount = 0 }: SaveHeroSlideInput): Promise<SaveHeroSlideResult> {
    const normalized = normalizeHeroSlideContent(content);
    if (image.kind === 'replace') assertValidHeroImage(image.file);
    if (!id && !canAddSlide(currentCount)) {
      throw new DomainError(`The hero allows up to ${MAX_HERO_SLIDES} slides`, 'HERO_SLIDES_LIMIT');
    }

    const slide = id
      ? await this.repository.update(id, normalized)
      : await this.repository.create(normalized);

    try {
      if (image.kind === 'replace') return { slide: await this.repository.uploadImage(slide.id, image.file) };
      if (image.kind === 'remove' && slide.imageUrl) return { slide: await this.repository.removeImage(slide.id) };
      return { slide };
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return { slide, imageError: error };
    }
  }
}

/** Activates or deactivates a slide from the list, without touching the rest. */
export class SetHeroSlideActiveUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(slide: HeroSlide, isActive: boolean): Promise<HeroSlide> {
    const { title, text, primaryCta, secondaryCta } = slide;
    return this.repository.update(slide.id, { title, text, primaryCta, secondaryCta, isActive });
  }
}

export class DeleteHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(id: string): Promise<void> {
    return this.repository.remove(id);
  }
}

/** Moves a slide from position `from` to `to` within the current list. */
export class MoveHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(slides: readonly HeroSlide[], from: number, to: number): Promise<HeroSlide[]> {
    return this.repository.reorder(moveSlide(slides.map((s) => s.id), from, to));
  }
}

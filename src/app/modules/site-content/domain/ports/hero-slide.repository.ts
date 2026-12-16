import { HeroSlide, HeroSlideContent } from '../models/hero-slide';

/** Port to where the hero slides live (backend /site/home/hero). */
export abstract class HeroSlideRepository {
  /** All of them, active and inactive, in order. */
  abstract list(): Promise<HeroSlide[]>;
  abstract get(id: string): Promise<HeroSlide>;
  abstract create(content: HeroSlideContent): Promise<HeroSlide>;
  abstract update(id: string, content: HeroSlideContent): Promise<HeroSlide>;
  abstract remove(id: string): Promise<void>;
  /** Ids of all slides, first to last. Returns the list already sorted. */
  abstract reorder(ids: string[]): Promise<HeroSlide[]>;
  /** `image` is a browser File/Blob. */
  abstract uploadImage(id: string, image: Blob): Promise<HeroSlide>;
  abstract removeImage(id: string): Promise<HeroSlide>;
}

import { HeroSlide, HeroSlideContent } from '../models/hero-slide';

/** Puerto hacia donde viven los slides del hero (backend /site/home/hero). */
export abstract class HeroSlideRepository {
  /** Todos, activos e inactivos, en orden. */
  abstract list(): Promise<HeroSlide[]>;
  abstract get(id: string): Promise<HeroSlide>;
  abstract create(content: HeroSlideContent): Promise<HeroSlide>;
  abstract update(id: string, content: HeroSlideContent): Promise<HeroSlide>;
  abstract remove(id: string): Promise<void>;
  /** Ids de todos los slides, del primero al último. Devuelve la lista ya ordenada. */
  abstract reorder(ids: string[]): Promise<HeroSlide[]>;
  /** `image` es un File/Blob del navegador. */
  abstract uploadImage(id: string, image: Blob): Promise<HeroSlide>;
  abstract removeImage(id: string): Promise<HeroSlide>;
}

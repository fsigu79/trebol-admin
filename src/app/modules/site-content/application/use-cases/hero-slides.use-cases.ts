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

/** Qué hacer con la imagen al guardar: dejarla, reemplazarla o quitarla. */
export type ImageChange =
  | { kind: 'keep' }
  | { kind: 'replace'; file: Blob & ImageFile }
  | { kind: 'remove' };

export interface SaveHeroSlideInput {
  /** Sin id = slide nuevo (se agrega al final del carrusel). */
  id?: string;
  content: HeroSlideContent;
  image: ImageChange;
  /** Para un slide nuevo: cuántos hay, para respetar el máximo. */
  currentCount?: number;
}

export interface SaveHeroSlideResult {
  slide: HeroSlide;
  /** Textos guardados pero la imagen falló: el slide ya existe y se puede reintentar la imagen. */
  imageError?: DomainError;
}

/**
 * Publica un slide de una vez: textos y botones, y luego la imagen (si cambió).
 * Valida todo antes de llamar al backend, para no dejar un slide a medias por un archivo inválido.
 */
export class SaveHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  async execute({ id, content, image, currentCount = 0 }: SaveHeroSlideInput): Promise<SaveHeroSlideResult> {
    const normalized = normalizeHeroSlideContent(content);
    if (image.kind === 'replace') assertValidHeroImage(image.file);
    if (!id && !canAddSlide(currentCount)) {
      throw new DomainError(`El hero admite hasta ${MAX_HERO_SLIDES} slides`, 'HERO_SLIDES_LIMIT');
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

/** Activa o desactiva un slide desde la lista, sin tocar el resto. */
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

/** Mueve un slide de posición `from` a `to` dentro de la lista actual. */
export class MoveHeroSlideUseCase {
  constructor(private readonly repository: HeroSlideRepository) {}

  execute(slides: readonly HeroSlide[], from: number, to: number): Promise<HeroSlide[]> {
    return this.repository.reorder(moveSlide(slides.map((s) => s.id), from, to));
  }
}

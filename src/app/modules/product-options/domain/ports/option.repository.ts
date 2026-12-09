import { BoxType, BoxTypeInput, Color, ColorInput, OptionBase, StemLength, StemLengthInput } from '../models/product-option';

/** Puerto hacia un catálogo de opciones (backend /colors, /stem-lengths, /box-types). */
export abstract class OptionRepository<T extends OptionBase, I> {
  /** Todas, en el orden del catálogo. */
  abstract list(): Promise<T[]>;
  abstract create(input: I): Promise<T>;
  abstract update(id: string, input: I): Promise<T>;
  abstract setActive(id: string, isActive: boolean): Promise<T>;
  abstract remove(id: string): Promise<void>;
}

/** Un token de inyección por catálogo. */
export abstract class ColorRepository extends OptionRepository<Color, ColorInput> {}
export abstract class StemLengthRepository extends OptionRepository<StemLength, StemLengthInput> {}
export abstract class BoxTypeRepository extends OptionRepository<BoxType, BoxTypeInput> {}

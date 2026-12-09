import {
  BOX_TYPE_SPEC,
  BoxType,
  BoxTypeInput,
  COLOR_SPEC,
  Color,
  ColorInput,
  OptionBase,
  OptionSpec,
  STEM_LENGTH_SPEC,
  StemLength,
  StemLengthInput,
  assertCanDeleteOption,
} from '../../domain/models/product-option';
import {
  BoxTypeRepository,
  ColorRepository,
  OptionRepository,
  StemLengthRepository,
} from '../../domain/ports/option.repository';

/**
 * Casos de uso de un catálogo de opciones: listar, crear, editar, activar/desactivar y borrar.
 * Los tres catálogos se comportan igual; cada uno aporta sus reglas (`spec`).
 */
export class OptionCatalogUseCase<T extends OptionBase, I> {
  constructor(
    private readonly repository: OptionRepository<T, I>,
    readonly spec: OptionSpec<T, I>,
  ) {}

  list(): Promise<T[]> {
    return this.repository.list();
  }

  async create(input: I): Promise<T> {
    return this.repository.create(this.spec.normalize(input));
  }

  async update(option: T, input: I): Promise<T> {
    return this.repository.update(option.id, this.spec.normalize(input));
  }

  setActive(option: T, isActive: boolean): Promise<T> {
    return this.repository.setActive(option.id, isActive);
  }

  async remove(option: T): Promise<void> {
    assertCanDeleteOption(this.spec, option);
    await this.repository.remove(option.id);
  }
}

export class ColorsUseCase extends OptionCatalogUseCase<Color, ColorInput> {
  constructor(repository: ColorRepository) {
    super(repository, COLOR_SPEC);
  }
}

export class StemLengthsUseCase extends OptionCatalogUseCase<StemLength, StemLengthInput> {
  constructor(repository: StemLengthRepository) {
    super(repository, STEM_LENGTH_SPEC);
  }
}

export class BoxTypesUseCase extends OptionCatalogUseCase<BoxType, BoxTypeInput> {
  constructor(repository: BoxTypeRepository) {
    super(repository, BOX_TYPE_SPEC);
  }
}

/**
 * Public API of the product options module (colors, stem lengths, boxes): the only thing other
 * modules may use from it. The product editor lists the catalogs and links to their pages.
 */
export type { BoxType, Color, StemLength } from './domain/models/product-option';
export {
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from './application/use-cases/option-catalog.use-cases';
export { provideProductOptions } from './infrastructure/product-options.providers';
export { PRODUCT_OPTIONS_URLS } from './presentation/option-kinds';

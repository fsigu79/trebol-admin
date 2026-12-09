/**
 * API pública del módulo de opciones de producto (colores, longitudes, cajas): lo único que otros
 * módulos pueden usar de él. El editor de productos lista los catálogos y enlaza sus páginas.
 */
export type { BoxType, Color, StemLength } from './domain/models/product-option';
export {
  BoxTypesUseCase,
  ColorsUseCase,
  StemLengthsUseCase,
} from './application/use-cases/option-catalog.use-cases';
export { provideProductOptions } from './infrastructure/product-options.providers';
export { PRODUCT_OPTIONS_URLS } from './presentation/option-kinds';

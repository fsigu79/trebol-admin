import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  CheckProductSlugUseCase,
  DeleteProductUseCase,
  GetProductUseCase,
  ListProductsUseCase,
  MoveProductUseCase,
  SaveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
} from '../application/use-cases/products.use-cases';
import { ProductRepository } from '../domain/ports/product.repository';
import { HttpProductRepository } from './adapters/http-product.repository';

const PRODUCT_USE_CASES = [
  ListProductsUseCase,
  GetProductUseCase,
  SaveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
  DeleteProductUseCase,
  MoveProductUseCase,
  CheckProductSlugUseCase,
] as const;

/** Composition root de products: puerto → adaptador, y casos de uso. */
export function provideProducts(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: ProductRepository, useClass: HttpProductRepository },
    ...PRODUCT_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: ProductRepository) => new UseCase(r),
      deps: [ProductRepository],
    })),
  ]);
}

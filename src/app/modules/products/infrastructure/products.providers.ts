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
  SetProductsActiveUseCase,
} from '../application/use-cases/products.use-cases';
import { ProductRepository } from '../domain/ports/product.repository';
import { HttpProductRepository } from './adapters/http-product.repository';

const PRODUCT_USE_CASES = [
  ListProductsUseCase,
  GetProductUseCase,
  SaveProductUseCase,
  SetProductActiveUseCase,
  SetProductBestSellerUseCase,
  SetProductsActiveUseCase,
  DeleteProductUseCase,
  MoveProductUseCase,
  CheckProductSlugUseCase,
] as const;

/** Composition root for products: port → adapter, and use cases. */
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

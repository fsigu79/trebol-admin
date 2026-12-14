import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  DeleteHeroSlideUseCase,
  GetHeroSlideUseCase,
  ListHeroSlidesUseCase,
  MoveHeroSlideUseCase,
  SaveHeroSlideUseCase,
  SetHeroSlideActiveUseCase,
} from '../application/use-cases/hero-slides.use-cases';
import {
  DeleteProductLineUseCase,
  GetProductLineUseCase,
  GetProductLinesHeaderUseCase,
  ListProductLinesUseCase,
  MoveProductLineUseCase,
  SaveProductLineUseCase,
  SaveProductLinesHeaderUseCase,
  SetProductLineActiveUseCase,
} from '../application/use-cases/product-lines.use-cases';
import {
  GetHowToBuySectionUseCase,
  SaveHowToBuySectionUseCase,
} from '../application/use-cases/how-to-buy-section.use-cases';
import {
  GetCertificationsSectionUseCase,
  SaveCertificationsSectionUseCase,
} from '../application/use-cases/certifications-section.use-cases';
import {
  GetOriginSectionUseCase,
  SaveOriginSectionUseCase,
} from '../application/use-cases/origin-section.use-cases';
import {
  GetLegalDocumentUseCase,
  SaveLegalDocumentUseCase,
} from '../application/use-cases/legal-documents.use-cases';
import { LegalDocumentRepository } from '../domain/ports/legal-document.repository';
import { HttpLegalDocumentRepository } from './adapters/http-legal-document.repository';
import { CertificationsSectionRepository } from '../domain/ports/certifications-section.repository';
import { HeroSlideRepository } from '../domain/ports/hero-slide.repository';
import { HowToBuySectionRepository } from '../domain/ports/how-to-buy-section.repository';
import { OriginSectionRepository } from '../domain/ports/origin-section.repository';
import { ProductLineRepository } from '../domain/ports/product-line.repository';
import { HttpHeroSlideRepository } from './adapters/http-hero-slide.repository';
import { HttpCertificationsSectionRepository } from './adapters/http-certifications-section.repository';
import { HttpHowToBuySectionRepository } from './adapters/http-how-to-buy-section.repository';
import { HttpOriginSectionRepository } from './adapters/http-origin-section.repository';
import { HttpProductLineRepository } from './adapters/http-product-line.repository';

/** Casos de uso que solo dependen del repositorio de slides. */
const HERO_SLIDE_USE_CASES = [
  ListHeroSlidesUseCase,
  GetHeroSlideUseCase,
  SaveHeroSlideUseCase,
  SetHeroSlideActiveUseCase,
  DeleteHeroSlideUseCase,
  MoveHeroSlideUseCase,
] as const;

/** Casos de uso que solo dependen del repositorio de product lines. */
const PRODUCT_LINE_USE_CASES = [
  GetProductLinesHeaderUseCase,
  SaveProductLinesHeaderUseCase,
  ListProductLinesUseCase,
  GetProductLineUseCase,
  SaveProductLineUseCase,
  SetProductLineActiveUseCase,
  DeleteProductLineUseCase,
  MoveProductLineUseCase,
] as const;

/** Casos de uso que solo dependen del repositorio de "Our Origin". */
const ORIGIN_SECTION_USE_CASES = [GetOriginSectionUseCase, SaveOriginSectionUseCase] as const;

/** Casos de uso que solo dependen del repositorio de certificaciones. */
const CERTIFICATIONS_SECTION_USE_CASES = [GetCertificationsSectionUseCase, SaveCertificationsSectionUseCase] as const;

/** Casos de uso que solo dependen del repositorio de "How to buy". */
const HOW_TO_BUY_SECTION_USE_CASES = [GetHowToBuySectionUseCase, SaveHowToBuySectionUseCase] as const;

/** Casos de uso que solo dependen del repositorio de documentos legales. */
const LEGAL_DOCUMENT_USE_CASES = [GetLegalDocumentUseCase, SaveLegalDocumentUseCase] as const;

/** Composition root de site-content: puerto → adaptador, y casos de uso. */
export function provideSiteContent(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: HeroSlideRepository, useClass: HttpHeroSlideRepository },
    ...HERO_SLIDE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: HeroSlideRepository) => new UseCase(r),
      deps: [HeroSlideRepository],
    })),
    { provide: ProductLineRepository, useClass: HttpProductLineRepository },
    ...PRODUCT_LINE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: ProductLineRepository) => new UseCase(r),
      deps: [ProductLineRepository],
    })),
    { provide: OriginSectionRepository, useClass: HttpOriginSectionRepository },
    ...ORIGIN_SECTION_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: OriginSectionRepository) => new UseCase(r),
      deps: [OriginSectionRepository],
    })),
    { provide: CertificationsSectionRepository, useClass: HttpCertificationsSectionRepository },
    ...CERTIFICATIONS_SECTION_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: CertificationsSectionRepository) => new UseCase(r),
      deps: [CertificationsSectionRepository],
    })),
    { provide: HowToBuySectionRepository, useClass: HttpHowToBuySectionRepository },
    ...HOW_TO_BUY_SECTION_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: HowToBuySectionRepository) => new UseCase(r),
      deps: [HowToBuySectionRepository],
    })),
    { provide: LegalDocumentRepository, useClass: HttpLegalDocumentRepository },
    ...LEGAL_DOCUMENT_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: LegalDocumentRepository) => new UseCase(r),
      deps: [LegalDocumentRepository],
    })),
  ]);
}

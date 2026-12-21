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
import { GetContactPageUseCase, SaveContactPageUseCase } from '../application/use-cases/contact-page.use-cases';
import { ContactPageRepository } from '../domain/ports/contact-page.repository';
import { HttpContactPageRepository } from './adapters/http-contact-page.repository';
import { GetFarmPageUseCase, SaveFarmPageUseCase } from '../application/use-cases/farm-page.use-cases';
import { FarmPageRepository } from '../domain/ports/farm-page.repository';
import { HttpFarmPageRepository } from './adapters/http-farm-page.repository';
import { GetQualityPageUseCase, SaveQualityPageUseCase } from '../application/use-cases/quality-page.use-cases';
import { QualityPageRepository } from '../domain/ports/quality-page.repository';
import { HttpQualityPageRepository } from './adapters/http-quality-page.repository';
import { GetHowToBuyPageUseCase, SaveHowToBuyPageUseCase } from '../application/use-cases/how-to-buy-page.use-cases';
import { HowToBuyPageRepository } from '../domain/ports/how-to-buy-page.repository';
import { HttpHowToBuyPageRepository } from './adapters/http-how-to-buy-page.repository';
import { GetCatalogPageUseCase, SaveCatalogPageUseCase } from '../application/use-cases/catalog-page.use-cases';
import { CatalogPageRepository } from '../domain/ports/catalog-page.repository';
import { HttpCatalogPageRepository } from './adapters/http-catalog-page.repository';
import { GetFaqPageUseCase, SaveFaqPageUseCase } from '../application/use-cases/faq-page.use-cases';
import { FaqPageRepository } from '../domain/ports/faq-page.repository';
import { HttpFaqPageRepository } from './adapters/http-faq-page.repository';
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

/** Use cases that only depend on the slides repository. */
const HERO_SLIDE_USE_CASES = [
  ListHeroSlidesUseCase,
  GetHeroSlideUseCase,
  SaveHeroSlideUseCase,
  SetHeroSlideActiveUseCase,
  DeleteHeroSlideUseCase,
  MoveHeroSlideUseCase,
] as const;

/** Use cases that only depend on the product lines repository. */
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

/** Use cases that only depend on the "Our Origin" repository. */
const ORIGIN_SECTION_USE_CASES = [GetOriginSectionUseCase, SaveOriginSectionUseCase] as const;

/** Use cases that only depend on the certifications repository. */
const CERTIFICATIONS_SECTION_USE_CASES = [GetCertificationsSectionUseCase, SaveCertificationsSectionUseCase] as const;

/** Use cases that only depend on the "How to buy" repository. */
const HOW_TO_BUY_SECTION_USE_CASES = [GetHowToBuySectionUseCase, SaveHowToBuySectionUseCase] as const;

/** Use cases that only depend on the "Contact Us" repository. */
const CONTACT_PAGE_USE_CASES = [GetContactPageUseCase, SaveContactPageUseCase] as const;

/** Use cases that only depend on the "Our Farm" repository. */
const FARM_PAGE_USE_CASES = [GetFarmPageUseCase, SaveFarmPageUseCase] as const;

/** Use cases that only depend on the Quality repository. */
const QUALITY_PAGE_USE_CASES = [GetQualityPageUseCase, SaveQualityPageUseCase] as const;

/** Use cases that only depend on the "How to Buy" page repository. */
const HOW_TO_BUY_PAGE_USE_CASES = [GetHowToBuyPageUseCase, SaveHowToBuyPageUseCase] as const;

/** Use cases that only depend on the catalog banner repository. */
const CATALOG_PAGE_USE_CASES = [GetCatalogPageUseCase, SaveCatalogPageUseCase] as const;

/** Use cases that only depend on the FAQ page repository. */
const FAQ_PAGE_USE_CASES = [GetFaqPageUseCase, SaveFaqPageUseCase] as const;

/** Use cases that only depend on the legal documents repository. */
const LEGAL_DOCUMENT_USE_CASES = [GetLegalDocumentUseCase, SaveLegalDocumentUseCase] as const;

/** site-content composition root: port → adapter, and use cases. */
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
    { provide: ContactPageRepository, useClass: HttpContactPageRepository },
    ...CONTACT_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: ContactPageRepository) => new UseCase(r),
      deps: [ContactPageRepository],
    })),
    { provide: FarmPageRepository, useClass: HttpFarmPageRepository },
    ...FARM_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: FarmPageRepository) => new UseCase(r),
      deps: [FarmPageRepository],
    })),
    { provide: QualityPageRepository, useClass: HttpQualityPageRepository },
    ...QUALITY_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: QualityPageRepository) => new UseCase(r),
      deps: [QualityPageRepository],
    })),
    { provide: HowToBuyPageRepository, useClass: HttpHowToBuyPageRepository },
    ...HOW_TO_BUY_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: HowToBuyPageRepository) => new UseCase(r),
      deps: [HowToBuyPageRepository],
    })),
    { provide: CatalogPageRepository, useClass: HttpCatalogPageRepository },
    ...CATALOG_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: CatalogPageRepository) => new UseCase(r),
      deps: [CatalogPageRepository],
    })),
    { provide: FaqPageRepository, useClass: HttpFaqPageRepository },
    ...FAQ_PAGE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: FaqPageRepository) => new UseCase(r),
      deps: [FaqPageRepository],
    })),
    { provide: LegalDocumentRepository, useClass: HttpLegalDocumentRepository },
    ...LEGAL_DOCUMENT_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: LegalDocumentRepository) => new UseCase(r),
      deps: [LegalDocumentRepository],
    })),
  ]);
}

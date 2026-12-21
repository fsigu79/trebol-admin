import { CatalogPage, CatalogPageContent } from '../models/catalog-page';

/** Port to where the catalog banner lives (backend /site/catalog). */
export abstract class CatalogPageRepository {
  abstract get(): Promise<CatalogPage>;
  abstract save(content: CatalogPageContent): Promise<CatalogPage>;
  abstract uploadBanner(image: Blob): Promise<CatalogPage>;
  abstract removeBanner(): Promise<CatalogPage>;
}

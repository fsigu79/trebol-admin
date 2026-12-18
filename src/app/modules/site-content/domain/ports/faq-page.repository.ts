import { FaqPage, FaqPageContent } from '../models/faq-page';

/** Port to where the "FAQ" page lives (backend /site/faq). */
export abstract class FaqPageRepository {
  abstract get(): Promise<FaqPage>;
  abstract save(content: FaqPageContent): Promise<FaqPage>;
  abstract uploadBanner(image: Blob): Promise<FaqPage>;
  abstract removeBanner(): Promise<FaqPage>;
}

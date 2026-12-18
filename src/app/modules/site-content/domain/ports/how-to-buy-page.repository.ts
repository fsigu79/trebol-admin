import { HowToBuyPage, HowToBuyPageContent } from '../models/how-to-buy-page';

/** Port to where the "How to Buy" page lives (backend /site/how-to-buy). */
export abstract class HowToBuyPageRepository {
  abstract get(): Promise<HowToBuyPage>;
  abstract save(content: HowToBuyPageContent): Promise<HowToBuyPage>;
  abstract uploadBanner(image: Blob): Promise<HowToBuyPage>;
  abstract removeBanner(): Promise<HowToBuyPage>;
}

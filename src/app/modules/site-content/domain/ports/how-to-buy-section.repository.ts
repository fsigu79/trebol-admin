import { HowToBuyContent, HowToBuySection } from '../models/how-to-buy-section';

/** Port to where the "How to buy" section lives (backend /site/home/how-to-buy). */
export abstract class HowToBuySectionRepository {
  abstract get(): Promise<HowToBuySection>;
  abstract save(content: HowToBuyContent): Promise<HowToBuySection>;
  abstract uploadImage(image: Blob): Promise<HowToBuySection>;
  abstract removeImage(): Promise<HowToBuySection>;
}

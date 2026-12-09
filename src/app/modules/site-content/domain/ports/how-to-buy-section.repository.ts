import { HowToBuyContent, HowToBuySection } from '../models/how-to-buy-section';

/** Puerto hacia donde vive la sección "How to buy" (backend /site/home/how-to-buy). */
export abstract class HowToBuySectionRepository {
  abstract get(): Promise<HowToBuySection>;
  abstract save(content: HowToBuyContent): Promise<HowToBuySection>;
  abstract uploadImage(image: Blob): Promise<HowToBuySection>;
  abstract removeImage(): Promise<HowToBuySection>;
}

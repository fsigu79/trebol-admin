import { FarmImageSlot, FarmPage, FarmPageContent } from '../models/farm-page';

/** Port to where the "Our Farm" page lives (backend /site/farm). */
export abstract class FarmPageRepository {
  abstract get(): Promise<FarmPage>;
  /** Videos come back in the same order, the new ones with their id. */
  abstract save(content: FarmPageContent): Promise<FarmPage>;
  abstract uploadImage(slot: FarmImageSlot, image: Blob): Promise<FarmPage>;
  abstract removeImage(slot: FarmImageSlot): Promise<FarmPage>;
  abstract uploadThumbnail(videoId: string, image: Blob): Promise<FarmPage>;
  abstract removeThumbnail(videoId: string): Promise<FarmPage>;
}

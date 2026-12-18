import { QualityImageSlot, QualityPage, QualityPageContent } from '../models/quality-page';

/** Port to where the "Our Quality Standards" page lives (backend /site/quality). */
export abstract class QualityPageRepository {
  abstract get(): Promise<QualityPage>;
  abstract save(content: QualityPageContent): Promise<QualityPage>;
  abstract uploadImage(slot: QualityImageSlot, image: Blob): Promise<QualityPage>;
  abstract removeImage(slot: QualityImageSlot): Promise<QualityPage>;
}

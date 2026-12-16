import { OriginContent, OriginSection } from '../models/origin-section';

/** Port to where "Our Origin" lives (backend /site/home/origin). */
export abstract class OriginSectionRepository {
  abstract get(): Promise<OriginSection>;
  abstract save(content: OriginContent): Promise<OriginSection>;
  abstract uploadImage(image: Blob): Promise<OriginSection>;
  abstract removeImage(): Promise<OriginSection>;
}

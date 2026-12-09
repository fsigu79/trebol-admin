import { OriginContent, OriginSection } from '../models/origin-section';

/** Puerto hacia donde vive "Our Origin" (backend /site/home/origin). */
export abstract class OriginSectionRepository {
  abstract get(): Promise<OriginSection>;
  abstract save(content: OriginContent): Promise<OriginSection>;
  abstract uploadImage(image: Blob): Promise<OriginSection>;
  abstract removeImage(): Promise<OriginSection>;
}

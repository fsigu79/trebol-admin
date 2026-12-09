import { CertificationsContent, CertificationsSection } from '../models/certifications-section';

/** Puerto hacia donde vive la sección de certificaciones (backend /site/home/certifications). */
export abstract class CertificationsSectionRepository {
  abstract get(): Promise<CertificationsSection>;
  abstract save(content: CertificationsContent): Promise<CertificationsSection>;
  abstract uploadImage(image: Blob): Promise<CertificationsSection>;
  abstract removeImage(): Promise<CertificationsSection>;
}

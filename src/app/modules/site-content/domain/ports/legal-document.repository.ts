import { LegalDocument, LegalDocumentContent, LegalDocumentKind } from '../models/legal-document';

/** Port to where the legal documents live (backend /site/legal/:kind). */
export abstract class LegalDocumentRepository {
  abstract get(kind: LegalDocumentKind): Promise<LegalDocument>;
  abstract save(kind: LegalDocumentKind, content: LegalDocumentContent): Promise<LegalDocument>;
}

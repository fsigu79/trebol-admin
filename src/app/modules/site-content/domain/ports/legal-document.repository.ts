import { LegalDocument, LegalDocumentContent, LegalDocumentKind } from '../models/legal-document';

/** Puerto hacia donde viven los documentos legales (backend /site/legal/:kind). */
export abstract class LegalDocumentRepository {
  abstract get(kind: LegalDocumentKind): Promise<LegalDocument>;
  abstract save(kind: LegalDocumentKind, content: LegalDocumentContent): Promise<LegalDocument>;
}

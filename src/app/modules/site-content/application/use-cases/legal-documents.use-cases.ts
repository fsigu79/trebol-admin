import {
  LegalDocument,
  LegalDocumentContent,
  LegalDocumentKind,
  normalizeLegalContent,
} from '../../domain/models/legal-document';
import { LegalDocumentRepository } from '../../domain/ports/legal-document.repository';

export class GetLegalDocumentUseCase {
  constructor(private readonly repository: LegalDocumentRepository) {}

  execute(kind: LegalDocumentKind): Promise<LegalDocument> {
    return this.repository.get(kind);
  }
}

/** Publica el documento completo (banner, fecha y secciones en orden). */
export class SaveLegalDocumentUseCase {
  constructor(private readonly repository: LegalDocumentRepository) {}

  execute(kind: LegalDocumentKind, content: LegalDocumentContent): Promise<LegalDocument> {
    return this.repository.save(kind, normalizeLegalContent(content));
  }
}

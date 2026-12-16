import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { LegalDocument, LegalDocumentContent, LegalDocumentKind } from '../../domain/models/legal-document';
import { LegalDocumentRepository } from '../../domain/ports/legal-document.repository';

/** Backend response (dates as ISO strings). */
interface LegalDocumentDto extends LegalDocumentContent {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/legal/{kind}. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpLegalDocumentRepository extends LegalDocumentRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/legal`;

  override async get(kind: LegalDocumentKind): Promise<LegalDocument> {
    return toDocument(
      await this.call(this.http.get<LegalDocumentDto>(`${this.base}/${kind}`), "Couldn't load the document."),
    );
  }

  override async save(kind: LegalDocumentKind, content: LegalDocumentContent): Promise<LegalDocument> {
    return toDocument(
      await this.call(
        this.http.put<LegalDocumentDto>(`${this.base}/${kind}`, content),
        "Couldn't save the changes.",
      ),
    );
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function toDocument(dto: LegalDocumentDto): LegalDocument {
  return {
    title: dto.title,
    subtitle: dto.subtitle,
    lastUpdated: dto.lastUpdated,
    sections: dto.sections.map((s) => ({ title: s.title, body: s.body })),
    updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null,
  };
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { ContactPage, ContactPageContent } from '../../domain/models/contact-page';
import { ContactPageRepository } from '../../domain/ports/contact-page.repository';

/** Backend response (dates as ISO strings). */
interface ContactPageDto extends Omit<ContactPage, 'updatedAt'> {
  updatedAt: string | null;
}

/** HTTP adapter: {apiUrl}/site/contact. Maps HTTP errors to DomainError. */
@Injectable()
export class HttpContactPageRepository extends ContactPageRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/site/contact`;

  override async get(): Promise<ContactPage> {
    return toPage(await this.call(this.http.get<ContactPageDto>(this.base), "Couldn't load the page."));
  }

  override async save(content: ContactPageContent): Promise<ContactPage> {
    // A new person goes without an id (the backend assigns it).
    const body = {
      ...content,
      team: {
        ...content.team,
        people: content.team.people.map(({ id, ...person }) => (id ? { id, ...person } : person)),
      },
    };
    return toPage(await this.call(this.http.put<ContactPageDto>(this.base, body), "Couldn't save the changes."));
  }

  override async uploadBannerImage(image: Blob): Promise<ContactPage> {
    return toPage(
      await this.call(this.http.post<ContactPageDto>(`${this.base}/banner-image`, form(image)), "Couldn't upload the banner image."),
    );
  }

  override async removeBannerImage(): Promise<ContactPage> {
    return toPage(
      await this.call(this.http.delete<ContactPageDto>(`${this.base}/banner-image`), "Couldn't remove the banner image."),
    );
  }

  override async uploadPhoto(personId: string, image: Blob): Promise<ContactPage> {
    const url = `${this.base}/team/${encodeURIComponent(personId)}/photo`;
    return toPage(await this.call(this.http.post<ContactPageDto>(url, form(image)), "Couldn't upload the photo."));
  }

  override async removePhoto(personId: string): Promise<ContactPage> {
    const url = `${this.base}/team/${encodeURIComponent(personId)}/photo`;
    return toPage(await this.call(this.http.delete<ContactPageDto>(url), "Couldn't remove the photo."));
  }

  private async call<T>(request: Observable<T>, fallback: string): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      throw toDomainError(error, fallback);
    }
  }
}

function form(image: Blob): FormData {
  const body = new FormData();
  body.append('image', image);
  return body;
}

function toPage(dto: ContactPageDto): ContactPage {
  return {
    banner: { title: dto.banner.title, subtitle: dto.banner.subtitle, imageUrl: dto.banner.imageUrl },
    team: {
      title: dto.team.title,
      subtitle: dto.team.subtitle,
      people: dto.team.people.map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        whatsapp: p.whatsapp,
        email: p.email,
        photoUrl: p.photoUrl,
      })),
    },
    hours: { label: dto.hours.label, text: dto.hours.text },
    updatedAt: dto.updatedAt ? new Date(dto.updatedAt) : null,
  };
}

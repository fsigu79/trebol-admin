import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { Profile, ProfileChanges } from '../../domain/models/profile';
import { ProfileRepository } from '../../domain/ports/profile.repository';

/** User as the backend sends it (dates as ISO strings). */
interface ProfileDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  lastLoginAt: string | null;
  createdAt?: string | null;
  roles: { id: string; code: string; name: string }[];
}

async function call<T>(request: Observable<T>, fallback: string): Promise<T> {
  try {
    return await firstValueFrom(request, { defaultValue: undefined as T });
  } catch (error) {
    throw toDomainError(error, fallback);
  }
}

const toProfile = (dto: ProfileDto): Profile => ({
  id: dto.id,
  email: dto.email,
  firstName: dto.firstName,
  lastName: dto.lastName,
  phone: dto.phone,
  lastLoginAt: dto.lastLoginAt ? new Date(dto.lastLoginAt) : null,
  createdAt: dto.createdAt ? new Date(dto.createdAt) : null,
  roles: dto.roles.map(({ id, code, name }) => ({ id, code, name })),
});

/** HTTP adapter: {apiUrl}/profile. */
@Injectable()
export class HttpProfileRepository extends ProfileRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/profile`;

  override async get(): Promise<Profile> {
    return toProfile(await call(this.http.get<ProfileDto>(this.base), "Couldn't load your profile."));
  }

  override async update(changes: ProfileChanges): Promise<Profile> {
    return toProfile(await call(this.http.patch<ProfileDto>(this.base, changes), "Couldn't save your profile."));
  }

  override async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await call(
      this.http.put<void>(`${this.base}/password`, { currentPassword, newPassword }),
      "Couldn't change your password.",
    );
  }
}

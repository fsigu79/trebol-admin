import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { toDomainError } from '@shared/infrastructure/http-error';
import { AdminUser, Permission, Role, UserPage, UserQuery } from '../../domain/models/access';
import {
  NewUserInput,
  RoleInput,
  RoleRepository,
  UserChanges,
  UserRepository,
} from '../../domain/ports/access.repository';

/** Usuario como lo envía el backend (fechas como texto ISO). */
interface UserDto extends Omit<AdminUser, 'lastLoginAt'> {
  lastLoginAt: string | null;
}

async function call<T>(request: Observable<T>, fallback: string): Promise<T> {
  try {
    return await firstValueFrom(request, { defaultValue: undefined as T });
  } catch (error) {
    throw toDomainError(error, fallback);
  }
}

const toRole = ({ id, code, name, description, isSystem, permissions, userCount }: Role): Role => ({
  id,
  code,
  name,
  description,
  isSystem,
  permissions,
  userCount,
});

const toUser = (dto: UserDto): AdminUser => ({
  id: dto.id,
  email: dto.email,
  firstName: dto.firstName,
  lastName: dto.lastName,
  phone: dto.phone,
  isActive: dto.isActive,
  lastLoginAt: dto.lastLoginAt ? new Date(dto.lastLoginAt) : null,
  roles: dto.roles.map(({ id, code, name }) => ({ id, code, name })),
});

/** Adaptador HTTP: {apiUrl}/roles y {apiUrl}/permissions. */
@Injectable()
export class HttpRoleRepository extends RoleRepository {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_BASE_URL);
  private readonly base = `${this.api}/roles`;

  override listPermissions(): Promise<Permission[]> {
    return call(this.http.get<Permission[]>(`${this.api}/permissions`), 'No se pudo cargar el catálogo de permisos.');
  }

  override async list(): Promise<Role[]> {
    return (await call(this.http.get<Role[]>(this.base), 'No se pudieron cargar los roles.')).map(toRole);
  }

  override async get(id: string): Promise<Role> {
    return toRole(await call(this.http.get<Role>(`${this.base}/${id}`), 'No se pudo cargar el rol.'));
  }

  override async create(input: RoleInput): Promise<Role> {
    return toRole(await call(this.http.post<Role>(this.base, input), 'No se pudo crear el rol.'));
  }

  override async update(id: string, changes: { name: string; description: string | null }): Promise<Role> {
    return toRole(await call(this.http.patch<Role>(`${this.base}/${id}`, changes), 'No se pudo guardar el rol.'));
  }

  override async setPermissions(id: string, permissions: string[]): Promise<Role> {
    return toRole(
      await call(this.http.put<Role>(`${this.base}/${id}/permissions`, { permissions }), 'No se pudieron guardar los permisos.'),
    );
  }

  override async remove(id: string): Promise<void> {
    await call(this.http.delete<void>(`${this.base}/${id}`), 'No se pudo eliminar el rol.');
  }
}

/** Adaptador HTTP: {apiUrl}/users. */
@Injectable()
export class HttpUserRepository extends UserRepository {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/users`;

  override async list({ page, limit, search, isActive }: UserQuery): Promise<UserPage> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (search) params = params.set('search', search);
    if (isActive !== undefined) params = params.set('isActive', isActive);
    const dto = await call(
      this.http.get<{ items: UserDto[]; total: number; page: number; limit: number }>(this.base, { params }),
      'No se pudieron cargar los usuarios.',
    );
    return { ...dto, items: dto.items.map(toUser) };
  }

  override async create(input: NewUserInput): Promise<AdminUser> {
    return toUser(await call(this.http.post<UserDto>(this.base, input), 'No se pudo crear el usuario.'));
  }

  override async update(id: string, changes: UserChanges): Promise<AdminUser> {
    return toUser(await call(this.http.patch<UserDto>(`${this.base}/${id}`, changes), 'No se pudo guardar el usuario.'));
  }

  override async setRoles(id: string, roleIds: string[]): Promise<AdminUser> {
    return toUser(
      await call(this.http.put<UserDto>(`${this.base}/${id}/roles`, { roleIds }), 'No se pudieron guardar los roles.'),
    );
  }

  override async resetPassword(id: string, password: string): Promise<void> {
    await call(this.http.put<void>(`${this.base}/${id}/password`, { password }), 'No se pudo cambiar la contraseña.');
  }

  override async remove(id: string): Promise<void> {
    await call(this.http.delete<void>(`${this.base}/${id}`), 'No se pudo eliminar el usuario.');
  }
}

import { DomainError } from '@shared/domain/domain-error';
import {
  AdminUser,
  UserPage,
  UserQuery,
  assertValidPassword,
  normalizeEmail,
  sameSet,
} from '../../domain/models/access';
import { UserRepository } from '../../domain/ports/access.repository';

export interface UserForm {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  isActive: boolean;
  roleIds: string[];
  /** Only on create. */
  password?: string;
}

export class ListUsersUseCase {
  constructor(private readonly repository: UserRepository) {}

  execute(query: UserQuery): Promise<UserPage> {
    return this.repository.list({ ...query, search: query.search?.trim() || undefined });
  }
}

/** Creates the user, or saves only what changed (details and roles go through separate routes). */
export class SaveUserUseCase {
  constructor(private readonly repository: UserRepository) {}

  async execute(form: UserForm, current?: AdminUser): Promise<AdminUser> {
    const email = normalizeEmail(form.email);
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const phone = form.phone.trim() || null;
    if (!firstName || !lastName) throw new DomainError('Enter first and last name.', 'USER_NAME_REQUIRED');
    const roleIds = [...new Set(form.roleIds)];

    if (!current) {
      assertValidPassword(form.password ?? '');
      return this.repository.create({
        email,
        password: form.password!,
        firstName,
        lastName,
        phone,
        isActive: form.isActive,
        roleIds,
      });
    }
    let saved = current;
    const changes = {
      ...(email !== current.email && { email }),
      ...(firstName !== current.firstName && { firstName }),
      ...(lastName !== current.lastName && { lastName }),
      ...(phone !== current.phone && { phone }),
      ...(form.isActive !== current.isActive && { isActive: form.isActive }),
    };
    if (Object.keys(changes).length > 0) saved = await this.repository.update(current.id, changes);
    if (!sameSet(roleIds, current.roles.map((r) => r.id))) {
      saved = await this.repository.setRoles(current.id, roleIds);
    }
    return saved;
  }
}

export class SetUserActiveUseCase {
  constructor(private readonly repository: UserRepository) {}

  execute(user: AdminUser, isActive: boolean): Promise<AdminUser> {
    return this.repository.update(user.id, { isActive });
  }
}

export class ResetUserPasswordUseCase {
  constructor(private readonly repository: UserRepository) {}

  async execute(user: AdminUser, password: string): Promise<void> {
    assertValidPassword(password);
    await this.repository.resetPassword(user.id, password);
  }
}

export class DeleteUserUseCase {
  constructor(private readonly repository: UserRepository) {}

  execute(user: AdminUser): Promise<void> {
    return this.repository.remove(user.id);
  }
}

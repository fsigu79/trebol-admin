import { DomainError } from '@shared/domain/domain-error';
import {
  Permission,
  Role,
  SUPER_ADMIN_ROLE,
  assertValidRoleCode,
  normalizeRoleCode,
  sameSet,
} from '../../domain/models/access';
import { RoleRepository } from '../../domain/ports/access.repository';

export interface RoleForm {
  code: string;
  name: string;
  description: string;
  permissions: string[];
}

export class ListRolesUseCase {
  constructor(private readonly repository: RoleRepository) {}

  execute(): Promise<Role[]> {
    return this.repository.list();
  }
}

export class ListPermissionsUseCase {
  constructor(private readonly repository: RoleRepository) {}

  execute(): Promise<Permission[]> {
    return this.repository.listPermissions();
  }
}

export class GetRoleUseCase {
  constructor(private readonly repository: RoleRepository) {}

  execute(id: string): Promise<Role> {
    return this.repository.get(id);
  }
}

/** Crea el rol, o guarda solo lo que cambió (datos y permisos van por rutas distintas). */
export class SaveRoleUseCase {
  constructor(private readonly repository: RoleRepository) {}

  async execute(form: RoleForm, current?: Role): Promise<Role> {
    const name = form.name.trim();
    const description = form.description.trim() || null;
    if (name.length < 2) throw new DomainError('El nombre necesita al menos 2 caracteres.', 'ROLE_INVALID_NAME');
    const permissions = [...new Set(form.permissions)];

    if (!current) {
      const code = normalizeRoleCode(form.code);
      assertValidRoleCode(code);
      return this.repository.create({ code, name, description, permissions });
    }
    let saved = current;
    if (name !== current.name || description !== current.description) {
      saved = await this.repository.update(current.id, { name, description });
    }
    if (current.code !== SUPER_ADMIN_ROLE && !sameSet(permissions, current.permissions)) {
      saved = await this.repository.setPermissions(current.id, permissions);
    }
    return saved;
  }
}

export class DeleteRoleUseCase {
  constructor(private readonly repository: RoleRepository) {}

  async execute(role: Role): Promise<void> {
    if (role.isSystem) throw new DomainError('Los roles del sistema no se pueden eliminar.', 'ROLE_SYSTEM');
    if (role.userCount > 0) {
      throw new DomainError(
        `Este rol lo tienen ${role.userCount} usuario(s): quítaselo antes de eliminarlo.`,
        'ROLE_IN_USE',
      );
    }
    await this.repository.remove(role.id);
  }
}

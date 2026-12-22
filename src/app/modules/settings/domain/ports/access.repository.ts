import { AdminUser, PermissionSection, Role, UserPage, UserQuery } from '../models/access';

export interface RoleInput {
  code: string;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface NewUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  roleIds: string[];
}

export interface UserChanges {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  isActive?: boolean;
}

/** Port to the roles and permissions backend (/roles, /permissions). */
export abstract class RoleRepository {
  abstract listPermissions(): Promise<PermissionSection[]>;
  abstract list(): Promise<Role[]>;
  abstract get(id: string): Promise<Role>;
  abstract create(input: RoleInput): Promise<Role>;
  abstract update(id: string, changes: { name: string; description: string | null }): Promise<Role>;
  abstract setPermissions(id: string, permissions: string[]): Promise<Role>;
  abstract remove(id: string): Promise<void>;
}

/** Port to the users backend (/users). */
export abstract class UserRepository {
  abstract list(query: UserQuery): Promise<UserPage>;
  abstract create(input: NewUserInput): Promise<AdminUser>;
  abstract update(id: string, changes: UserChanges): Promise<AdminUser>;
  abstract setRoles(id: string, roleIds: string[]): Promise<AdminUser>;
  abstract resetPassword(id: string, password: string): Promise<void>;
  abstract remove(id: string): Promise<void>;
}

import { DomainError } from '@shared/domain/domain-error';

/** The full-access role: its permissions can't be edited and only another SUPER_ADMIN can assign it. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
export const PASSWORD_MIN_LENGTH = 8;
export const ROLE_LIMITS = { code: 50, name: 100, description: 500 } as const;

export interface Permission {
  code: string;
  module: string;
  description: string;
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  userCount: number;
}

export interface RoleRef {
  id: string;
  code: string;
  name: string;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  roles: RoleRef[];
}

export interface UserPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

export interface UserQuery {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
}

/** Whoever is using the panel, with what the scope rule needs. */
export interface Grantor {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
}

// ---- Permissions grouped by module, for the role editor matrix ----

const MODULE_LABELS: Record<string, string> = {
  users: 'Users',
  roles: 'Roles',
  permissions: 'Permissions',
  products: 'Products',
  categories: 'Categories',
  'product-options': 'Product options',
  'quote-requests': 'Requests',
  'site-content': 'Website',
};
const MODULE_ORDER = Object.keys(MODULE_LABELS);

export interface PermissionGroup {
  module: string;
  label: string;
  permissions: Permission[];
}

export function groupPermissions(permissions: readonly Permission[]): PermissionGroup[] {
  const groups = new Map<string, Permission[]>();
  for (const permission of permissions) {
    groups.set(permission.module, [...(groups.get(permission.module) ?? []), permission]);
  }
  const rank = (module: string) => {
    const index = MODULE_ORDER.indexOf(module);
    return index === -1 ? MODULE_ORDER.length : index;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([module, list]) => ({ module, label: MODULE_LABELS[module] ?? module, permissions: list }));
}

// ---- Scope rule (the same one the backend enforces; here it only guides the screen) ----

export function isSuperAdmin(grantor: Pick<Grantor, 'roles'>): boolean {
  return grantor.roles.includes(SUPER_ADMIN_ROLE);
}

/** Only someone who has a permission can grant (or revoke) it. */
export function canGrant(grantor: Grantor, permission: string): boolean {
  return isSuperAdmin(grantor) || grantor.permissions.includes(permission);
}

/** Someone with all of a role's permissions can assign, remove or edit it (SUPER_ADMIN: only another SUPER_ADMIN). */
export function canManageRole(grantor: Grantor, role: Pick<Role, 'code' | 'permissions'>): boolean {
  if (isSuperAdmin(grantor)) return true;
  return role.code !== SUPER_ADMIN_ROLE && role.permissions.every((p) => grantor.permissions.includes(p));
}

/** Someone with scope over all of a user's roles can edit, deactivate or delete them. */
export function canManageUser(grantor: Grantor, user: AdminUser, roles: readonly Role[]): boolean {
  if (isSuperAdmin(grantor)) return true;
  return user.roles.every((ref) => {
    const role = roles.find((r) => r.id === ref.id);
    return role ? canManageRole(grantor, role) : ref.code !== SUPER_ADMIN_ROLE;
  });
}

// ---- Validation before sending ----

const ROLE_CODE = /^[A-Z][A-Z0-9_]{1,49}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "sales manager" → "SALES_MANAGER". */
export function normalizeRoleCode(code: string): string {
  return code.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export function assertValidRoleCode(code: string): void {
  if (!ROLE_CODE.test(code)) {
    throw new DomainError(
      'The code is uppercase, starts with a letter and only contains letters, numbers and _ (e.g. SALES_MANAGER).',
      'ROLE_INVALID_CODE',
    );
  }
}

export function assertValidPassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new DomainError(`The password needs at least ${PASSWORD_MIN_LENGTH} characters.`, 'USER_WEAK_PASSWORD');
  }
}

export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL.test(normalized)) throw new DomainError('The email is not valid.', 'USER_INVALID_EMAIL');
  return normalized;
}

export function fullName(user: Pick<AdminUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

/** Whether two lists hold the same items (to send only when needed). */
export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

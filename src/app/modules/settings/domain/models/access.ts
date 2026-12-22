import { DomainError } from '@shared/domain/domain-error';

/** The full-access role: its permissions can't be edited and only another SUPER_ADMIN can assign it. */
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
export const PASSWORD_MIN_LENGTH = 8;
export const ROLE_LIMITS = { code: 50, name: 100, description: 500 } as const;

// ---- Permission catalog: a matrix of sections → modules (rows) → actions (columns) ----

export type PermissionAction = 'access' | 'create' | 'update' | 'delete' | 'special';

/** Columns of the role editor matrix, in order. */
export const PERMISSION_COLUMNS: readonly { action: PermissionAction; label: string }[] = [
  { action: 'access', label: 'Access' },
  { action: 'create', label: 'Create' },
  { action: 'update', label: 'Edit' },
  { action: 'delete', label: 'Delete' },
  { action: 'special', label: 'Special' },
];

export interface Permission {
  code: string;
  action: PermissionAction;
  description: string;
  /** Short name of a special permission (e.g. "Assign roles"). */
  label?: string;
}

/** A row of the matrix: one screen of the panel. */
export interface PermissionModule {
  code: string;
  label: string;
  permissions: Permission[];
}

/** A collapsible group of rows: Catalog, Sales, Website, Settings. */
export interface PermissionSection {
  code: string;
  label: string;
  modules: PermissionModule[];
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

// ---- Matrix helpers ----

export function permissionsOf(module: PermissionModule, action: PermissionAction): Permission[] {
  return module.permissions.filter((p) => p.action === action);
}

export function allPermissions(sections: readonly PermissionSection[]): Permission[] {
  return sections.flatMap((s) => s.modules.flatMap((m) => m.permissions));
}

/**
 * Applies a switch change to a row, keeping it coherent: any other action needs Access
 * (without it the screen can't be opened), so turning one on also turns Access on, and turning
 * Access off turns the rest of the row off. `canToggle` limits it to what you may change.
 */
export function toggleInModule(
  selected: ReadonlySet<string>,
  module: PermissionModule,
  code: string,
  checked: boolean,
  canToggle: (code: string) => boolean,
): Set<string> {
  const next = new Set(selected);
  const permission = module.permissions.find((p) => p.code === code);
  if (!permission || !canToggle(code)) return next;
  const access = permissionsOf(module, 'access')[0];
  if (checked) {
    next.add(code);
    if (access && permission !== access && canToggle(access.code)) next.add(access.code);
  } else {
    next.delete(code);
    if (permission === access) {
      for (const other of module.permissions) if (canToggle(other.code)) next.delete(other.code);
    }
  }
  return next;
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

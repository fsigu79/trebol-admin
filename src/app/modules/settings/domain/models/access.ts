import { DomainError } from '@shared/domain/domain-error';

/** El rol con acceso total: sus permisos no se editan y solo otro SUPER_ADMIN lo asigna. */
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

/** Quien usa el panel, con lo que necesita la regla de alcance. */
export interface Grantor {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
}

// ---- Permisos agrupados por módulo, para la matriz del editor de roles ----

const MODULE_LABELS: Record<string, string> = {
  users: 'Usuarios',
  roles: 'Roles',
  permissions: 'Permisos',
  products: 'Productos',
  categories: 'Categorías',
  'product-options': 'Opciones de producto',
  'quote-requests': 'Solicitudes',
  'site-content': 'Página web',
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

// ---- Regla de alcance (la misma que aplica el backend; aquí solo guía la pantalla) ----

export function isSuperAdmin(grantor: Pick<Grantor, 'roles'>): boolean {
  return grantor.roles.includes(SUPER_ADMIN_ROLE);
}

/** Puede otorgar (o quitar) un permiso solo quien lo tiene. */
export function canGrant(grantor: Grantor, permission: string): boolean {
  return isSuperAdmin(grantor) || grantor.permissions.includes(permission);
}

/** Puede asignar o quitar un rol, o editarlo, quien tiene todos sus permisos (SUPER_ADMIN: solo otro SUPER_ADMIN). */
export function canManageRole(grantor: Grantor, role: Pick<Role, 'code' | 'permissions'>): boolean {
  if (isSuperAdmin(grantor)) return true;
  return role.code !== SUPER_ADMIN_ROLE && role.permissions.every((p) => grantor.permissions.includes(p));
}

/** Puede editar, desactivar o borrar a un usuario quien tiene alcance sobre todos sus roles. */
export function canManageUser(grantor: Grantor, user: AdminUser, roles: readonly Role[]): boolean {
  if (isSuperAdmin(grantor)) return true;
  return user.roles.every((ref) => {
    const role = roles.find((r) => r.id === ref.id);
    return role ? canManageRole(grantor, role) : ref.code !== SUPER_ADMIN_ROLE;
  });
}

// ---- Validaciones antes de enviar ----

const ROLE_CODE = /^[A-Z][A-Z0-9_]{1,49}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "jefe ventas" → "JEFE_VENTAS". */
export function normalizeRoleCode(code: string): string {
  return code.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export function assertValidRoleCode(code: string): void {
  if (!ROLE_CODE.test(code)) {
    throw new DomainError(
      'El código va en mayúsculas, empieza con letra y solo lleva letras, números y _ (p. ej. JEFE_VENTAS).',
      'ROLE_INVALID_CODE',
    );
  }
}

export function assertValidPassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new DomainError(`La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`, 'USER_WEAK_PASSWORD');
  }
}

export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL.test(normalized)) throw new DomainError('El correo no es válido.', 'USER_INVALID_EMAIL');
  return normalized;
}

export function fullName(user: Pick<AdminUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

/** Lo que cambió entre dos listas (para enviar solo si hace falta). */
export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

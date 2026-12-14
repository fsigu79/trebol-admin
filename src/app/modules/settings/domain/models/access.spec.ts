import { DomainError } from '@shared/domain/domain-error';
import {
  AdminUser,
  Grantor,
  Role,
  assertValidRoleCode,
  canGrant,
  canManageRole,
  canManageUser,
  groupPermissions,
  normalizeRoleCode,
} from './access';

const SUPER: Grantor = { id: 's', roles: ['SUPER_ADMIN'], permissions: [] };
const HR: Grantor = { id: 'h', roles: ['RRHH'], permissions: ['users.read', 'users.update', 'products.read'] };
const role = (id: string, code: string, permissions: string[]): Role => ({
  id, code, name: code, description: null, isSystem: false, permissions, userCount: 0,
});
const user = (roles: Role[]): AdminUser => ({
  id: 'u', email: 'u@x.com', firstName: 'U', lastName: 'X', phone: null, isActive: true, lastLoginAt: null,
  roles: roles.map(({ id, code, name }) => ({ id, code, name })),
});

describe('access (regla de alcance)', () => {
  it('solo se otorga un permiso que uno tiene; SUPER_ADMIN, cualquiera', () => {
    expect(canGrant(HR, 'products.read')).toBe(true);
    expect(canGrant(HR, 'products.delete')).toBe(false);
    expect(canGrant(SUPER, 'products.delete')).toBe(true);
  });

  it('un rol se maneja si uno tiene todos sus permisos; el SUPER_ADMIN solo otro SUPER_ADMIN', () => {
    expect(canManageRole(HR, role('1', 'LECTOR', ['products.read']))).toBe(true);
    expect(canManageRole(HR, role('2', 'CATALOGO', ['products.read', 'products.delete']))).toBe(false);
    expect(canManageRole(HR, role('3', 'SUPER_ADMIN', []))).toBe(false);
    expect(canManageRole(SUPER, role('3', 'SUPER_ADMIN', []))).toBe(true);
  });

  it('a un usuario se lo maneja con alcance sobre todos sus roles', () => {
    const lector = role('1', 'LECTOR', ['products.read']);
    const sa = role('3', 'SUPER_ADMIN', []);
    expect(canManageUser(HR, user([lector]), [lector, sa])).toBe(true);
    expect(canManageUser(HR, user([lector, sa]), [lector, sa])).toBe(false);
    // Si no puede ver los roles, un SUPER_ADMIN igual queda fuera de su alcance.
    expect(canManageUser(HR, user([sa]), [])).toBe(false);
  });
});

describe('access (formularios)', () => {
  it('agrupa por módulo en el orden del menú, con nombre en español', () => {
    const groups = groupPermissions([
      { code: 'site-content.update', module: 'site-content', description: '' },
      { code: 'users.read', module: 'users', description: '' },
      { code: 'users.create', module: 'users', description: '' },
    ]);
    expect(groups.map((g) => [g.label, g.permissions.length])).toEqual([
      ['Usuarios', 2],
      ['Página web', 1],
    ]);
  });

  it('normaliza y valida el código del rol', () => {
    expect(normalizeRoleCode(' jefe de-ventas ')).toBe('JEFE_DE_VENTAS');
    expect(() => assertValidRoleCode('JEFE_VENTAS')).not.toThrow();
    expect(() => assertValidRoleCode('1ROL')).toThrow(DomainError);
  });
});

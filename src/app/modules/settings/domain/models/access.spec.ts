import { DomainError } from '@shared/domain/domain-error';
import {
  AdminUser,
  Grantor,
  Role,
  assertValidRoleCode,
  canGrant,
  canManageRole,
  canManageUser,
  PermissionModule,
  toggleInModule,
  normalizeRoleCode,
} from './access';

const SUPER: Grantor = { id: 's', roles: ['SUPER_ADMIN'], permissions: [] };
const HR: Grantor = { id: 'h', roles: ['HR'], permissions: ['users.read', 'users.update', 'products.read'] };
const role = (id: string, code: string, permissions: string[]): Role => ({
  id, code, name: code, description: null, isSystem: false, permissions, userCount: 0,
});
const user = (roles: Role[]): AdminUser => ({
  id: 'u', email: 'u@x.com', firstName: 'U', lastName: 'X', phone: null, isActive: true, lastLoginAt: null,
  roles: roles.map(({ id, code, name }) => ({ id, code, name })),
});

describe('access (scope rule)', () => {
  it('you can only grant a permission you have; SUPER_ADMIN, any', () => {
    expect(canGrant(HR, 'products.read')).toBe(true);
    expect(canGrant(HR, 'products.delete')).toBe(false);
    expect(canGrant(SUPER, 'products.delete')).toBe(true);
  });

  it('you can manage a role if you have all its permissions; SUPER_ADMIN only by another SUPER_ADMIN', () => {
    expect(canManageRole(HR, role('1', 'READER', ['products.read']))).toBe(true);
    expect(canManageRole(HR, role('2', 'CATALOG', ['products.read', 'products.delete']))).toBe(false);
    expect(canManageRole(HR, role('3', 'SUPER_ADMIN', []))).toBe(false);
    expect(canManageRole(SUPER, role('3', 'SUPER_ADMIN', []))).toBe(true);
  });

  it('you can manage a user with scope over all their roles', () => {
    const reader = role('1', 'READER', ['products.read']);
    const sa = role('3', 'SUPER_ADMIN', []);
    expect(canManageUser(HR, user([reader]), [reader, sa])).toBe(true);
    expect(canManageUser(HR, user([reader, sa]), [reader, sa])).toBe(false);
    // Even if they can't see the roles, a SUPER_ADMIN is still out of their scope.
    expect(canManageUser(HR, user([sa]), [])).toBe(false);
  });
});

describe('access (forms)', () => {
  it('keeps a row coherent: other actions need Access', () => {
    const module: PermissionModule = {
      code: 'users',
      label: 'Users',
      permissions: [
        { code: 'users.read', action: 'access', description: '' },
        { code: 'users.delete', action: 'delete', description: '' },
        { code: 'users.assign-roles', action: 'special', label: 'Assign roles', description: '' },
      ],
    };
    const all = () => true;
    const on = toggleInModule(new Set(['other.read']), module, 'users.delete', true, all);
    expect([...on].sort()).toEqual(['other.read', 'users.delete', 'users.read']);
    const off = toggleInModule(new Set([...on, 'users.assign-roles']), module, 'users.read', false, all);
    expect([...off]).toEqual(['other.read']);
    // What you can't change stays as it was.
    const limited = toggleInModule(new Set(['users.read', 'users.assign-roles']), module, 'users.read', false, (c) => c === 'users.read');
    expect([...limited]).toEqual(['users.assign-roles']);
    expect([...toggleInModule(new Set(), module, 'users.delete', true, (c) => c === 'users.delete')]).toEqual(['users.delete']);
  });

  it('normalizes and validates the role code', () => {
    expect(normalizeRoleCode(' head of-sales ')).toBe('HEAD_OF_SALES');
    expect(() => assertValidRoleCode('SALES_MANAGER')).not.toThrow();
    expect(() => assertValidRoleCode('1ROLE')).toThrow(DomainError);
  });
});

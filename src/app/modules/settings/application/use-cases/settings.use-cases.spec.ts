import { DomainError } from '@shared/domain/domain-error';
import { AdminUser, Role } from '../../domain/models/access';
import { RoleRepository, UserRepository } from '../../domain/ports/access.repository';
import { DeleteRoleUseCase, SaveRoleUseCase } from './roles.use-cases';
import { ResetUserPasswordUseCase, SaveUserUseCase } from './users.use-cases';

const role: Role = {
  id: 'r1', code: 'SALES', name: 'Sales', description: null, isSystem: false,
  permissions: ['quote-requests.read'], userCount: 0,
};
const user: AdminUser = {
  id: 'u1', email: 'ana@x.com', firstName: 'Ana', lastName: 'Pérez', phone: null, isActive: true,
  lastLoginAt: null, roles: [{ id: 'r1', code: 'SALES', name: 'Sales' }],
};

function roleRepo() {
  return {
    create: vi.fn(async (input) => ({ ...role, ...input, id: 'new' })),
    update: vi.fn(async (_id, changes) => ({ ...role, ...changes })),
    setPermissions: vi.fn(async (_id, permissions) => ({ ...role, permissions })),
    remove: vi.fn(),
  } as unknown as RoleRepository & Record<'create' | 'update' | 'setPermissions' | 'remove', ReturnType<typeof vi.fn>>;
}
function userRepo() {
  return {
    create: vi.fn(async (input) => ({ ...user, ...input })),
    update: vi.fn(async (_id, changes) => ({ ...user, ...changes })),
    setRoles: vi.fn(async () => user),
    resetPassword: vi.fn(),
  } as unknown as UserRepository & Record<'create' | 'update' | 'setRoles' | 'resetPassword', ReturnType<typeof vi.fn>>;
}

describe('SaveRoleUseCase', () => {
  it('on create normalizes the code and sends the permissions without duplicates', async () => {
    const repo = roleRepo();
    await new SaveRoleUseCase(repo).execute({
      code: 'sales manager', name: ' Manager ', description: ' ', permissions: ['a', 'a', 'b'],
    });
    expect(repo.create).toHaveBeenCalledWith({ code: 'SALES_MANAGER', name: 'Manager', description: null, permissions: ['a', 'b'] });
  });

  it('on edit only sends what changed', async () => {
    const repo = roleRepo();
    const save = new SaveRoleUseCase(repo);
    await save.execute({ code: 'SALES', name: 'Sales', description: '', permissions: ['quote-requests.read'] }, role);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setPermissions).not.toHaveBeenCalled();

    await save.execute({ code: 'SALES', name: 'Sales', description: '', permissions: ['quote-requests.update'] }, role);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setPermissions).toHaveBeenCalledWith('r1', ['quote-requests.update']);
  });

  it('never sends permissions for the SUPER_ADMIN role', async () => {
    const repo = roleRepo();
    const sa = { ...role, code: 'SUPER_ADMIN', permissions: [] };
    await new SaveRoleUseCase(repo).execute({ code: 'SUPER_ADMIN', name: 'Sales', description: '', permissions: ['x'] }, sa);
    expect(repo.setPermissions).not.toHaveBeenCalled();
  });
});

describe('DeleteRoleUseCase', () => {
  it('does not delete system roles or roles in use', async () => {
    const repo = roleRepo();
    const remove = new DeleteRoleUseCase(repo);
    await expect(remove.execute({ ...role, isSystem: true })).rejects.toThrow(DomainError);
    await expect(remove.execute({ ...role, userCount: 2 })).rejects.toThrow(/2 user/);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});

describe('SaveUserUseCase', () => {
  it('on create requires an 8+ character password and normalizes the email', async () => {
    const repo = userRepo();
    const save = new SaveUserUseCase(repo);
    const form = { email: ' Ana@X.com ', firstName: 'Ana', lastName: 'Pérez', phone: '', isActive: true, roleIds: ['r1'] };
    await expect(save.execute({ ...form, password: 'short' })).rejects.toThrow(/8 characters/);
    await save.execute({ ...form, password: 'long-password' });
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@x.com', phone: null, roleIds: ['r1'] }));
  });

  it('on edit sends only the changed details, and the roles separately', async () => {
    const repo = userRepo();
    const save = new SaveUserUseCase(repo);
    const base = { email: 'ana@x.com', firstName: 'Ana', lastName: 'Pérez', phone: '', isActive: true, roleIds: ['r1'] };
    await save.execute(base, user);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setRoles).not.toHaveBeenCalled();

    await save.execute({ ...base, phone: '099', roleIds: [] }, user);
    expect(repo.update).toHaveBeenCalledWith('u1', { phone: '099' });
    expect(repo.setRoles).toHaveBeenCalledWith('u1', []);
  });
});

describe('ResetUserPasswordUseCase', () => {
  it('validates the length before calling the backend', async () => {
    const repo = userRepo();
    await expect(new ResetUserPasswordUseCase(repo).execute(user, '123')).rejects.toThrow(DomainError);
    expect(repo.resetPassword).not.toHaveBeenCalled();
  });
});

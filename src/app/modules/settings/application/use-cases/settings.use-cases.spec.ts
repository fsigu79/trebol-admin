import { DomainError } from '@shared/domain/domain-error';
import { AdminUser, Role } from '../../domain/models/access';
import { RoleRepository, UserRepository } from '../../domain/ports/access.repository';
import { DeleteRoleUseCase, SaveRoleUseCase } from './roles.use-cases';
import { ResetUserPasswordUseCase, SaveUserUseCase } from './users.use-cases';

const role: Role = {
  id: 'r1', code: 'VENTAS', name: 'Ventas', description: null, isSystem: false,
  permissions: ['quote-requests.read'], userCount: 0,
};
const user: AdminUser = {
  id: 'u1', email: 'ana@x.com', firstName: 'Ana', lastName: 'Pérez', phone: null, isActive: true,
  lastLoginAt: null, roles: [{ id: 'r1', code: 'VENTAS', name: 'Ventas' }],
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
  it('al crear normaliza el código y envía los permisos sin repetir', async () => {
    const repo = roleRepo();
    await new SaveRoleUseCase(repo).execute({
      code: 'jefe ventas', name: ' Jefe ', description: ' ', permissions: ['a', 'a', 'b'],
    });
    expect(repo.create).toHaveBeenCalledWith({ code: 'JEFE_VENTAS', name: 'Jefe', description: null, permissions: ['a', 'b'] });
  });

  it('al editar solo envía lo que cambió', async () => {
    const repo = roleRepo();
    const save = new SaveRoleUseCase(repo);
    await save.execute({ code: 'VENTAS', name: 'Ventas', description: '', permissions: ['quote-requests.read'] }, role);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setPermissions).not.toHaveBeenCalled();

    await save.execute({ code: 'VENTAS', name: 'Ventas', description: '', permissions: ['quote-requests.update'] }, role);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setPermissions).toHaveBeenCalledWith('r1', ['quote-requests.update']);
  });

  it('nunca envía permisos del rol SUPER_ADMIN', async () => {
    const repo = roleRepo();
    const sa = { ...role, code: 'SUPER_ADMIN', permissions: [] };
    await new SaveRoleUseCase(repo).execute({ code: 'SUPER_ADMIN', name: 'Ventas', description: '', permissions: ['x'] }, sa);
    expect(repo.setPermissions).not.toHaveBeenCalled();
  });
});

describe('DeleteRoleUseCase', () => {
  it('no borra roles del sistema ni en uso', async () => {
    const repo = roleRepo();
    const remove = new DeleteRoleUseCase(repo);
    await expect(remove.execute({ ...role, isSystem: true })).rejects.toThrow(DomainError);
    await expect(remove.execute({ ...role, userCount: 2 })).rejects.toThrow(/2 usuario/);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});

describe('SaveUserUseCase', () => {
  it('al crear exige contraseña de 8+ caracteres y normaliza el correo', async () => {
    const repo = userRepo();
    const save = new SaveUserUseCase(repo);
    const form = { email: ' Ana@X.com ', firstName: 'Ana', lastName: 'Pérez', phone: '', isActive: true, roleIds: ['r1'] };
    await expect(save.execute({ ...form, password: 'corta' })).rejects.toThrow(/8 caracteres/);
    await save.execute({ ...form, password: 'clave-larga' });
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@x.com', phone: null, roleIds: ['r1'] }));
  });

  it('al editar envía solo los datos que cambiaron, y los roles aparte', async () => {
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
  it('valida el largo antes de llamar al backend', async () => {
    const repo = userRepo();
    await expect(new ResetUserPasswordUseCase(repo).execute(user, '123')).rejects.toThrow(DomainError);
    expect(repo.resetPassword).not.toHaveBeenCalled();
  });
});

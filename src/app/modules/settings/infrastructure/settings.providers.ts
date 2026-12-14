import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  SaveRoleUseCase,
} from '../application/use-cases/roles.use-cases';
import {
  DeleteUserUseCase,
  ListUsersUseCase,
  ResetUserPasswordUseCase,
  SaveUserUseCase,
  SetUserActiveUseCase,
} from '../application/use-cases/users.use-cases';
import { RoleRepository, UserRepository } from '../domain/ports/access.repository';
import { HttpRoleRepository, HttpUserRepository } from './adapters/http-access.repositories';

const ROLE_USE_CASES = [
  ListRolesUseCase,
  ListPermissionsUseCase,
  GetRoleUseCase,
  SaveRoleUseCase,
  DeleteRoleUseCase,
] as const;
const USER_USE_CASES = [
  ListUsersUseCase,
  SaveUserUseCase,
  SetUserActiveUseCase,
  ResetUserPasswordUseCase,
  DeleteUserUseCase,
] as const;

/** Composition root de Configuración: usuarios, roles y permisos. */
export function provideSettings(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: RoleRepository, useClass: HttpRoleRepository },
    { provide: UserRepository, useClass: HttpUserRepository },
    ...ROLE_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: RoleRepository) => new UseCase(r),
      deps: [RoleRepository],
    })),
    ...USER_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: UserRepository) => new UseCase(r),
      deps: [UserRepository],
    })),
  ]);
}

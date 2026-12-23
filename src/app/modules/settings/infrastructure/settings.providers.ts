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
import {
  GetMailSettingsUseCase,
  SaveMailRecipientsUseCase,
  SaveSmtpSettingsUseCase,
  SendTestMailUseCase,
} from '../application/use-cases/mail-settings.use-cases';
import { RoleRepository, UserRepository } from '../domain/ports/access.repository';
import { MailSettingsRepository } from '../domain/ports/mail-settings.repository';
import { HttpRoleRepository, HttpUserRepository } from './adapters/http-access.repositories';
import { HttpMailSettingsRepository } from './adapters/http-mail-settings.repository';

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
const MAIL_USE_CASES = [
  GetMailSettingsUseCase,
  SaveSmtpSettingsUseCase,
  SaveMailRecipientsUseCase,
  SendTestMailUseCase,
] as const;

/** Settings composition root: users, roles and permissions, email. */
export function provideSettings(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: RoleRepository, useClass: HttpRoleRepository },
    { provide: UserRepository, useClass: HttpUserRepository },
    { provide: MailSettingsRepository, useClass: HttpMailSettingsRepository },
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
    ...MAIL_USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: MailSettingsRepository) => new UseCase(r),
      deps: [MailSettingsRepository],
    })),
  ]);
}

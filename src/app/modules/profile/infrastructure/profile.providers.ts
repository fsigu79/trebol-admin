import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  ChangePasswordUseCase,
  GetProfileUseCase,
  UpdateProfileUseCase,
} from '../application/use-cases/profile.use-cases';
import { ProfileRepository } from '../domain/ports/profile.repository';
import { HttpProfileRepository } from './adapters/http-profile.repository';

const USE_CASES = [GetProfileUseCase, UpdateProfileUseCase, ChangePasswordUseCase] as const;

/** Profile composition root. */
export function provideProfile(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: ProfileRepository, useClass: HttpProfileRepository },
    ...USE_CASES.map((UseCase) => ({
      provide: UseCase,
      useFactory: (r: ProfileRepository) => new UseCase(r),
      deps: [ProfileRepository],
    })),
  ]);
}

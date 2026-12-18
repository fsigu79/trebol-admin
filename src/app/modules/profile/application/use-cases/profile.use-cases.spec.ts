import { DomainError } from '@shared/domain/domain-error';
import { Profile } from '../../domain/models/profile';
import { ProfileRepository } from '../../domain/ports/profile.repository';
import { ChangePasswordUseCase, UpdateProfileUseCase } from './profile.use-cases';

const profile: Profile = {
  id: 'u1', email: 'ana@x.com', firstName: 'Ana', lastName: 'Pérez', phone: null,
  lastLoginAt: null, createdAt: null, roles: [{ id: 'r1', code: 'SALES', name: 'Sales' }],
};

function repo() {
  return {
    get: vi.fn(async () => profile),
    update: vi.fn(async (changes) => ({ ...profile, ...changes })),
    changePassword: vi.fn(async () => undefined),
  } as unknown as ProfileRepository & Record<'get' | 'update' | 'changePassword', ReturnType<typeof vi.fn>>;
}

describe('UpdateProfileUseCase', () => {
  it('sends only what changed, trimmed, with an empty phone as null', async () => {
    const r = repo();
    await new UpdateProfileUseCase(r).execute({ firstName: ' Ana ', lastName: 'Gómez', phone: ' 0991 ' }, profile);
    expect(r.update).toHaveBeenCalledWith({ lastName: 'Gómez', phone: '0991' });

    r.update.mockClear();
    await new UpdateProfileUseCase(r).execute(
      { firstName: 'Ana', lastName: 'Pérez', phone: '' },
      { ...profile, phone: '0991' },
    );
    expect(r.update).toHaveBeenCalledWith({ phone: null });
  });

  it('does not call the backend when nothing changed', async () => {
    const r = repo();
    const result = await new UpdateProfileUseCase(r).execute({ firstName: 'Ana', lastName: 'Pérez', phone: ' ' }, profile);
    expect(r.update).not.toHaveBeenCalled();
    expect(result).toBe(profile);
  });

  it('requires first and last name', async () => {
    const r = repo();
    await expect(
      new UpdateProfileUseCase(r).execute({ firstName: ' ', lastName: 'Pérez', phone: '' }, profile),
    ).rejects.toBeInstanceOf(DomainError);
    expect(r.update).not.toHaveBeenCalled();
  });
});

describe('ChangePasswordUseCase', () => {
  const ok = { currentPassword: 'old-secret', newPassword: 'new-secret-1', repeatPassword: 'new-secret-1' };

  it('sends the current and new password', async () => {
    const r = repo();
    await new ChangePasswordUseCase(r).execute(ok);
    expect(r.changePassword).toHaveBeenCalledWith('old-secret', 'new-secret-1');
  });

  it.each([
    ['without the current password', { ...ok, currentPassword: '' }, 'PASSWORD_CURRENT_REQUIRED'],
    ['too short', { ...ok, newPassword: 'short', repeatPassword: 'short' }, 'PASSWORD_TOO_SHORT'],
    ['not repeated the same', { ...ok, repeatPassword: 'other-secret' }, 'PASSWORD_MISMATCH'],
    ['equal to the current one', { ...ok, newPassword: 'old-secret', repeatPassword: 'old-secret' }, 'PASSWORD_UNCHANGED'],
  ])('rejects a new password %s', async (_case, form, code) => {
    const r = repo();
    await expect(new ChangePasswordUseCase(r).execute(form)).rejects.toMatchObject({ code });
    expect(r.changePassword).not.toHaveBeenCalled();
  });
});

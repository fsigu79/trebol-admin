import { importProvidersFrom, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession, SessionUser } from '@core/session/current-session';
import {
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListPermissionsUseCase,
  SaveRoleUseCase,
} from '../../../application/use-cases/roles.use-cases';
import { Permission, Role } from '../../../domain/models/access';
import { RoleEditorPage } from './role-editor.page';

const PERMISSIONS: Permission[] = [
  { code: 'products.read', module: 'products', description: 'View products' },
  { code: 'products.delete', module: 'products', description: 'Delete products' },
  { code: 'roles.assign-permissions', module: 'roles', description: 'Assign permissions' },
];
const ROLE: Role = {
  id: 'r1', code: 'READER', name: 'Reader', description: null, isSystem: false, permissions: ['products.read'], userCount: 1,
};

describe('RoleEditorPage', () => {
  async function setup(me: Partial<SessionUser>, role: Role | null) {
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue({} as never);
    const save = vi.fn(async (form: { permissions: string[] }) => ({ ...ROLE, permissions: form.permissions }));
    const user = signal<SessionUser>({
      id: 'me', email: 'me@x.com', firstName: 'Me', lastName: 'X', avatarUrl: null, roles: [], permissions: [], ...me,
    });
    TestBed.configureTestingModule({
      imports: [RoleEditorPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListPermissionsUseCase, useValue: { execute: async () => PERMISSIONS } },
        { provide: GetRoleUseCase, useValue: { execute: async () => role } },
        { provide: SaveRoleUseCase, useValue: { execute: save } },
        { provide: DeleteRoleUseCase, useValue: { execute: vi.fn() } },
        {
          provide: CurrentSession,
          useValue: {
            user,
            hasPermission: (p: string) => user().roles.includes('SUPER_ADMIN') || user().permissions.includes(p),
            refresh: vi.fn(),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(RoleEditorPage);
    if (role) fixture.componentRef.setInput('id', role.id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const box = (code: string) => el.querySelector<HTMLInputElement>(`#permission-${CSS.escape(code)} input`)!;
    return { el, box, save, fixture };
  }

  afterEach(() => vi.restoreAllMocks());

  it('only allows checking the permissions you have', async () => {
    const { box } = await setup(
      { roles: ['EDITOR'], permissions: ['roles.read', 'roles.update', 'roles.assign-permissions', 'products.read'] },
      { ...ROLE, permissions: [] },
    );
    expect(box('products.read').disabled).toBe(false);
    expect(box('roles.assign-permissions').disabled).toBe(false);
    expect(box('products.delete').disabled).toBe(true);
  });

  it('a role with permissions you do not have is read-only', async () => {
    const { el, box } = await setup(
      { roles: ['EDITOR'], permissions: ['roles.read', 'roles.update', 'roles.assign-permissions'] },
      ROLE, // grants products.read, which the editor does not have
    );
    expect(el.textContent).toContain("grants permissions you don't have");
    expect(box('products.read').checked).toBe(true);
    expect(box('products.read').disabled).toBe(true);
    expect(el.querySelector('#role-save')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#role-name')!.disabled).toBe(true);
  });

  it('SUPER_ADMIN saves the checked permissions', async () => {
    const { el, box, save, fixture } = await setup({ roles: ['SUPER_ADMIN'] }, ROLE);
    box('products.delete').click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('#role-save')!.click();
    await fixture.whenStable();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ permissions: expect.arrayContaining(['products.read', 'products.delete']) }),
      ROLE,
    );
  });
});

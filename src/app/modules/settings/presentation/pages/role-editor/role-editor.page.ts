import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { UiFieldComponent } from '@shared/ui/field.component';
import { MaterialModule } from '@shared/ui/material.module';
import {
  DeleteRoleUseCase,
  GetRoleUseCase,
  ListPermissionsUseCase,
  SaveRoleUseCase,
} from '../../../application/use-cases/roles.use-cases';
import {
  Grantor,
  PERMISSION_COLUMNS,
  PermissionAction,
  PermissionModule,
  PermissionSection,
  ROLE_LIMITS,
  Role,
  SUPER_ADMIN_ROLE,
  allPermissions,
  canGrant,
  canManageRole,
  normalizeRoleCode,
  permissionsOf,
  toggleInModule,
} from '../../../domain/models/access';

/**
 * Creates or edits a role: details and the permission matrix (sections → modules × actions). You can
 * only switch the permissions you have yourself (the same rule as the backend), and the SUPER_ADMIN
 * role is read-only. Any action of a row needs its Access, so the switches keep each row coherent.
 */
@Component({
  selector: 'app-role-editor-page',
  imports: [ReactiveFormsModule, MaterialModule, TablerIconsModule, RouterLink, UiCardComponent, UiFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './role-editor.page.html',
})
export class RoleEditorPage {
  /** From the /settings/roles/:id route; without it, a new role. */
  readonly id = input<string>();

  private readonly getRole = inject(GetRoleUseCase);
  private readonly listPermissions = inject(ListPermissionsUseCase);
  private readonly saveRole = inject(SaveRoleUseCase);
  private readonly deleteRole = inject(DeleteRoleUseCase);
  private readonly session = inject(CurrentSession);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly limits = ROLE_LIMITS;
  protected readonly role = signal<Role | null>(null);
  protected readonly columns = PERMISSION_COLUMNS;
  protected readonly sections = signal<PermissionSection[] | null>(null);
  /** Sections whose rows are hidden; all are open at first. */
  protected readonly collapsed = signal<ReadonlySet<string>>(new Set());
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly loadError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    code: ['', [Validators.required, Validators.maxLength(ROLE_LIMITS.code)]],
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(ROLE_LIMITS.name)]],
    description: ['', [Validators.maxLength(ROLE_LIMITS.description)]],
  });

  protected readonly isNew = computed(() => !this.id());
  protected readonly isSuperAdminRole = computed(() => this.role()?.code === SUPER_ADMIN_ROLE);
  private readonly grantor = computed<Grantor>(() => {
    const user = this.session.user();
    return { id: user?.id ?? '', roles: user?.roles ?? [], permissions: user?.permissions ?? [] };
  });
  /** The role grants permissions you don't have: it can be viewed, not changed. */
  protected readonly outOfReach = computed(() => {
    const role = this.role();
    return !!role && !canManageRole(this.grantor(), role);
  });
  protected readonly canEditData = computed(() =>
    this.isNew() ? this.session.hasPermission('roles.create') : this.session.hasPermission('roles.update') && !this.outOfReach(),
  );
  protected readonly canEditPermissions = computed(() =>
    this.isNew()
      ? this.session.hasPermission('roles.create')
      : this.session.hasPermission('roles.assign-permissions') && !this.outOfReach() && !this.isSuperAdminRole(),
  );
  protected readonly canDelete = computed(() => {
    const role = this.role();
    return !!role && this.session.hasPermission('roles.delete') && !role.isSystem && !this.outOfReach();
  });
  protected readonly selectedCount = computed(() => this.selected().size);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  protected async load(id = this.id()): Promise<void> {
    this.loadError.set(null);
    try {
      const [permissions, role] = await Promise.all([
        this.listPermissions.execute(),
        id ? this.getRole.execute(id) : Promise.resolve(null),
      ]);
      this.sections.set(permissions);
      this.role.set(role);
      this.selected.set(
        new Set(role?.code === SUPER_ADMIN_ROLE ? allPermissions(permissions).map((p) => p.code) : (role?.permissions ?? [])),
      );
      this.form.reset({ code: role?.code ?? '', name: role?.name ?? '', description: role?.description ?? '' });
      if (role) this.form.controls.code.disable();
      if (!this.canEditData()) this.form.disable();
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected canToggle(code: string): boolean {
    return this.canEditPermissions() && canGrant(this.grantor(), code);
  }

  protected isChecked(code: string): boolean {
    return this.selected().has(code);
  }

  protected cell(module: PermissionModule, action: PermissionAction) {
    return permissionsOf(module, action);
  }

  protected toggle(module: PermissionModule, code: string, checked: boolean): void {
    this.selected.update((set) => toggleInModule(set, module, code, checked, (c) => this.canToggle(c)));
  }

  protected isCollapsed(section: PermissionSection): boolean {
    return this.collapsed().has(section.code);
  }

  protected toggleSection(section: PermissionSection): void {
    this.collapsed.update((set) => {
      const next = new Set(set);
      if (!next.delete(section.code)) next.add(section.code);
      return next;
    });
  }

  /** "3 / 12": how many of the section's permissions the role has. */
  protected sectionCount(section: PermissionSection): string {
    const codes = section.modules.flatMap((m) => m.permissions.map((p) => p.code));
    return `${codes.filter((c) => this.selected().has(c)).length} / ${codes.length}`;
  }

  protected onCodeBlur(): void {
    const control = this.form.controls.code;
    control.setValue(normalizeRoleCode(control.value));
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      const { code, name, description } = this.form.getRawValue();
      const current = this.role() ?? undefined;
      const saved = await this.saveRole.execute({ code, name, description, permissions: [...this.selected()] }, current);
      // If it's one of your own roles, this session's menu and permissions change.
      if (this.session.user()?.roles.includes(saved.code)) await this.session.refresh();
      this.snackBar.open(current ? 'Role saved' : `Role "${saved.name}" created`, 'OK', { duration: 3000 });
      if (current) {
        this.role.set(saved);
        this.form.markAsPristine();
      } else {
        await this.router.navigate(['/settings/roles', saved.id], { replaceUrl: true });
      }
    } catch (error) {
      this.error.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const role = this.role();
    if (!role || !confirm(`Delete the role "${role.name}"?`)) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.deleteRole.execute(role);
      this.snackBar.open('Role deleted', 'OK', { duration: 3000 });
      await this.router.navigate(['/settings/roles']);
    } catch (error) {
      this.error.set(this.messageOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }
}

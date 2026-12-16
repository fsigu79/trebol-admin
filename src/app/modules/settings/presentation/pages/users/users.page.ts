import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPaginatorComponent } from '@shared/ui/paginator.component';
import { UiPillComponent } from '@shared/ui/pill.component';
import { ListRolesUseCase } from '../../../application/use-cases/roles.use-cases';
import {
  DeleteUserUseCase,
  ListUsersUseCase,
  SetUserActiveUseCase,
} from '../../../application/use-cases/users.use-cases';
import { AdminUser, Grantor, Role, UserPage, canManageUser, fullName } from '../../../domain/models/access';
import { openPasswordDialog } from '../../components/password-dialog/password-dialog';
import { openUserDialog } from '../../components/user-dialog/user-dialog';

type StatusFilter = 'all' | 'active' | 'inactive';

/**
 * Settings › Users: search, create, edit, activate or deactivate, change password and delete.
 * Actions on a user with permissions you don't have are disabled (the backend
 * rejects them too), so nobody can take over an account with more permissions than their own.
 */
@Component({
  selector: 'app-users-page',
  imports: [MaterialModule, TablerIconsModule, DatePipe, UiCardComponent, UiPillComponent, UiPaginatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './users.page.html',
})
export class UsersPage {
  private readonly listUsers = inject(ListUsersUseCase);
  private readonly listRoles = inject(ListRolesUseCase);
  private readonly setUserActive = inject(SetUserActiveUseCase);
  private readonly deleteUser = inject(DeleteUserUseCase);
  private readonly session = inject(CurrentSession);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly fullName = fullName;
  protected readonly page = signal<UserPage | null>(null);
  protected readonly roles = signal<Role[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly status = signal<StatusFilter>('all');
  /** What is typed; `search` updates 300 ms after the last keystroke. */
  protected readonly searchText = signal('');
  private readonly search = signal('');

  protected readonly grantor = computed<Grantor>(() => {
    const user = this.session.user();
    return { id: user?.id ?? '', roles: user?.roles ?? [], permissions: user?.permissions ?? [] };
  });
  protected readonly canCreate = computed(() => this.session.hasPermission('users.create'));
  protected readonly canUpdate = computed(() => this.session.hasPermission('users.update'));
  protected readonly canResetPassword = computed(() => this.session.hasPermission('users.reset-password'));
  protected readonly canDelete = computed(() => this.session.hasPermission('users.delete'));

  constructor() {
    // Roles for the form and the scope rule (if they can't be read, the form doesn't offer them).
    if (this.session.hasPermission('roles.read')) {
      this.listRoles.execute().then((roles) => this.roles.set(roles), () => this.roles.set([]));
    }
    effect(() => {
      const query = {
        page: this.pageIndex() + 1,
        limit: this.pageSize(),
        search: this.search(),
        isActive: this.status() === 'all' ? undefined : this.status() === 'active',
      };
      untracked(() => void this.load(query));
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const text = this.searchText();
      clearTimeout(timer);
      timer = setTimeout(() => {
        this.search.set(text);
        this.pageIndex.set(0);
      }, 300);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected reload(): void {
    void this.load({
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
      search: this.search(),
      isActive: this.status() === 'all' ? undefined : this.status() === 'active',
    });
  }

  private async load(query: Parameters<ListUsersUseCase['execute']>[0]): Promise<void> {
    this.loadError.set(null);
    try {
      this.page.set(await this.listUsers.execute(query));
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected setStatus(value: string): void {
    this.status.set(value as StatusFilter);
    this.pageIndex.set(0);
  }

  protected isSelf(user: AdminUser): boolean {
    return user.id === this.grantor().id;
  }

  /** Scope over the user: you have all the permissions of their roles. */
  protected canManage(user: AdminUser): boolean {
    return canManageUser(this.grantor(), user, this.roles());
  }

  protected async create(): Promise<void> {
    const created = await openUserDialog(this.dialog, this.injector, { roles: this.roles(), grantor: this.grantor() });
    if (!created) return;
    this.notify(`User ${created.email} created`);
    this.reload();
  }

  protected async edit(user: AdminUser): Promise<void> {
    const saved = await openUserDialog(this.dialog, this.injector, { user, roles: this.roles(), grantor: this.grantor() });
    if (!saved) return;
    this.replace(saved);
    if (this.isSelf(saved)) await this.session.refresh();
    this.notify('User saved');
  }

  protected async toggleActive(user: AdminUser, isActive: boolean): Promise<void> {
    this.busy.set(user.id);
    this.errorMessage.set(null);
    try {
      this.replace(await this.setUserActive.execute(user, isActive));
      this.notify(isActive ? `${user.email} activated` : `${user.email} deactivated: their sessions were signed out`);
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      this.page.update((page) => (page ? { ...page, items: [...page.items] } : page)); // reverts the switch
    } finally {
      this.busy.set(null);
    }
  }

  protected async changePassword(user: AdminUser): Promise<void> {
    if (await openPasswordDialog(this.dialog, this.injector, user)) {
      this.notify(`Password for ${user.email} changed; their sessions were signed out`);
    }
  }

  protected async remove(user: AdminUser): Promise<void> {
    if (!confirm(`Delete ${fullName(user)} (${user.email})? This can't be undone.`)) return;
    this.busy.set(user.id);
    this.errorMessage.set(null);
    try {
      await this.deleteUser.execute(user);
      this.notify('User deleted');
      this.reload();
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
    } finally {
      this.busy.set(null);
    }
  }

  private replace(user: AdminUser): void {
    this.page.update((page) => (page ? { ...page, items: page.items.map((u) => (u.id === user.id ? user : u)) } : page));
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3500 });
  }
}

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideSettings } from './infrastructure/settings.providers';

/**
 * Settings (mounted at /settings): users, roles and permissions, email. Each screen requires its read
 * permission; create, edit and delete are validated by the backend (including the actor's scope).
 */
export const SETTINGS_ROUTES: Routes = [
  {
    path: '',
    providers: [provideSettings()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'users' },
      {
        path: 'users',
        canActivate: [permissionGuard('users.read')],
        title: 'Users · Trébol Admin',
        loadComponent: () => import('./presentation/pages/users/users.page').then((m) => m.UsersPage),
      },
      {
        path: 'roles',
        canActivate: [permissionGuard('roles.read')],
        title: 'Roles & permissions · Trébol Admin',
        loadComponent: () => import('./presentation/pages/roles/roles.page').then((m) => m.RolesPage),
      },
      {
        path: 'roles/new',
        canActivate: [permissionGuard('roles.create')],
        title: 'New role · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/role-editor/role-editor.page').then((m) => m.RoleEditorPage),
      },
      {
        path: 'roles/:id',
        canActivate: [permissionGuard('roles.read')],
        title: 'Role · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/role-editor/role-editor.page').then((m) => m.RoleEditorPage),
      },
      {
        path: 'email',
        canActivate: [permissionGuard('mail.read')],
        title: 'Email · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/mail-settings/mail-settings.page').then((m) => m.MailSettingsPage),
      },
    ],
  },
];

import { Routes } from '@angular/router';
import { permissionGuard } from '@core/session/session.guards';
import { provideSettings } from './infrastructure/settings.providers';

/**
 * Configuración (montado en /settings): usuarios, roles y permisos. Cada pantalla exige su permiso
 * de lectura; crear, editar y borrar los valida el backend (también el alcance de quien lo hace).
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
        title: 'Usuarios · Trébol Admin',
        loadComponent: () => import('./presentation/pages/users/users.page').then((m) => m.UsersPage),
      },
      {
        path: 'roles',
        canActivate: [permissionGuard('roles.read')],
        title: 'Roles y permisos · Trébol Admin',
        loadComponent: () => import('./presentation/pages/roles/roles.page').then((m) => m.RolesPage),
      },
      {
        path: 'roles/new',
        canActivate: [permissionGuard('roles.create')],
        title: 'Nuevo rol · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/role-editor/role-editor.page').then((m) => m.RoleEditorPage),
      },
      {
        path: 'roles/:id',
        canActivate: [permissionGuard('roles.read')],
        title: 'Rol · Trébol Admin',
        loadComponent: () =>
          import('./presentation/pages/role-editor/role-editor.page').then((m) => m.RoleEditorPage),
      },
    ],
  },
];

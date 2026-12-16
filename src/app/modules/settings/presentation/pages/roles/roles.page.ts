import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPillComponent } from '@shared/ui/pill.component';
import { ListRolesUseCase } from '../../../application/use-cases/roles.use-cases';
import { Role, SUPER_ADMIN_ROLE } from '../../../domain/models/access';

/** Settings › Roles & permissions: each role with how many permissions it grants and how many users have it. */
@Component({
  selector: 'app-roles-page',
  imports: [MaterialModule, TablerIconsModule, RouterLink, UiCardComponent, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './roles.page.html',
})
export class RolesPage implements OnInit {
  private readonly listRoles = inject(ListRolesUseCase);
  private readonly session = inject(CurrentSession);

  protected readonly superAdmin = SUPER_ADMIN_ROLE;
  protected readonly roles = signal<Role[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.session.hasPermission('roles.create'));

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.roles.set(await this.listRoles.execute());
    } catch (error) {
      this.loadError.set(error instanceof DomainError ? error.message : "Couldn't load the roles.");
    }
  }
}

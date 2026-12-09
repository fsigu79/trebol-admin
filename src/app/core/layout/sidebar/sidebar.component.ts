import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { menuItems } from '@core/navigation/menu-items';
import { NavBadges } from '@core/navigation/nav-badges';
import { findCurrent, flattenNav } from '@core/navigation/nav-index';
import { NavItem } from '@core/navigation/nav-item.model';
import { NavService } from '@core/navigation/nav.service';
import { CurrentSession } from '@core/session/current-session';
import { UiPillComponent } from '@shared/ui/pill.component';

export interface NavSection {
  caption: string;
  items: NavItem[];
}

/** Agrupa el menú en secciones visibles: un título sin enlaces permitidos no se muestra. */
export function navSections(items: readonly NavItem[], canSee: (permission: string) => boolean): NavSection[] {
  const sections: NavSection[] = [];
  const visible = (item: NavItem) => !item.permission || canSee(item.permission);
  for (const item of items) {
    if (item.navCap) {
      sections.push({ caption: visible(item) ? item.navCap : '', items: [] });
    } else if (visible(item) && item.route && sections.length) {
      sections[sections.length - 1].items.push(item);
    }
  }
  return sections.filter((s) => s.caption && s.items.length);
}

/** Menú lateral: marca, secciones con sus enlaces (y contadores) y pie. */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, TablerIconsModule, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full flex-col bg-surface' },
  templateUrl: './sidebar.component.html',
})
export class SidebarComponent {
  /** En móvil el menú flota: muestra el botón de cerrar. */
  readonly showClose = input(false);
  /** Se pidió cerrar (botón o un enlace elegido en móvil). */
  readonly closeNav = output<void>();

  private readonly session = inject(CurrentSession);
  private readonly currentUrl = inject(NavService).currentUrl;
  protected readonly badges = inject(NavBadges).counts;

  private readonly canSee = (permission: string) => this.session.hasPermission(permission);

  protected readonly sections = computed(() => {
    this.session.user(); // recalcular si cambia la sesión
    return navSections(menuItems, this.canSee);
  });

  /** Solo una entrada activa: la ruta más larga que coincide (también en subpáginas, p. ej. /products/123). */
  protected readonly activeRoute = computed(() => {
    this.session.user();
    return findCurrent(flattenNav(menuItems, this.canSee), this.currentUrl() ?? '')?.route ?? null;
  });
}

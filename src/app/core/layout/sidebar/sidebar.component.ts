import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { menuItems } from '@core/navigation/menu-items';
import { NavBadges } from '@core/navigation/nav-badges';
import { findCurrent, flattenNav, normalizeText } from '@core/navigation/nav-index';
import { NavItem } from '@core/navigation/nav-item.model';
import { NavService } from '@core/navigation/nav.service';
import { CurrentSession } from '@core/session/current-session';
import { UiPillComponent } from '@shared/ui/pill.component';

export interface NavSection {
  caption: string;
  items: NavItem[];
}

/**
 * Agrupa el menú en secciones visibles: un título sin enlaces permitidos no se muestra.
 * Una entrada con `children` es un submenú (p. ej. Página web › Home): se muestra si le queda
 * algún hijo visible, y solo con esos hijos.
 */
export function navSections(items: readonly NavItem[], canSee: (permission: string) => boolean): NavSection[] {
  const sections: NavSection[] = [];
  const visible = (item: NavItem) => !item.permission || canSee(item.permission);
  for (const item of items) {
    if (item.navCap) {
      sections.push({ caption: visible(item) ? item.navCap : '', items: [] });
      continue;
    }
    if (!visible(item) || !sections.length) continue;
    if (item.children) {
      const children = item.children.filter((child) => visible(child) && child.route);
      if (children.length) sections[sections.length - 1].items.push({ ...item, children });
    } else if (item.route) {
      sections[sections.length - 1].items.push(item);
    }
  }
  return sections.filter((s) => s.caption && s.items.length);
}

/** Menú lateral: marca, secciones con sus enlaces (y contadores), submenús desplegables y pie. */
@Component({
  selector: 'app-sidebar',
  imports: [NgTemplateOutlet, RouterLink, TablerIconsModule, UiPillComponent],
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

  /** Submenús que el usuario abrió o cerró a mano; los demás se abren solos si contienen la página actual. */
  private readonly toggled = signal<Record<string, boolean>>({});

  protected isOpen(group: NavItem): boolean {
    const key = group.displayName ?? '';
    return this.toggled()[key] ?? this.containsActive(group);
  }

  protected containsActive(group: NavItem): boolean {
    const active = this.activeRoute();
    return !!active && !!group.children?.some((child) => child.route === active);
  }

  protected groupIdOf(group: NavItem): string {
    return `nav-group-${normalizeText(group.displayName ?? '').replace(/[^a-z0-9]+/g, '-')}`;
  }

  protected toggle(group: NavItem): void {
    const key = group.displayName ?? '';
    const open = this.isOpen(group);
    this.toggled.update((state) => ({ ...state, [key]: !open }));
  }
}

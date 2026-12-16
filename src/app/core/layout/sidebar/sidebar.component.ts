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
 * Groups the menu into visible sections: a title with no allowed links is not shown.
 * An entry with `children` is a submenu (e.g. Website › Home): it is shown if it has
 * any visible child left, and only with those children.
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

/** Side menu: brand, sections with their links (and counters), collapsible submenus and footer. */
@Component({
  selector: 'app-sidebar',
  imports: [NgTemplateOutlet, RouterLink, TablerIconsModule, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full flex-col bg-surface' },
  templateUrl: './sidebar.component.html',
})
export class SidebarComponent {
  /** On mobile the menu floats: shows the close button. */
  readonly showClose = input(false);
  /** Close was requested (button, or a link picked on mobile). */
  readonly closeNav = output<void>();

  private readonly session = inject(CurrentSession);
  private readonly currentUrl = inject(NavService).currentUrl;
  protected readonly badges = inject(NavBadges).counts;

  private readonly canSee = (permission: string) => this.session.hasPermission(permission);

  protected readonly sections = computed(() => {
    this.session.user(); // recompute if the session changes
    return navSections(menuItems, this.canSee);
  });

  /** Only one active entry: the longest matching route (also on subpages, e.g. /products/123). */
  protected readonly activeRoute = computed(() => {
    this.session.user();
    return findCurrent(flattenNav(menuItems, this.canSee), this.currentUrl() ?? '')?.route ?? null;
  });

  /** Submenus the user opened or closed by hand; the rest open on their own if they contain the current page. */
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

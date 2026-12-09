import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewEncapsulation,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatAutocompleteSelectedEvent, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { Router, RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';

import { AppSettings } from '@core/config/app-settings';
import { menuItems } from '@core/navigation/menu-items';
import { NavEntry, findCurrent, flattenNav, searchNav } from '@core/navigation/nav-index';
import { NavService } from '@core/navigation/nav.service';
import { PageDetail } from '@core/navigation/page-detail';
import { QUICK_ACTIONS } from '@core/navigation/quick-actions';
import { AppSettingsService } from '@core/services/app-settings.service';
import { CurrentSession } from '@core/session/current-session';
import { environment } from '@env/environment';
import { MaterialModule } from '@shared/ui/material.module';
import { UiPillComponent } from '@shared/ui/pill.component';

/** 'SUPER_ADMIN' → 'Super admin'. */
function roleLabel(role: string): string {
  const text = role.toLowerCase().replace(/[_-]+/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface Crumb {
  label: string;
  /** Sin ruta: no es un enlace (la sección del menú o la página actual). */
  route?: string;
}

/** Barra superior: ruta actual, buscador (Ctrl+K o /), botón "Crear", ver el sitio, tema y menú del usuario. */
@Component({
  selector: 'app-header',
  imports: [TablerIconsModule, MaterialModule, RouterLink, UiPillComponent],
  host: { class: 'sticky top-0 z-20 block' },
  templateUrl: './header.component.html',
  encapsulation: ViewEncapsulation.None,
})
export class HeaderComponent {
  @Input() showToggle = true;
  @Output() toggleMobileNav = new EventEmitter<void>();
  @Output() toggleCollapsed = new EventEmitter<void>();
  @Output() optionsChange = new EventEmitter<AppSettings>();

  private readonly router = inject(Router);
  private readonly currentUrl = inject(NavService).currentUrl;
  private readonly detail = inject(PageDetail).label;
  readonly options = inject(AppSettingsService).getOptions();
  protected readonly session = inject(CurrentSession);
  protected readonly siteUrl = environment.siteUrl;

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly searchTrigger = viewChild(MatAutocompleteTrigger);

  /** Páginas del menú que el usuario puede ver. */
  private readonly pages = computed(() => {
    this.session.user(); // recalcular si cambia la sesión
    return flattenNav(menuItems, (permission) => this.session.hasPermission(permission));
  });

  protected readonly actions = computed(() => {
    this.session.user();
    return QUICK_ACTIONS.filter((a) => !a.permission || this.session.hasPermission(a.permission));
  });

  /** Dónde estoy: sección › página › detalle (p. ej. Catálogo › Productos › Red Mix Box). */
  protected readonly crumbs = computed<Crumb[]>(() => {
    const page = findCurrent(this.pages(), this.currentUrl() ?? '');
    if (!page) return [];
    const detail = this.detail();
    return [
      ...page.trail.map((label) => ({ label })),
      { label: page.label, route: page.route },
      ...(detail ? [{ label: detail }] : []),
    ];
  });

  protected readonly query = signal('');
  protected readonly results = computed<NavEntry[]>(() => {
    const actionEntries: NavEntry[] = this.actions().map((a) => ({
      label: a.label,
      route: a.route,
      icon: a.icon,
      trail: ['Crear'],
      action: true,
    }));
    return searchNav([...this.pages(), ...actionEntries], this.query());
  });

  protected readonly initials = computed(() => {
    const user = this.session.user();
    if (!user) return '?';
    const letters = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.trim();
    return (letters || user.email.charAt(0)).toUpperCase();
  });
  protected readonly role = computed(() => {
    const role = this.session.user()?.roles[0];
    return role ? roleLabel(role) : '';
  });

  protected readonly shortcutHint = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K';

  /** Ctrl+K / ⌘K, o "/" fuera de un campo de texto: enfoca el buscador. */
  @HostListener('document:keydown', ['$event'])
  protected onShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing = !!target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);
    const isCtrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (isCtrlK || (event.key === '/' && !typing)) {
      event.preventDefault();
      this.searchInput()?.nativeElement.focus();
    }
  }

  protected onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.clearSearch();
      this.searchInput()?.nativeElement.blur();
    }
  }

  protected go(event: MatAutocompleteSelectedEvent): void {
    const entry = event.option.value as NavEntry;
    this.clearSearch();
    this.searchInput()?.nativeElement.blur();
    void this.router.navigateByUrl(entry.route);
  }

  /** Lo que muestra el input al elegir una opción: nada (se limpia y se navega). */
  protected readonly displayNothing = () => '';

  protected readonly isDark = signal(this.options.theme === 'dark');

  setTheme(theme: 'light' | 'dark'): void {
    this.options.theme = theme;
    this.isDark.set(theme === 'dark');
    this.optionsChange.emit(this.options);
  }

  logout(): void {
    void this.session.logout();
  }

  private clearSearch(): void {
    this.query.set('');
    const input = this.searchInput()?.nativeElement;
    if (input) input.value = '';
    this.searchTrigger()?.closePanel();
  }
}

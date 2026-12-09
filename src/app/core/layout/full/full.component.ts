import { BreakpointObserver } from '@angular/cdk/layout';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ViewChild, ViewEncapsulation, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSidenav, MatSidenavContent } from '@angular/material/sidenav';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs/operators';

import { AppSettings } from '@core/config/app-settings';
import { AppSettingsService } from '@core/services/app-settings.service';
import { MaterialModule } from '@shared/ui/material.module';
import { HeaderComponent } from '../header/header.component';
import { SidebarComponent } from '../sidebar/sidebar.component';

const TABLET_VIEW = 'screen and (min-width: 769px) and (max-width: 1024px)';
const MONITOR_VIEW = 'screen and (min-width: 1024px)';
const BELOW_MONITOR = 'screen and (max-width: 1023px)';

/** Layout principal (sidebar + header + contenido) para las páginas autenticadas. */
@Component({
  selector: 'app-full',
  imports: [
    RouterModule,
    CommonModule,
    MaterialModule,
    HeaderComponent,
    SidebarComponent,
  ],
  templateUrl: './full.component.html',
  encapsulation: ViewEncapsulation.None,
})
export class FullComponent {
  private readonly settings = inject(AppSettingsService);
  private readonly htmlElement = document.documentElement;

  @ViewChild('leftsidenav') sidenav!: MatSidenav;
  @ViewChild('content', { static: true }) content!: MatSidenavContent;

  options = this.settings.getOptions();
  private isMobileScreen = false;

  get isOver(): boolean {
    return this.isMobileScreen;
  }

  constructor() {
    const destroyRef = inject(DestroyRef);

    inject(BreakpointObserver)
      .observe([TABLET_VIEW, MONITOR_VIEW, BELOW_MONITOR])
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe((state) => {
        this.options.sidenavOpened = true;
        this.isMobileScreen = state.breakpoints[BELOW_MONITOR];
        if (!this.options.sidenavCollapsed) {
          this.options.sidenavCollapsed = state.breakpoints[TABLET_VIEW];
        }
      });

    this.receiveOptions(this.options);

    // Volver arriba en cada navegación
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe(() => this.content.scrollTo({ top: 0 }));
  }

  toggleCollapsed(): void {
    this.options.sidenavCollapsed = !this.options.sidenavCollapsed;
    setTimeout(() => this.settings.setOptions(this.options), 400);
  }

  onSidenavOpenedChange(isOpened: boolean): void {
    this.options.sidenavOpened = isOpened;
    this.settings.setOptions(this.options);
  }

  receiveOptions(options: AppSettings): void {
    this.applyDarkTheme(options);
    this.applyColorTheme(options);
  }

  private applyDarkTheme(options: AppSettings): void {
    const dark = options.theme === 'dark';
    this.htmlElement.classList.toggle('dark-theme', dark);
    this.htmlElement.classList.toggle('light-theme', !dark);
  }

  private applyColorTheme(options: AppSettings): void {
    // Copia la lista: borrar mientras se recorre un DOMTokenList salta elementos
    Array.from(this.htmlElement.classList)
      .filter((className) => className.endsWith('_theme'))
      .forEach((className) => this.htmlElement.classList.remove(className));
    this.htmlElement.classList.add(options.activeTheme);
  }
}

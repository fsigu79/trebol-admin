import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/** Un contador del menú (p. ej. cuántos productos hay). Lo registra el módulo dueño del dato. */
export interface NavBadgeSource {
  /** La clave que usa `NavItem.badge`. */
  key: string;
  /** Se vuelve a contar al navegar dentro de esta ruta (p. ej. tras crear un producto). */
  route: string;
  /** null = no mostrar (sin permiso, error…). */
  load(): Promise<number | null>;
}

/** Multi-provider: cada módulo agrega su fuente desde app.config.ts. */
export const NAV_BADGE_SOURCES = new InjectionToken<NavBadgeSource[]>('NAV_BADGE_SOURCES');

/** Los contadores del menú lateral, actualizados al entrar y al navegar por su sección. */
@Injectable({ providedIn: 'root' })
export class NavBadges {
  private readonly sources = inject(NAV_BADGE_SOURCES, { optional: true }) ?? [];
  private readonly values = signal<Readonly<Record<string, number>>>({});
  readonly counts = this.values.asReadonly();

  constructor() {
    void this.refresh(this.sources);
    inject(Router)
      .events.pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(({ urlAfterRedirects: url }) => {
        void this.refresh(this.sources.filter((s) => url === s.route || url.startsWith(`${s.route}/`) || url.startsWith(`${s.route}?`)));
      });
  }

  private async refresh(sources: readonly NavBadgeSource[]): Promise<void> {
    await Promise.all(
      sources.map(async (source) => {
        const value = await source.load().catch(() => null);
        this.values.update((all) => {
          const next = { ...all };
          if (value === null) delete next[source.key];
          else next[source.key] = value;
          return next;
        });
      }),
    );
  }
}

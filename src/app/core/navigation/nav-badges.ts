import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/** A menu counter (e.g. how many products there are). Registered by the module that owns the data. */
export interface NavBadgeSource {
  /** The key used by `NavItem.badge`. */
  key: string;
  /** Recounted when navigating within this route (e.g. after creating a product). */
  route: string;
  /** null = don't show (no permission, error…). */
  load(): Promise<number | null>;
}

/** Multi-provider: each module adds its source from app.config.ts. */
export const NAV_BADGE_SOURCES = new InjectionToken<NavBadgeSource[]>('NAV_BADGE_SOURCES');

/** Side menu counters, refreshed on load and when navigating within their section. */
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

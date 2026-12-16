import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class NavService {
  private readonly router = inject(Router);

  /** Current URL (after redirects), updated on every navigation. */
  readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    // In case the service is created after the first navigation (direct entry by URL).
    { initialValue: this.router.url }
  );
}

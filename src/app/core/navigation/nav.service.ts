import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class NavService {
  private readonly router = inject(Router);

  /** URL actual (después de redirecciones), actualizada en cada navegación. */
  readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    // Si el servicio se crea después de la primera navegación (entrada directa por URL).
    { initialValue: this.router.url }
  );
}

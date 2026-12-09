import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Último tramo de la ruta en la barra superior, p. ej. "Catálogo › Productos › Red Mix Box".
 * Lo fija la página (con el nombre de lo que edita); se borra solo al navegar.
 */
@Injectable({ providedIn: 'root' })
export class PageDetail {
  private readonly value = signal<string | null>(null);
  readonly label = this.value.asReadonly();

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.value.set(null));
  }

  set(label: string | null): void {
    this.value.set(label?.trim() || null);
  }
}

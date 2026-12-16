import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Last segment of the top bar breadcrumb, e.g. "Catalog › Products › Red Mix Box".
 * Set by the page (with the name of what it edits); cleared automatically on navigation.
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

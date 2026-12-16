import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * Admin content card: title, optional subtitle, actions on the right
 * (`<… uiCardActions>`) and the body. The section is labeled by its title.
 */
@Component({
  selector: 'ui-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section
      class="rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-5"
      [attr.aria-labelledby]="title() ? headingId : null"
    >
      @if (title()) {
        <header class="mb-4 flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <h2 [id]="headingId" class="text-base font-semibold text-ink">{{ title() }}</h2>
            @if (subtitle()) {
              <p class="mt-0.5 text-sm text-ink-muted">{{ subtitle() }}</p>
            }
          </div>
          <ng-content select="[uiCardActions]" />
        </header>
      }
      <ng-content />
    </section>
  `,
})
export class UiCardComponent {
  readonly title = input<string>();
  readonly subtitle = input<string>();
  protected readonly headingId = `ui-card-${++nextId}`;
}

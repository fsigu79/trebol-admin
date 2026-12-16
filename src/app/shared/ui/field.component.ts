import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Form field: label on top, the (projected) control and a bottom line with the
 * hint (`<… uiFieldHint>`) on the left and a counter or link (`<… uiFieldAside>`) on the right.
 * `for` must match the control's id, so the label names it.
 */
@Component({
  selector: 'ui-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-1' },
  template: `
    <label [for]="for()" class="text-sm font-semibold text-ink">
      {{ label() }}
      @if (required()) {
        <span class="text-accent" aria-hidden="true">*</span>
      }
    </label>
    <ng-content />
    <div class="flex items-start justify-between gap-3 text-xs text-ink-muted">
      <div class="min-w-0"><ng-content select="[uiFieldHint]" /></div>
      <ng-content select="[uiFieldAside]" />
    </div>
  `,
})
export class UiFieldComponent {
  readonly label = input.required<string>();
  readonly for = input.required<string>();
  readonly required = input(false);
}

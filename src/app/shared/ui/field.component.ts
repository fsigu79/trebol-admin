import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Campo de formulario: etiqueta arriba, el control (proyectado) y una línea inferior con la
 * ayuda (`<… uiFieldHint>`) a la izquierda y un contador o enlace (`<… uiFieldAside>`) a la derecha.
 * `for` debe coincidir con el id del control, para que la etiqueta lo nombre.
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

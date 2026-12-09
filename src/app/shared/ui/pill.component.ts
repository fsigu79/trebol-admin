import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type PillTone = 'neutral' | 'brand' | 'accent' | 'positive' | 'caution';

const TONES: Record<PillTone, string> = {
  neutral: 'bg-surface-muted text-ink-muted',
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent',
  positive: 'bg-positive-soft text-positive',
  caution: 'bg-caution-soft text-caution',
};

/** Pastilla de estado ("Cambios sin publicar", "En vivo", contadores del menú…). */
@Component({
  selector: 'ui-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (dot()) {
      <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
    }
    <ng-content />
  `,
})
export class UiPillComponent {
  readonly tone = input<PillTone>('neutral');
  /** Punto de color delante del texto. */
  readonly dot = input(false);

  protected readonly classes = computed(
    () =>
      `inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[this.tone()]}`,
  );
}

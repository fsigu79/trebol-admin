import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Vista previa de una tarjeta de product lines tal como la pinta trebol-web
 * (landing/presentation/components/product-lines): foto, degradado oscuro abajo, nombre y enlace.
 */
@Component({
  selector: 'app-product-line-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative block overflow-hidden rounded-[14px] bg-site-mute"
      [style.height.px]="tall() ? 420 : 220"
      aria-label="Vista previa de la tarjeta"
    >
      @if (imageUrl(); as src) {
        <img [src]="src" alt="" class="absolute inset-0 h-full w-full object-cover" />
      } @else {
        <span class="absolute left-3 top-3 rounded bg-white/80 px-2 py-1 text-xs text-gray-600">
          Sin imagen propia: el sitio usa su imagen por defecto
        </span>
      }
      <div class="absolute inset-x-0 bottom-0 h-[154px] bg-gradient-to-b from-black/0 to-black/80"></div>
      <div class="absolute bottom-6 left-6 text-white">
        <h3 class="text-xl font-medium leading-[30px] m-0">{{ name() || 'Nombre de la línea' }}</h3>
        <span class="mt-1.5 inline-flex items-center gap-2 text-sm font-medium">{{ linkLabel() || 'View products' }} →</span>
      </div>
    </div>
  `,
})
export class ProductLinePreview {
  readonly name = input('');
  readonly linkLabel = input('');
  readonly imageUrl = input<string | null>(null);
  /** Las columnas laterales de la grilla son altas; las del centro, bajas. */
  readonly tall = input(true);
}

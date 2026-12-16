import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CallToAction } from '../../../domain/models/hero-slide';

/**
 * Hero preview as trebol-web renders it (landing/presentation/components/hero):
 * mirrored background photo, light gradient and right-aligned text.
 */
@Component({
  selector: 'app-hero-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative isolate overflow-hidden rounded-md bg-site-placeholder" aria-label="Hero preview">
      @if (imageUrl(); as src) {
        <img [src]="src" alt="" class="absolute inset-0 -z-10 h-full w-full -scale-x-100 object-cover" />
      } @else {
        <span class="absolute left-4 top-4 rounded bg-white/80 px-2 py-1 text-xs text-gray-600">
          No custom image: the site uses its default image
        </span>
      }
      <div class="absolute inset-0 -z-10 bg-gradient-to-l from-white/70 via-white/30 to-transparent"></div>

      <div class="flex min-h-[300px] items-center justify-end px-6 py-10 md:px-12">
        <div class="flex max-w-[420px] flex-col items-end gap-4 text-right text-black">
          <h2 class="text-[28px] leading-[1.1] font-normal tracking-[-0.5px] break-words">
            {{ title() || 'Title' }}
          </h2>
          <p class="text-sm leading-6 break-words">{{ text() || 'Description' }}</p>
          <div class="flex flex-wrap justify-end gap-3">
            <span class="inline-flex h-10 items-center rounded-full bg-black px-5 text-sm text-white">
              {{ primaryCta().label || 'Primary button' }}
            </span>
            <span class="inline-flex h-10 items-center rounded-full border border-black px-5 text-sm">
              {{ secondaryCta().label || 'Secondary button' }}
            </span>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class HeroPreview {
  readonly title = input('');
  readonly text = input('');
  readonly primaryCta = input<CallToAction>({ label: '', href: '' });
  readonly secondaryCta = input<CallToAction>({ label: '', href: '' });
  readonly imageUrl = input<string | null>(null);
}

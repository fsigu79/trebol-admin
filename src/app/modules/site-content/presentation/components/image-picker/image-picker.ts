import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TablerIconsModule } from 'angular-tabler-icons';
import { UiPillComponent } from '@shared/ui/pill.component';
import { SITE_IMAGE_RULES } from '../../../domain/models/site-rules';

/**
 * Picks one site image: shows the current one (or a note when there is none),
 * "Pending publish" while it changed, and buttons to choose or remove it.
 * It only emits the chosen file: the page validates it and keeps it until publishing.
 */
@Component({
  selector: 'app-image-picker',
  imports: [TablerIconsModule, UiPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <div class="relative flex items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-muted" [class]="aspect()">
      @if (url(); as src) {
        <img [id]="pickerId() + '-image'" [src]="src" [alt]="label()" class="h-full w-full object-cover" />
      } @else {
        <div class="flex flex-col items-center gap-1 px-3 text-center">
          <i-tabler name="photo" class="icon-24 text-ink-muted"></i-tabler>
          <p class="m-0 text-xs text-ink-muted">{{ emptyText() }}</p>
        </div>
      }
      @if (changed()) {
        <ui-pill tone="caution" class="absolute top-2 right-2">Pending publish</ui-pill>
      }
    </div>
    <input #fileInput type="file" hidden [accept]="acceptedTypes" (change)="onSelected($event)" />
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="ui-btn ui-btn-outline" (click)="fileInput.click()" [disabled]="disabled()"
        [attr.aria-label]="(url() ? 'Change ' : 'Choose ') + label()">
        <i-tabler name="photo-plus" class="icon-18"></i-tabler>
        {{ url() ? 'Change' : 'Choose image' }}
      </button>
      @if (url()) {
        <button type="button" class="ui-btn ui-btn-ghost text-danger" (click)="removed.emit()" [disabled]="disabled()"
          [attr.aria-label]="'Remove ' + label()">
          <i-tabler name="trash" class="icon-16"></i-tabler> Remove
        </button>
      }
    </div>
  `,
})
export class ImagePicker {
  /** Prefix of the inner ids. */
  readonly pickerId = input.required<string>();
  /** What the image is, for alt text and button labels ("banner image"). */
  readonly label = input.required<string>();
  readonly url = input<string | null>(null);
  readonly changed = input(false);
  readonly disabled = input(false);
  readonly emptyText = input('No custom image: the site uses its default one.');
  /** Tailwind aspect class of the frame. */
  readonly aspect = input('aspect-video');

  readonly picked = output<File>();
  readonly removed = output<void>();

  protected readonly acceptedTypes = SITE_IMAGE_RULES.types.join(',');

  protected onSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.picked.emit(file);
  }
}

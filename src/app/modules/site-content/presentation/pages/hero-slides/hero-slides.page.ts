import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
import { CurrentSession } from '@core/session/current-session';
import { DomainError } from '@shared/domain/domain-error';
import { UiCardComponent } from '@shared/ui/card.component';
import { MaterialModule } from '@shared/ui/material.module';
import {
  DeleteHeroSlideUseCase,
  ListHeroSlidesUseCase,
  MoveHeroSlideUseCase,
  SetHeroSlideActiveUseCase,
} from '../../../application/use-cases/hero-slides.use-cases';
import { HeroSlide, MAX_HERO_SLIDES, canAddSlide } from '../../../domain/models/hero-slide';

/**
 * Home › Hero: list of carousel slides. Activating, reordering and deleting publish instantly;
 * text, buttons and image are edited in each slide's editor.
 */
@Component({
  selector: 'app-hero-slides-page',
  imports: [MaterialModule, RouterLink, TablerIconsModule, UiCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-slides.page.html',
})
export class HeroSlidesPage implements OnInit {
  private readonly listSlides = inject(ListHeroSlidesUseCase);
  private readonly setActive = inject(SetHeroSlideActiveUseCase);
  private readonly moveSlide = inject(MoveHeroSlideUseCase);
  private readonly deleteSlide = inject(DeleteHeroSlideUseCase);
  private readonly snackBar = inject(MatSnackBar);

  /** Without site-home.update the page is read-only. */
  protected readonly canEdit = inject(CurrentSession).hasPermission('site-home.update');
  protected readonly max = MAX_HERO_SLIDES;
  protected readonly slides = signal<HeroSlide[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id of the slide with an operation in progress (or 'order' while reordering). */
  protected readonly busy = signal<string | null>(null);

  protected readonly canAdd = computed(() => canAddSlide(this.slides()?.length ?? 0));
  protected readonly activeCount = computed(() => this.slides()?.filter((s) => s.isActive).length ?? 0);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadError.set(null);
    try {
      this.slides.set(await this.listSlides.execute());
    } catch (error) {
      this.loadError.set(this.messageOf(error));
    }
  }

  protected toggleActive(slide: HeroSlide, isActive: boolean): Promise<void> {
    return this.run(slide.id, async () => {
      const updated = await this.setActive.execute(slide, isActive);
      this.slides.update((list) => list?.map((s) => (s.id === updated.id ? updated : s)) ?? null);
      this.notify(isActive ? 'Slide activated: now shown on the site' : 'Slide deactivated: no longer shown');
    });
  }

  protected move(from: number, to: number): Promise<void> {
    const list = this.slides();
    if (!list) return Promise.resolve();
    return this.run('order', async () => {
      this.slides.set(await this.moveSlide.execute(list, from, to));
    });
  }

  protected remove(slide: HeroSlide, index: number): Promise<void> {
    if (!confirm(`Delete slide ${index + 1} "${slide.title}"? Its image is deleted too.`)) {
      return Promise.resolve();
    }
    return this.run(slide.id, async () => {
      await this.deleteSlide.execute(slide.id);
      this.slides.update((list) => list?.filter((s) => s.id !== slide.id) ?? null);
      this.notify('Slide deleted');
    });
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.errorMessage.set(null);
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      await this.load(); // back to what's actually in the backend
    } finally {
      this.busy.set(null);
    }
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Something went wrong. Please try again.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

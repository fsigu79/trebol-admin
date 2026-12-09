import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { TablerIconsModule } from 'angular-tabler-icons';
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
 * Home › Hero: lista de slides del carrusel. Activar, ordenar y borrar se publican al instante;
 * textos, botones e imagen se editan en el editor de cada slide.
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

  protected readonly max = MAX_HERO_SLIDES;
  protected readonly slides = signal<HeroSlide[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  /** Id del slide con una operación en curso (o 'order' mientras se reordena). */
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
      this.notify(isActive ? 'Slide activado: ya se muestra en el sitio' : 'Slide desactivado: ya no se muestra');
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
    if (!confirm(`¿Borrar el slide ${index + 1} "${slide.title}"? También se borra su imagen.`)) {
      return Promise.resolve();
    }
    return this.run(slide.id, async () => {
      await this.deleteSlide.execute(slide.id);
      this.slides.update((list) => list?.filter((s) => s.id !== slide.id) ?? null);
      this.notify('Slide borrado');
    });
  }

  private async run(key: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.errorMessage.set(null);
    try {
      await action();
    } catch (error) {
      this.errorMessage.set(this.messageOf(error));
      await this.load(); // vuelve a lo que de verdad hay en el backend
    } finally {
      this.busy.set(null);
    }
  }

  private messageOf(error: unknown): string {
    return error instanceof DomainError ? error.message : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 3000 });
  }
}

import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { provideRouter } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  DeleteHeroSlideUseCase,
  ListHeroSlidesUseCase,
  MoveHeroSlideUseCase,
  SetHeroSlideActiveUseCase,
} from '../../../application/use-cases/hero-slides.use-cases';
import { HeroSlide, MAX_HERO_SLIDES } from '../../../domain/models/hero-slide';
import { HeroSlidesPage } from './hero-slides.page';

const slide = (id: string, title: string, isActive = true): HeroSlide => ({
  id,
  position: 0,
  isActive,
  title,
  text: `Texto ${title}`,
  primaryCta: { label: 'Ver', href: '#product-lines' },
  secondaryCta: { label: 'Cotizar', href: '#closing' },
  imageUrl: null,
  updatedAt: new Date(),
});

describe('HeroSlidesPage', () => {
  async function setup(slides: HeroSlide[]) {
    const setActive = vi.fn(async (s: HeroSlide, isActive: boolean) => ({ ...s, isActive }));
    const move = vi.fn(async (list: HeroSlide[], from: number, to: number) => {
      const next = [...list];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
    const remove = vi.fn(async () => undefined);
    vi.spyOn(MatSnackBar.prototype, 'open').mockReturnValue(undefined as never);
    TestBed.configureTestingModule({
      imports: [HeroSlidesPage],
      providers: [
        provideRouter([]),
        importProvidersFrom(TablerIconsModule.pick(TABLER_ICONS)),
        { provide: ListHeroSlidesUseCase, useValue: { execute: async () => slides } },
        { provide: SetHeroSlideActiveUseCase, useValue: { execute: setActive } },
        { provide: MoveHeroSlideUseCase, useValue: { execute: move } },
        { provide: DeleteHeroSlideUseCase, useValue: { execute: remove } },
      ],
    });
    const fixture = TestBed.createComponent(HeroSlidesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const titles = () => [...el.querySelectorAll('tbody .slide-title')].map((h) => h.textContent!.trim());
    const rowButton = (row: number, label: string) =>
      el.querySelectorAll('tbody tr')[row].querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    return { el, settle, titles, rowButton, setActive, move, remove };
  }

  it('lista todos los slides en orden, con su estado', async () => {
    const { el, titles } = await setup([slide('a', 'Uno'), slide('b', 'Dos', false), slide('c', 'Tres')]);
    expect(titles()).toEqual(['Uno', 'Dos', 'Tres']);
    expect(el.textContent).toContain('3 de 10 · 2 activos');
  });

  it('sin slides muestra cómo crear el primero', async () => {
    const { el } = await setup([]);
    expect(el.textContent).toContain('Aún no hay slides');
    expect(el.textContent).toContain('Crear el primer slide');
  });

  it('subir mueve el slide una posición', async () => {
    const { titles, rowButton, settle, move } = await setup([slide('a', 'Uno'), slide('b', 'Dos'), slide('c', 'Tres')]);
    expect(rowButton(0, 'Subir').disabled).toBe(true);
    expect(rowButton(2, 'Bajar').disabled).toBe(true);
    rowButton(2, 'Subir').click();
    await settle();
    expect(move).toHaveBeenCalledWith(expect.any(Array), 2, 1);
    expect(titles()).toEqual(['Uno', 'Tres', 'Dos']);
  });

  it('desactivar un slide lo actualiza en la lista', async () => {
    const { el, settle, setActive } = await setup([slide('a', 'Uno'), slide('b', 'Dos')]);
    el.querySelectorAll('tbody tr')[1].querySelector<HTMLButtonElement>('mat-slide-toggle button')!.click();
    await settle();
    expect(setActive).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), false);
    expect(el.textContent).toContain('2 de 10 · 1 activos');
  });

  it('borrar pide confirmación y saca el slide de la lista', async () => {
    const { titles, rowButton, settle, remove } = await setup([slide('a', 'Uno'), slide('b', 'Dos')]);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    rowButton(0, 'Borrar').click();
    await settle();
    expect(remove).not.toHaveBeenCalled();
    rowButton(0, 'Borrar').click();
    await settle();
    expect(remove).toHaveBeenCalledWith('a');
    expect(titles()).toEqual(['Dos']);
  });

  it(`con ${MAX_HERO_SLIDES} slides no deja crear más`, async () => {
    const many = Array.from({ length: MAX_HERO_SLIDES }, (_, i) => slide(`s${i}`, `S${i}`));
    const { el } = await setup(many);
    const create = [...el.querySelectorAll('a')].find((a) => a.textContent!.includes('Nuevo slide'))!;
    expect(create.getAttribute('aria-disabled')).toBe('true');
  });
});

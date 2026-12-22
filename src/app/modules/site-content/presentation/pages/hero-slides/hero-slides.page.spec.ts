import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TablerIconsModule } from 'angular-tabler-icons';
import { TABLER_ICONS } from '@core/config/tabler-icons';
import { CurrentSession } from '@core/session/current-session';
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
  text: `Text ${title}`,
  primaryCta: { label: 'View', href: '#product-lines' },
  secondaryCta: { label: 'Get a quote', href: '#closing' },
  imageUrl: null,
  updatedAt: new Date(),
});

describe('HeroSlidesPage', () => {
  async function setup(slides: HeroSlide[], permissions = ['site-home.update']) {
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
        { provide: CurrentSession, useValue: { hasPermission: (p: string) => permissions.includes(p) } },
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

  it('lists all slides in order, with their status', async () => {
    const { el, titles } = await setup([slide('a', 'One'), slide('b', 'Two', false), slide('c', 'Three')]);
    expect(titles()).toEqual(['One', 'Two', 'Three']);
    expect(el.textContent).toContain('3 of 10 · 2 active');
  });

  it('with no slides, shows how to create the first one', async () => {
    const { el } = await setup([]);
    expect(el.textContent).toContain('No slides yet');
    expect(el.textContent).toContain('Create the first slide');
  });

  it('moving up shifts the slide one position', async () => {
    const { titles, rowButton, settle, move } = await setup([slide('a', 'One'), slide('b', 'Two'), slide('c', 'Three')]);
    expect(rowButton(0, 'Move up').disabled).toBe(true);
    expect(rowButton(2, 'Move down').disabled).toBe(true);
    rowButton(2, 'Move up').click();
    await settle();
    expect(move).toHaveBeenCalledWith(expect.any(Array), 2, 1);
    expect(titles()).toEqual(['One', 'Three', 'Two']);
  });

  it('deactivating a slide updates it in the list', async () => {
    const { el, settle, setActive } = await setup([slide('a', 'One'), slide('b', 'Two')]);
    el.querySelectorAll('tbody tr')[1].querySelector<HTMLButtonElement>('mat-slide-toggle button')!.click();
    await settle();
    expect(setActive).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), false);
    expect(el.textContent).toContain('2 of 10 · 1 active');
  });

  it('deleting asks for confirmation and removes the slide from the list', async () => {
    const { titles, rowButton, settle, remove } = await setup([slide('a', 'One'), slide('b', 'Two')]);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    rowButton(0, 'Delete').click();
    await settle();
    expect(remove).not.toHaveBeenCalled();
    rowButton(0, 'Delete').click();
    await settle();
    expect(remove).toHaveBeenCalledWith('a');
    expect(titles()).toEqual(['Two']);
  });

  it(`with ${MAX_HERO_SLIDES} slides it doesn't allow creating more`, async () => {
    const many = Array.from({ length: MAX_HERO_SLIDES }, (_, i) => slide(`s${i}`, `S${i}`));
    const { el } = await setup(many);
    const create = [...el.querySelectorAll('a')].find((a) => a.textContent!.includes('New slide'))!;
    expect(create.getAttribute('aria-disabled')).toBe('true');
  });

  it('is read-only without site-home.update: no new, toggle, move or delete', async () => {
    const { el } = await setup([slide('a', 'One'), slide('b', 'Two', false)], []);
    expect(el.querySelector('#hero-slides-read-only')).not.toBeNull();
    expect(el.textContent).not.toContain('New slide');
    expect(el.querySelector('mat-slide-toggle')).toBeNull();
    expect(el.querySelector('tbody button')).toBeNull();
    expect(el.querySelector('tbody a[aria-label="View"]')).not.toBeNull();
    expect(el.querySelectorAll('tbody tr')[1].textContent).toContain('Inactive');
  });
});

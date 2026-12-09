import { DomainError } from '@shared/domain/domain-error';
import {
  HeroSlideContent,
  MAX_HERO_SLIDES,
  assertValidHeroImage,
  canAddSlide,
  isSafeHref,
  moveSlide,
  normalizeHeroSlideContent,
} from './hero-slide';

const content = (overrides: Partial<HeroSlideContent> = {}): HeroSlideContent => ({
  title: 'Título',
  text: 'Descripción',
  primaryCta: { label: 'Ver', href: '#product-lines' },
  secondaryCta: { label: 'Cotizar', href: '#closing' },
  isActive: true,
  ...overrides,
});

describe('slides del hero (dominio del admin)', () => {
  it('acepta los mismos enlaces que el backend', () => {
    for (const href of ['#closing', '/catalog', 'https://trebolroses.com', 'mailto:a@b.co', 'tel:+593 99 869 8662']) {
      expect(isSafeHref(href)).toBe(true);
    }
    for (const href of ['javascript:alert(1)', '//evil.com', 'data:text/html,x', 'catalogo', '']) {
      expect(isSafeHref(href)).toBe(false);
    }
  });

  it('recorta espacios y valida obligatorios y largos', () => {
    expect(normalizeHeroSlideContent(content({ title: '  Hola ' })).title).toBe('Hola');
    expect(() => normalizeHeroSlideContent(content({ title: ' ' }))).toThrow(DomainError);
    expect(() => normalizeHeroSlideContent(content({ title: 'x'.repeat(121) }))).toThrow(/120/);
    expect(() => normalizeHeroSlideContent(content({ text: 'x'.repeat(401) }))).toThrow(/400/);
    expect(() =>
      normalizeHeroSlideContent(content({ secondaryCta: { label: 'X', href: 'javascript:x' } })),
    ).toThrow(/Botón secundario/);
  });

  it('valida tipo y tamaño de la imagen', () => {
    expect(() => assertValidHeroImage({ type: 'image/webp', size: 1000 })).not.toThrow();
    expect(() => assertValidHeroImage({ type: 'image/svg+xml', size: 1000 })).toThrow(/JPG, PNG/);
    expect(() => assertValidHeroImage({ type: 'image/jpeg', size: 6 * 1024 * 1024 })).toThrow(/5 MB/);
    expect(() => assertValidHeroImage({ type: 'image/png', size: 0 })).toThrow(/vacío/);
  });

  it('conserva si el slide está activo', () => {
    expect(normalizeHeroSlideContent(content({ isActive: false })).isActive).toBe(false);
  });

  it(`permite hasta ${MAX_HERO_SLIDES} slides`, () => {
    expect(canAddSlide(MAX_HERO_SLIDES - 1)).toBe(true);
    expect(canAddSlide(MAX_HERO_SLIDES)).toBe(false);
  });

  it('mueve un slide arriba o abajo sin perder ninguno', () => {
    expect(moveSlide(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveSlide(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(() => moveSlide(['a', 'b'], 1, 2)).toThrow(DomainError);
  });
});

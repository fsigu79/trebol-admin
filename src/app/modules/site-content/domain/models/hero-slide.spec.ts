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
  title: 'Title',
  text: 'Description',
  primaryCta: { label: 'View', href: '#product-lines' },
  secondaryCta: { label: 'Get a quote', href: '#closing' },
  isActive: true,
  ...overrides,
});

describe('hero slides (admin domain)', () => {
  it('accepts the same links as the backend', () => {
    for (const href of ['#closing', '/catalog', 'https://trebolroses.com', 'mailto:a@b.co', 'tel:+593 99 869 8662']) {
      expect(isSafeHref(href)).toBe(true);
    }
    for (const href of ['javascript:alert(1)', '//evil.com', 'data:text/html,x', 'catalog', '']) {
      expect(isSafeHref(href)).toBe(false);
    }
  });

  it('trims whitespace and validates required fields and lengths', () => {
    expect(normalizeHeroSlideContent(content({ title: '  Hello ' })).title).toBe('Hello');
    expect(() => normalizeHeroSlideContent(content({ title: ' ' }))).toThrow(DomainError);
    expect(() => normalizeHeroSlideContent(content({ title: 'x'.repeat(121) }))).toThrow(/120/);
    expect(() => normalizeHeroSlideContent(content({ text: 'x'.repeat(401) }))).toThrow(/400/);
    expect(() =>
      normalizeHeroSlideContent(content({ secondaryCta: { label: 'X', href: 'javascript:x' } })),
    ).toThrow(/Secondary button/);
  });

  it('validates image type and size', () => {
    expect(() => assertValidHeroImage({ type: 'image/webp', size: 1000 })).not.toThrow();
    expect(() => assertValidHeroImage({ type: 'image/svg+xml', size: 1000 })).toThrow(/JPG, PNG/);
    expect(() => assertValidHeroImage({ type: 'image/jpeg', size: 21 * 1024 * 1024 })).toThrow(/20 MB/);
    expect(() => assertValidHeroImage({ type: 'image/png', size: 0 })).toThrow(/empty/);
  });

  it('keeps whether the slide is active', () => {
    expect(normalizeHeroSlideContent(content({ isActive: false })).isActive).toBe(false);
  });

  it(`allows up to ${MAX_HERO_SLIDES} slides`, () => {
    expect(canAddSlide(MAX_HERO_SLIDES - 1)).toBe(true);
    expect(canAddSlide(MAX_HERO_SLIDES)).toBe(false);
  });

  it('moves a slide up or down without losing any', () => {
    expect(moveSlide(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveSlide(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(() => moveSlide(['a', 'b'], 1, 2)).toThrow(DomainError);
  });
});

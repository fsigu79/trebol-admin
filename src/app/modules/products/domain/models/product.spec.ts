import { productPagePath, productPagePrefix, slugify, tidySlug } from './product';

describe('product slug', () => {
  it('slugify follows the backend rules', () => {
    expect(slugify('Freedom Rose')).toBe('freedom-rose');
    expect(slugify('  Rosa Ñandú Café ')).toBe('rosa-nandu-cafe');
    expect(slugify('Roses & Greens!')).toBe('roses-and-greens');
    expect(slugify("Mother's Day")).toBe('mother-s-day');
    expect(slugify('¡¡!!')).toBe('');
    expect(slugify(`${'a'.repeat(119)} b`)).toBe('a'.repeat(119));
  });

  it('tidySlug tidies a hand-typed slug without reinterpreting it', () => {
    expect(tidySlug('  Freedom  Rose ')).toBe('freedom-rose');
    expect(tidySlug('Rosa_Roja')).toBe('rosa_roja');
  });

  it('the public path follows the category (or /shop-all/ without one)', () => {
    expect(productPagePrefix(null)).toBe('/shop-all/');
    expect(productPagePrefix('Fresh Cut Roses')).toBe('/fresh-cut-roses/');
    expect(productPagePath('lavander-mix-box-rose', 'Tinted Roses')).toBe('/tinted-roses/lavander-mix-box-rose');
    expect(productPagePath('freedom-rose')).toBe('/shop-all/freedom-rose');
  });
});

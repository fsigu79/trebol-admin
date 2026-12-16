import {
  ProductSnapshot,
  catalogHealth,
  monthLabel,
  monthOverMonth,
  niceMax,
  percentOf,
} from './dashboard';

const product = (over: Partial<ProductSnapshot> = {}): ProductSnapshot => ({
  id: crypto.randomUUID(),
  name: 'Rose',
  isActive: true,
  isBestSeller: false,
  imageCount: 1,
  categoryId: 'c1',
  ...over,
});

describe('Dashboard (domain)', () => {
  it('summarizes the catalog: published, hidden, active best sellers, without photo and without category', () => {
    const health = catalogHealth(
      [
        product({ isBestSeller: true }),
        product({ isBestSeller: true, isActive: false }), // hidden: doesn't count as a best seller
        product({ isActive: false, imageCount: 0, categoryId: null }),
        product({ categoryId: 'c2' }),
      ],
      [
        { id: 'c1', name: 'Roses', isActive: true, productCount: 2 },
        { id: 'c2', name: 'Bouquets', isActive: true, productCount: 1 },
        { id: 'c3', name: 'Empty', isActive: false, productCount: 0 },
      ],
    );
    expect(health).toMatchObject({
      total: 4,
      published: 2,
      hidden: 2,
      bestSellers: 1,
      withoutPhoto: 1,
      withoutCategory: 1,
      activeCategories: 2,
      totalCategories: 3,
    });
    expect(health.byCategory).toEqual([
      { id: 'c1', name: 'Roses', products: 2 },
      { id: 'c2', name: 'Bouquets', products: 1 },
      { id: null, name: 'No category', products: 1 },
    ]);
  });

  it('round axis max, never below 4', () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(3)).toBe(4);
    expect(niceMax(5)).toBe(6);
    expect(niceMax(7)).toBe(8);
    expect(niceMax(13)).toBe(20);
    expect(niceMax(42)).toBe(50);
    expect(niceMax(100)).toBe(100);
  });

  it('compares the current month with the previous one', () => {
    expect(monthOverMonth([{ month: '2026-12', quote: 1, contact: 0 }])).toBeNull();
    expect(
      monthOverMonth([
        { month: '2026-11', quote: 2, contact: 1 },
        { month: '2026-12', quote: 4, contact: 1 },
      ]),
    ).toEqual({ current: 5, previous: 3, diff: 2 });
  });

  it('labels the month in English, with the year only if it is not the current one', () => {
    const today = new Date(2026, 11, 14);
    expect(monthLabel('2026-12', today)).toBe('Dec');
    expect(monthLabel('2025-12', today)).toBe('Dec 2025');
  });

  it('integer percentage, 0 without a total', () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(0, 0)).toBe(0);
  });
});

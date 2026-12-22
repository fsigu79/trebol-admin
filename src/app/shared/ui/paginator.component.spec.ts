import { pageCountOf, pageItems } from './paginator.component';

describe('Pagination', () => {
  it('counts the pages (at least one)', () => {
    expect(pageCountOf(0, 10)).toBe(1);
    expect(pageCountOf(10, 10)).toBe(1);
    expect(pageCountOf(11, 10)).toBe(2);
    expect(pageCountOf(24, 10)).toBe(3);
  });

  it('with up to 7 pages, shows them all', () => {
    expect(pageItems(0, 1)).toEqual([0]);
    expect(pageItems(0, 3)).toEqual([0, 1, 2]);
    expect(pageItems(6, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('with more, always shows the first and the last, with "…" for the hidden ones', () => {
    // "1 2 3 4 5 … 9"
    expect(pageItems(0, 9)).toEqual([0, 1, 2, 3, 4, 'gap', 8]);
    expect(pageItems(3, 9)).toEqual([0, 1, 2, 3, 4, 'gap', 8]);
    // "1 … 4 5 6 … 9"
    expect(pageItems(4, 9)).toEqual([0, 'gap', 3, 4, 5, 'gap', 8]);
    // "1 … 5 6 7 8 9"
    expect(pageItems(5, 9)).toEqual([0, 'gap', 4, 5, 6, 7, 8]);
    expect(pageItems(8, 9)).toEqual([0, 'gap', 4, 5, 6, 7, 8]);
  });

  it('never shows more than 7 items', () => {
    for (let current = 0; current < 40; current++) expect(pageItems(current, 40).length).toBeLessThanOrEqual(7);
  });
});

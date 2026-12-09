import { pageCountOf, pageWindow } from './paginator.component';

describe('Paginación', () => {
  it('cuenta las páginas (al menos una)', () => {
    expect(pageCountOf(0, 10)).toBe(1);
    expect(pageCountOf(10, 10)).toBe(1);
    expect(pageCountOf(11, 10)).toBe(2);
    expect(pageCountOf(24, 10)).toBe(3);
  });

  it('muestra una ventana de páginas centrada en la actual, sin salirse', () => {
    expect(pageWindow(0, 3)).toEqual([0, 1, 2]);
    expect(pageWindow(0, 10)).toEqual([0, 1, 2, 3, 4]);
    expect(pageWindow(5, 10)).toEqual([3, 4, 5, 6, 7]);
    expect(pageWindow(9, 10)).toEqual([5, 6, 7, 8, 9]);
    expect(pageWindow(0, 1)).toEqual([0]);
  });
});

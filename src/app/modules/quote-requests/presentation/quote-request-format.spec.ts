import { countryName, relativeTime } from './quote-request-format';

describe('Formato de cotizaciones', () => {
  const now = new Date('2026-12-11T12:00:00Z');
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  it('fecha relativa en español', () => {
    expect(relativeTime(ago(20), now)).toBe('justo ahora');
    expect(relativeTime(ago(5 * 60), now)).toBe('hace 5 minutos');
    expect(relativeTime(ago(3 * 3600), now)).toBe('hace 3 horas');
    expect(relativeTime(ago(24 * 3600), now)).toBe('ayer');
    expect(relativeTime(ago(14 * 24 * 3600), now)).toBe('hace 2 semanas');
  });

  it('nombre del país en español a partir del código ISO', () => {
    expect(countryName('EC')).toBe('Ecuador');
    expect(countryName('us')).toBe('Estados Unidos');
    expect(countryName('ZZ')).toBeTruthy();
  });
});

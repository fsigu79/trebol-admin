import { countryName, relativeTime } from './quote-request-format';

describe('Quote request formatting', () => {
  const now = new Date('2026-12-11T12:00:00Z');
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  it('relative date in English', () => {
    expect(relativeTime(ago(20), now)).toBe('just now');
    expect(relativeTime(ago(5 * 60), now)).toBe('5 minutes ago');
    expect(relativeTime(ago(3 * 3600), now)).toBe('3 hours ago');
    expect(relativeTime(ago(24 * 3600), now)).toBe('yesterday');
    expect(relativeTime(ago(14 * 24 * 3600), now)).toBe('2 weeks ago');
  });

  it('country name in English from the ISO code', () => {
    expect(countryName('EC')).toBe('Ecuador');
    expect(countryName('us')).toBe('United States');
    expect(countryName('ZZ')).toBeTruthy();
  });
});

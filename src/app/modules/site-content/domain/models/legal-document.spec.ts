import { DomainError } from '@shared/domain/domain-error';
import {
  LegalDocumentContent,
  formatLegalDate,
  isIsoDate,
  legalPlaceholders,
  normalizeLegalContent,
  previewLegalBody,
  todayIsoDate,
  unsafeLegalLinks,
} from './legal-document';

const content = (body: string): LegalDocumentContent => ({
  title: ' Privacy Policy ',
  subtitle: ' Sub ',
  lastUpdated: ' 2026-12-14 ',
  sections: [{ title: ' Who We Are ', body: ` ${body} ` }],
});

describe('Legal document', () => {
  it('normalizes and rejects incomplete sections or dangerous links', () => {
    expect(normalizeLegalContent(content('Text'))).toEqual({
      title: 'Privacy Policy',
      subtitle: 'Sub',
      lastUpdated: '2026-12-14',
      sections: [{ title: 'Who We Are', body: 'Text' }],
    });
    expect(() => normalizeLegalContent(content(''))).toThrow(DomainError);
    expect(() => normalizeLegalContent(content('[x](javascript:alert(1))'))).toThrow('links');
    expect(() => normalizeLegalContent({ ...content('x'), lastUpdated: 'December 14, 2026' })).toThrow('date');
    expect(() => normalizeLegalContent({ ...content('x'), lastUpdated: null })).toThrow('date');
  });

  it('detects disallowed links and bracketed details that are not links', () => {
    expect(unsafeLegalLinks('[a](/contact) [b](javascript:x) [c](mailto:a@b.co)')).toEqual(['javascript:x']);
    expect(legalPlaceholders({ sections: [{ title: 'S', body: 'Write [privacy email]. [Contact](/contact) [phone]' }] })).toEqual([
      '[privacy email]',
      '[phone]',
    ]);
  });

  it('the preview builds paragraphs, lists and links like the site', () => {
    expect(previewLegalBody('Intro [Contact](/contact).\nSecond\n\n- a\n- b')).toEqual([
      { kind: 'paragraph', lines: [[{ text: 'Intro ' }, { text: 'Contact', href: '/contact' }, { text: '.' }], [{ text: 'Second' }]] },
      { kind: 'list', items: [[{ text: 'a' }], [{ text: 'b' }]] },
    ]);
  });

  it('the date is stored as YYYY-MM-DD and shown in English, as on the site', () => {
    expect(formatLegalDate('2026-12-14')).toBe('December 14, 2026');
    expect(formatLegalDate('2026-01-01')).toBe('January 1, 2026'); // without shifting a day because of the time zone
    expect(formatLegalDate(null)).toBe('');
    expect(formatLegalDate('2026-02-30')).toBe('');
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(todayIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

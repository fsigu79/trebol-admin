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

describe('Documento legal', () => {
  it('normaliza y rechaza secciones incompletas o enlaces peligrosos', () => {
    expect(normalizeLegalContent(content('Texto'))).toEqual({
      title: 'Privacy Policy',
      subtitle: 'Sub',
      lastUpdated: '2026-12-14',
      sections: [{ title: 'Who We Are', body: 'Texto' }],
    });
    expect(() => normalizeLegalContent(content(''))).toThrow(DomainError);
    expect(() => normalizeLegalContent(content('[x](javascript:alert(1))'))).toThrow('enlaces');
    expect(() => normalizeLegalContent({ ...content('x'), lastUpdated: 'December 14, 2026' })).toThrow('fecha');
    expect(() => normalizeLegalContent({ ...content('x'), lastUpdated: null })).toThrow('fecha');
  });

  it('detecta enlaces no permitidos y los datos entre corchetes que no son enlaces', () => {
    expect(unsafeLegalLinks('[a](/contact) [b](javascript:x) [c](mailto:a@b.co)')).toEqual(['javascript:x']);
    expect(legalPlaceholders({ sections: [{ title: 'S', body: 'Write [privacy email]. [Contact](/contact) [phone]' }] })).toEqual([
      '[privacy email]',
      '[phone]',
    ]);
  });

  it('la vista previa arma párrafos, listas y enlaces como el sitio', () => {
    expect(previewLegalBody('Intro [Contact](/contact).\nSegunda\n\n- a\n- b')).toEqual([
      { kind: 'paragraph', lines: [[{ text: 'Intro ' }, { text: 'Contact', href: '/contact' }, { text: '.' }], [{ text: 'Segunda' }]] },
      { kind: 'list', items: [[{ text: 'a' }], [{ text: 'b' }]] },
    ]);
  });

  it('la fecha se guarda como AAAA-MM-DD y se muestra en inglés, como en el sitio', () => {
    expect(formatLegalDate('2026-12-14')).toBe('December 14, 2026');
    expect(formatLegalDate('2026-01-01')).toBe('January 1, 2026'); // sin correrse un día por la zona horaria
    expect(formatLegalDate(null)).toBe('');
    expect(formatLegalDate('2026-02-30')).toBe('');
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(todayIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

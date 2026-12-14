import { DomainError } from '@shared/domain/domain-error';
import {
  LegalDocumentContent,
  formatLegalDate,
  legalPlaceholders,
  normalizeLegalContent,
  previewLegalBody,
  unsafeLegalLinks,
} from './legal-document';

const content = (body: string): LegalDocumentContent => ({
  title: ' Privacy Policy ',
  subtitle: ' Sub ',
  lastUpdated: ' December 14, 2026 ',
  sections: [{ title: ' Who We Are ', body: ` ${body} ` }],
});

describe('Documento legal', () => {
  it('normaliza y rechaza secciones incompletas o enlaces peligrosos', () => {
    expect(normalizeLegalContent(content('Texto'))).toEqual({
      title: 'Privacy Policy',
      subtitle: 'Sub',
      lastUpdated: 'December 14, 2026',
      sections: [{ title: 'Who We Are', body: 'Texto' }],
    });
    expect(() => normalizeLegalContent(content(''))).toThrow(DomainError);
    expect(() => normalizeLegalContent(content('[x](javascript:alert(1))'))).toThrow('enlaces');
  });

  it('detecta enlaces no permitidos y los datos entre corchetes que no son enlaces', () => {
    expect(unsafeLegalLinks('[a](/contact) [b](javascript:x) [c](mailto:a@b.co)')).toEqual(['javascript:x']);
    expect(legalPlaceholders({ lastUpdated: '[date]', sections: [{ title: 'S', body: 'Write [privacy email]. [Contact](/contact) [date]' }] })).toEqual([
      '[date]',
      '[privacy email]',
    ]);
  });

  it('la vista previa arma párrafos, listas y enlaces como el sitio', () => {
    expect(previewLegalBody('Intro [Contact](/contact).\nSegunda\n\n- a\n- b')).toEqual([
      { kind: 'paragraph', lines: [[{ text: 'Intro ' }, { text: 'Contact', href: '/contact' }, { text: '.' }], [{ text: 'Segunda' }]] },
      { kind: 'list', items: [[{ text: 'a' }], [{ text: 'b' }]] },
    ]);
  });

  it('la fecha va en inglés, como en el sitio', () => {
    expect(formatLegalDate(new Date(2026, 11, 14))).toBe('December 14, 2026');
  });
});

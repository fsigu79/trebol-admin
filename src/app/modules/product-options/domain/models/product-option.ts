import { DomainError } from '@shared/domain/domain-error';

/**
 * Options for a product's variations: colors, stem lengths and box types.
 * They're three catalogs with the same lifecycle (create, edit, activate, delete if unused);
 * only the data each option holds changes.
 */
export type OptionKind = 'colors' | 'stem-lengths' | 'box-types';

/** What all three share. */
export interface OptionBase {
  id: string;
  /** Inactive: not offered when editing products. Products that already have it keep it. */
  isActive: boolean;
  /** How many products use it: if any do, it can't be deleted. */
  productCount: number;
  updatedAt: Date;
}

export interface Color extends OptionBase {
  name: string;
  /** #RRGGBB */
  hex: string;
}

export interface StemLength extends OptionBase {
  /** Free text on purpose: "40 CM", "50-60 CM"… */
  label: string;
  /** E.g. "16 inches". */
  detail: string | null;
}

export interface BoxType extends OptionBase {
  /** E.g. "EB 90CM". */
  name: string;
  /** E.g. "Eight box". */
  detail: string | null;
}

export interface ColorInput {
  name: string;
  hex: string;
}

export interface StemLengthInput {
  label: string;
  detail: string | null;
}

export interface BoxTypeInput {
  name: string;
  detail: string | null;
}

/** Same as the backend. */
export const OPTION_LIMITS = { name: 40, detail: 60 } as const;

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (value: string): boolean => HEX_COLOR.test(value.trim());

/** How each catalog is named in messages. */
export interface OptionNoun {
  one: string;
  many: string;
}

/** A catalog's rules: validate what's sent, name and sort its options. */
export interface OptionSpec<T extends OptionBase, I> {
  kind: OptionKind;
  noun: OptionNoun;
  normalize(input: I): I;
  /** The option's display name. */
  titleOf(option: T): string;
  /** The order the backend returns them in. */
  compare(a: T, b: T): number;
}

const byText = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });
/** "40 CM" < "50-60 CM" < "100 CM". */
const naturally = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function requiredText(value: string, what: string, code: string): string {
  const text = cleanText(value);
  if (!text) throw new DomainError(`${what} is required`, `${code}_REQUIRED`);
  if (text.length > OPTION_LIMITS.name) {
    throw new DomainError(`${what} can be up to ${OPTION_LIMITS.name} characters`, `${code}_TOO_LONG`);
  }
  return text;
}

function optionalDetail(value: string | null | undefined, what: string): string | null {
  const text = cleanText(value ?? '');
  if (text.length > OPTION_LIMITS.detail) {
    throw new DomainError(`${what} can be up to ${OPTION_LIMITS.detail} characters`, 'OPTION_DETAIL_TOO_LONG');
  }
  return text || null;
}

export const COLOR_SPEC: OptionSpec<Color, ColorInput> = {
  kind: 'colors',
  noun: { one: 'color', many: 'colors' },
  normalize: ({ name, hex }) => {
    const cleanName = requiredText(name, 'Name', 'COLOR_NAME');
    if (!isHexColor(hex)) throw new DomainError('Color must use the #RRGGBB format', 'COLOR_HEX_INVALID');
    return { name: cleanName, hex: hex.trim().toUpperCase() };
  },
  titleOf: (c) => c.name,
  compare: (a, b) => byText(a.name, b.name),
};

export const STEM_LENGTH_SPEC: OptionSpec<StemLength, StemLengthInput> = {
  kind: 'stem-lengths',
  noun: { one: 'stem length', many: 'stem lengths' },
  normalize: ({ label, detail }) => ({
    label: requiredText(label, 'Stem length', 'STEM_LENGTH_LABEL'),
    detail: optionalDetail(detail, 'Detail'),
  }),
  titleOf: (s) => s.label,
  compare: (a, b) => naturally(a.label, b.label),
};

export const BOX_TYPE_SPEC: OptionSpec<BoxType, BoxTypeInput> = {
  kind: 'box-types',
  noun: { one: 'box', many: 'boxes' },
  normalize: ({ name, detail }) => ({
    name: requiredText(name, 'Box name', 'BOX_TYPE_NAME'),
    detail: optionalDetail(detail, 'Description'),
  }),
  titleOf: (b) => b.name,
  compare: (a, b) => byText(a.name, b.name),
};

/** The list in catalog order. */
export function sortOptions<T extends OptionBase>(spec: OptionSpec<T, unknown>, list: readonly T[]): T[] {
  return [...list].sort((a, b) => spec.compare(a, b));
}

/** Warns before the backend rejects it (409). */
export function assertCanDeleteOption<T extends OptionBase>(spec: OptionSpec<T, unknown>, option: T): void {
  if (option.productCount > 0) {
    const who = option.productCount === 1 ? 'Used by 1 product' : `Used by ${option.productCount} products`;
    throw new DomainError(`${who}. Remove it from those products to delete it.`, 'OPTION_IN_USE');
  }
}

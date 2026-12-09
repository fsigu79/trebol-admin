import { DomainError } from '@shared/domain/domain-error';

/**
 * Opciones de las variaciones de un producto: colores, longitudes de tallo y tipos de caja.
 * Son tres catálogos con la misma vida (crear, editar, activar, borrar si nadie los usa);
 * cambia solo qué datos tiene cada opción.
 */
export type OptionKind = 'colors' | 'stem-lengths' | 'box-types';

/** Lo común a las tres. */
export interface OptionBase {
  id: string;
  /** Desactivada: no se ofrece al editar productos. Los productos que ya la tienen la conservan. */
  isActive: boolean;
  /** Cuántos productos la usan: con alguno no se puede borrar. */
  productCount: number;
  updatedAt: Date;
}

export interface Color extends OptionBase {
  name: string;
  /** #RRGGBB */
  hex: string;
}

export interface StemLength extends OptionBase {
  /** Texto libre a propósito: "40 CM", "50-60 CM"… */
  label: string;
  /** P. ej. "16 inches". */
  detail: string | null;
}

export interface BoxType extends OptionBase {
  /** P. ej. "EB 90CM". */
  name: string;
  /** P. ej. "Eight box". */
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

/** Igual que el backend. */
export const OPTION_LIMITS = { name: 40, detail: 60 } as const;

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (value: string): boolean => HEX_COLOR.test(value.trim());

/** Cómo se nombra cada catálogo en los mensajes. */
export interface OptionNoun {
  one: string;
  many: string;
  feminine: boolean;
}

/** Reglas de un catálogo: validar lo que se envía, nombrar y ordenar sus opciones. */
export interface OptionSpec<T extends OptionBase, I> {
  kind: OptionKind;
  noun: OptionNoun;
  normalize(input: I): I;
  /** El nombre visible de la opción. */
  titleOf(option: T): string;
  /** El orden en que el backend las devuelve. */
  compare(a: T, b: T): number;
}

const byText = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });
/** "40 CM" < "50-60 CM" < "100 CM". */
const naturally = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true });

function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function requiredText(value: string, what: string, code: string): string {
  const text = cleanText(value);
  if (!text) throw new DomainError(`${what} es obligatorio`, `${code}_REQUIRED`);
  if (text.length > OPTION_LIMITS.name) {
    throw new DomainError(`${what} admite hasta ${OPTION_LIMITS.name} caracteres`, `${code}_TOO_LONG`);
  }
  return text;
}

function optionalDetail(value: string | null | undefined, what: string): string | null {
  const text = cleanText(value ?? '');
  if (text.length > OPTION_LIMITS.detail) {
    throw new DomainError(`${what} admite hasta ${OPTION_LIMITS.detail} caracteres`, 'OPTION_DETAIL_TOO_LONG');
  }
  return text || null;
}

export const COLOR_SPEC: OptionSpec<Color, ColorInput> = {
  kind: 'colors',
  noun: { one: 'color', many: 'colores', feminine: false },
  normalize: ({ name, hex }) => {
    const cleanName = requiredText(name, 'El nombre', 'COLOR_NAME');
    if (!isHexColor(hex)) throw new DomainError('El color debe tener el formato #RRGGBB', 'COLOR_HEX_INVALID');
    return { name: cleanName, hex: hex.trim().toUpperCase() };
  },
  titleOf: (c) => c.name,
  compare: (a, b) => byText(a.name, b.name),
};

export const STEM_LENGTH_SPEC: OptionSpec<StemLength, StemLengthInput> = {
  kind: 'stem-lengths',
  noun: { one: 'longitud', many: 'longitudes', feminine: true },
  normalize: ({ label, detail }) => ({
    label: requiredText(label, 'La longitud', 'STEM_LENGTH_LABEL'),
    detail: optionalDetail(detail, 'El detalle'),
  }),
  titleOf: (s) => s.label,
  compare: (a, b) => naturally(a.label, b.label),
};

export const BOX_TYPE_SPEC: OptionSpec<BoxType, BoxTypeInput> = {
  kind: 'box-types',
  noun: { one: 'caja', many: 'cajas', feminine: true },
  normalize: ({ name, detail }) => ({
    name: requiredText(name, 'El nombre de la caja', 'BOX_TYPE_NAME'),
    detail: optionalDetail(detail, 'La descripción'),
  }),
  titleOf: (b) => b.name,
  compare: (a, b) => byText(a.name, b.name),
};

/** La lista en el orden del catálogo. */
export function sortOptions<T extends OptionBase>(spec: OptionSpec<T, unknown>, list: readonly T[]): T[] {
  return [...list].sort((a, b) => spec.compare(a, b));
}

/** Aviso antes de que el backend lo rechace (409). */
export function assertCanDeleteOption<T extends OptionBase>(spec: OptionSpec<T, unknown>, option: T): void {
  if (option.productCount > 0) {
    const o = spec.noun.feminine ? 'a' : 'o';
    const who = option.productCount === 1 ? `Un producto l${o} usa` : `${option.productCount} productos l${o} usan`;
    throw new DomainError(`${who}. Quítal${o} de esos productos para poder borrarl${o}.`, 'OPTION_IN_USE');
  }
}

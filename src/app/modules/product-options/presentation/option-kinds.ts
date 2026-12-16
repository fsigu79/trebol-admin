import { Injector, Type } from '@angular/core';
import {
  BoxTypesUseCase,
  ColorsUseCase,
  OptionCatalogUseCase,
  StemLengthsUseCase,
} from '../application/use-cases/option-catalog.use-cases';
import {
  BoxType,
  BoxTypeInput,
  Color,
  ColorInput,
  OptionKind,
  StemLength,
  StemLengthInput,
} from '../domain/models/product-option';

export type AnyOption = Color | StemLength | BoxType;
export type AnyOptionInput = ColorInput | StemLengthInput | BoxTypeInput;
export type AnyOptionCatalog = OptionCatalogUseCase<AnyOption, AnyOptionInput>;

/** Page routes (mounted at /product-options): the product editor links to them too. */
export const PRODUCT_OPTIONS_URLS: Record<OptionKind, string> = {
  colors: '/product-options/colors',
  'stem-lengths': '/product-options/stem-lengths',
  'box-types': '/product-options/box-types',
};

/** Texts and columns for each catalog: the page and the form are the same for all three. */
export interface OptionKindUi {
  title: string;
  description: string;
  icon: string;
  /** "New color", "New box". */
  newLabel: string;
  editLabel: string;
  /** Headers of the list's first two columns. */
  columns: [string, string];
  /** Main column and field ("Color", "Stem length", "Box"). */
  main: { label: string; placeholder: string; hint: string; required: string };
  /** Second column and optional field (not for colors: the hex goes there). */
  detail: { label: string; placeholder: string; hint: string } | null;
  emptyText: string;
}

export const OPTION_KIND_UI: Record<OptionKind, OptionKindUi> = {
  colors: {
    title: 'Colors',
    description: 'The colors a product is offered in. Chosen in the "Variations" card of the product editor.',
    icon: 'palette',
    newLabel: 'New color',
    editLabel: 'Edit color',
    columns: ['Color', 'Code'],
    main: { label: 'Name', placeholder: 'E.g. Red', hint: 'Must be unique.', required: 'Enter a name' },
    detail: null,
    emptyText: 'No colors yet.',
  },
  'stem-lengths': {
    title: 'Stem lengths',
    description: 'The stem lengths a product is offered in. Chosen in the "Variations" card of the product editor.',
    icon: 'ruler-2',
    newLabel: 'New stem length',
    editLabel: 'Edit stem length',
    columns: ['Stem length', 'Detail'],
    main: {
      label: 'Stem length',
      placeholder: 'E.g. 50 CM',
      hint: 'Can be a range, e.g. 50-60 CM',
      required: 'Enter the stem length',
    },
    detail: { label: 'Detail', placeholder: 'E.g. 16 inches', hint: 'Optional.' },
    emptyText: 'No stem lengths yet.',
  },
  'box-types': {
    title: 'Boxes',
    description: 'The box types a product ships in. The product editor sets how many stems each one holds.',
    icon: 'box',
    newLabel: 'New box',
    editLabel: 'Edit box',
    columns: ['Box', 'Description'],
    main: { label: 'Box', placeholder: 'E.g. EB 90CM', hint: 'Must be unique.', required: 'Enter the box name' },
    detail: { label: 'Description', placeholder: 'E.g. Eight box', hint: 'Optional.' },
    emptyText: 'No boxes yet.',
  },
};

const USE_CASES: Record<OptionKind, Type<AnyOptionCatalog>> = {
  colors: ColorsUseCase as Type<AnyOptionCatalog>,
  'stem-lengths': StemLengthsUseCase as Type<AnyOptionCatalog>,
  'box-types': BoxTypesUseCase as Type<AnyOptionCatalog>,
};

/** The catalog's use cases (provideProductOptions() must be on the route). */
export function catalogOf(injector: Injector, kind: OptionKind): AnyOptionCatalog {
  return injector.get(USE_CASES[kind]);
}

/** To show an option from any catalog in a row. */
export interface OptionView {
  title: string;
  /** Hex (colors) or detail (stem lengths and boxes). */
  secondary: string | null;
  /** Colors only: the swatch. */
  hex: string | null;
}

export function viewOf(option: AnyOption): OptionView {
  if ('hex' in option) return { title: option.name, secondary: option.hex, hex: option.hex };
  if ('label' in option) return { title: option.label, secondary: option.detail, hex: null };
  return { title: option.name, secondary: option.detail, hex: null };
}

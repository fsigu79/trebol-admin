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

/** Rutas de las páginas (montadas en /product-options): también las enlaza el editor de productos. */
export const PRODUCT_OPTIONS_URLS: Record<OptionKind, string> = {
  colors: '/product-options/colors',
  'stem-lengths': '/product-options/stem-lengths',
  'box-types': '/product-options/box-types',
};

/** Textos y columnas de cada catálogo: la página y el formulario son los mismos para los tres. */
export interface OptionKindUi {
  title: string;
  description: string;
  icon: string;
  /** "Nuevo color", "Nueva caja". */
  newLabel: string;
  editLabel: string;
  /** Encabezados de las dos primeras columnas de la lista. */
  columns: [string, string];
  /** Columna y campo principal ("Color", "Longitud", "Caja"). */
  main: { label: string; placeholder: string; hint: string; required: string };
  /** Segunda columna y campo opcional (no en colores: ahí va el hex). */
  detail: { label: string; placeholder: string; hint: string } | null;
  emptyText: string;
}

export const OPTION_KIND_UI: Record<OptionKind, OptionKindUi> = {
  colors: {
    title: 'Colores',
    description: 'Los colores en que se ofrece un producto. Se eligen en la tarjeta "Variaciones" del editor de productos.',
    icon: 'palette',
    newLabel: 'Nuevo color',
    editLabel: 'Editar color',
    columns: ['Color', 'Código'],
    main: { label: 'Nombre', placeholder: 'Ej.: Rojo', hint: 'No se puede repetir.', required: 'Escribe un nombre' },
    detail: null,
    emptyText: 'Aún no hay colores.',
  },
  'stem-lengths': {
    title: 'Longitudes',
    description: 'Longitudes de tallo en que se ofrece un producto. Se eligen en la tarjeta "Variaciones" del editor de productos.',
    icon: 'ruler-2',
    newLabel: 'Nueva longitud',
    editLabel: 'Editar longitud',
    columns: ['Longitud', 'Detalle'],
    main: {
      label: 'Longitud',
      placeholder: 'Ej.: 50 CM',
      hint: 'Puede ser un rango, p. ej. 50-60 CM',
      required: 'Escribe la longitud',
    },
    detail: { label: 'Detalle', placeholder: 'Ej.: 16 inches', hint: 'Opcional.' },
    emptyText: 'Aún no hay longitudes.',
  },
  'box-types': {
    title: 'Cajas',
    description: 'Tipos de caja en que se despacha un producto. En el editor de productos se indica cuántos tallos lleva cada una.',
    icon: 'box',
    newLabel: 'Nueva caja',
    editLabel: 'Editar caja',
    columns: ['Caja', 'Descripción'],
    main: { label: 'Caja', placeholder: 'Ej.: EB 90CM', hint: 'No se puede repetir.', required: 'Escribe el nombre de la caja' },
    detail: { label: 'Descripción', placeholder: 'Ej.: Eight box', hint: 'Opcional.' },
    emptyText: 'Aún no hay cajas.',
  },
};

const USE_CASES: Record<OptionKind, Type<AnyOptionCatalog>> = {
  colors: ColorsUseCase as Type<AnyOptionCatalog>,
  'stem-lengths': StemLengthsUseCase as Type<AnyOptionCatalog>,
  'box-types': BoxTypesUseCase as Type<AnyOptionCatalog>,
};

/** Los casos de uso del catálogo (provideProductOptions() debe estar en la ruta). */
export function catalogOf(injector: Injector, kind: OptionKind): AnyOptionCatalog {
  return injector.get(USE_CASES[kind]);
}

/** Para mostrar una opción de cualquier catálogo en una fila. */
export interface OptionView {
  title: string;
  /** Hex (colores) o detalle (longitudes y cajas). */
  secondary: string | null;
  /** Solo colores: la muestra. */
  hex: string | null;
}

export function viewOf(option: AnyOption): OptionView {
  if ('hex' in option) return { title: option.name, secondary: option.hex, hex: option.hex };
  if ('label' in option) return { title: option.label, secondary: option.detail, hex: null };
  return { title: option.name, secondary: option.detail, hex: null };
}

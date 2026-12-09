/** Entrada del menú lateral: un título de sección (`navCap`) o un enlace. */
export interface NavItem {
  navCap?: string;
  displayName?: string;
  route?: string;
  /** Icono Tabler registrado en core/config/tabler-icons.ts (p. ej. 'package'). */
  icon?: string;
  /** Permiso del backend necesario para ver la entrada (p. ej. 'site-content.update'). */
  permission?: string;
  /** Contador junto al nombre: clave de una fuente registrada en NAV_BADGE_SOURCES (p. ej. 'products'). */
  badge?: string;
  external?: boolean;
  disabled?: boolean;
  children?: NavItem[];
}

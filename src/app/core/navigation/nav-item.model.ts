/** Side menu entry: a section title (`navCap`) or a link. */
export interface NavItem {
  navCap?: string;
  displayName?: string;
  route?: string;
  /** Tabler icon registered in core/config/tabler-icons.ts (e.g. 'package'). */
  icon?: string;
  /** Backend permission required to see the entry (e.g. 'site-content.update'). */
  permission?: string;
  /** Counter next to the name: key of a source registered in NAV_BADGE_SOURCES (e.g. 'products'). */
  badge?: string;
  external?: boolean;
  disabled?: boolean;
  children?: NavItem[];
}

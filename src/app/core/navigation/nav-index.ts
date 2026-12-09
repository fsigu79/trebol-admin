import { NavItem } from './nav-item.model';

/** Una página (o acción) del admin a la que se puede ir: para el buscador y la ruta actual. */
export interface NavEntry {
  label: string;
  route: string;
  /** Icono Tabler del menú (p. ej. 'package'). */
  icon?: string;
  /** Dónde está: sección del menú y padres, p. ej. ['Sitio web', 'Home']. */
  trail: string[];
  /** true = es una acción (crear algo), no una página. */
  action?: boolean;
}

/** Acción rápida del botón "Crear" (y del buscador). */
export interface QuickAction {
  label: string;
  route: string;
  /** Icono Tabler. */
  icon: string;
  permission?: string;
}

/** Aplana el menú en entradas navegables, respetando los permisos de cada una. */
export function flattenNav(items: readonly NavItem[], canSee: (permission: string) => boolean): NavEntry[] {
  const entries: NavEntry[] = [];
  let section: string[] = [];
  const visible = (item: NavItem) => !item.permission || canSee(item.permission);

  const walk = (item: NavItem, trail: string[]) => {
    if (!visible(item) || item.external || item.disabled || !item.displayName) return;
    if (item.route) entries.push({ label: item.displayName, route: item.route, icon: item.icon, trail });
    for (const child of item.children ?? []) walk(child, [...trail, item.displayName]);
  };

  for (const item of items) {
    if (item.navCap) {
      section = visible(item) ? [item.navCap] : [];
      continue;
    }
    walk(item, section);
  }
  return entries;
}

/** La entrada de la página actual: la ruta más larga que coincide con la URL (o null). */
export function findCurrent(entries: readonly NavEntry[], url: string): NavEntry | null {
  const path = url.split(/[?#]/)[0];
  let best: NavEntry | null = null;
  for (const entry of entries) {
    if (entry.action) continue;
    const matches = path === entry.route || path.startsWith(entry.route.endsWith('/') ? entry.route : `${entry.route}/`);
    if (matches && (!best || entry.route.length > best.route.length)) best = entry;
  }
  return best;
}

/** Minúsculas y sin tildes, para buscar "certificacion" o "CATALOGO" sin importar cómo se escriba. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Busca por nombre y por ubicación. Primero lo que empieza igual, luego lo que lo contiene. */
export function searchNav(entries: readonly NavEntry[], query: string, limit = 8): NavEntry[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { entry: NavEntry; score: number }[] = [];
  for (const entry of entries) {
    const label = normalizeText(entry.label);
    const haystack = `${label} ${normalizeText(entry.trail.join(' '))}`;
    if (!words.every((word) => haystack.includes(word))) continue;
    const first = words[0];
    const score = label.startsWith(first) ? 0 : label.split(/\s+/).some((w) => w.startsWith(first)) ? 1 : label.includes(first) ? 2 : 3;
    scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.entry.label.localeCompare(b.entry.label))
    .slice(0, limit)
    .map((s) => s.entry);
}

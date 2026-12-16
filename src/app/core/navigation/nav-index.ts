import { NavItem } from './nav-item.model';

/** An admin page (or action) you can go to: for search and the current route. */
export interface NavEntry {
  label: string;
  route: string;
  /** Menu Tabler icon (e.g. 'package'). */
  icon?: string;
  /** Where it lives: menu section and parents, e.g. ['Website', 'Home']. */
  trail: string[];
  /** true = it's an action (create something), not a page. */
  action?: boolean;
}

/** Quick action of the "Create" button (and of search). */
export interface QuickAction {
  label: string;
  route: string;
  /** Tabler icon. */
  icon: string;
  permission?: string;
}

/** Flattens the menu into navigable entries, honoring each one's permissions. */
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

/** The current page's entry: the longest route matching the URL (or null). */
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

/** Lowercase without accents, so "certificacion" or "CATALOGO" match however they are typed. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Searches by name and by location. Prefix matches first, then substring matches. */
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

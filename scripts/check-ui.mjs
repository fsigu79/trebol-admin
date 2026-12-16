#!/usr/bin/env node
/**
 * Checks template markup (.html and `template:` in .ts) with rules that prevent real bugs:
 *
 * - button-type:   every <button> declares type ("button" or "submit"); without it, inside a <form> it submits
 *                  the form (and without [formGroup] it reloads the page).
 * - img-alt:       every <img> has alt (empty if decorative).
 * - icon-label:    icon-only buttons or links (ui-icon-btn, mat-icon-button) have aria-label.
 * - icon-known:    <i-tabler name="..."> uses an icon registered in core/config/tabler-icons.ts
 *                  (otherwise nothing is drawn and there is no error).
 * - icon-size:     <i-tabler> has an icon-14|16|18|20|24|32 class (or size-N! with "!"): regular Tailwind
 *                  utilities don't resize it, its own style wins.
 * - no-hex-color:  no loose colors (bg-[#f5f5f5], style="color:#..."): use the globals.css tokens.
 * - no-inline-style: no style="..." attribute: Tailwind classes or tokens.
 *
 * Not checked: modules/showcase (template reference pages).
 * Usage: node scripts/check-ui.mjs   (exits with code 1 if there are problems)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const APP = join(ROOT, 'src', 'app');
const IGNORED = [join(APP, 'modules', 'showcase')];
const ICON_SIZES = new Set(['icon-14', 'icon-16', 'icon-18', 'icon-20', 'icon-24', 'icon-32']);

/** 'IconStarFilled' → 'star-filled'; 'IconMenu2' → 'menu-2'. */
const toKebab = (name) =>
  name
    .replace(/^Icon/, '')
    .replace(/([a-z])([A-Z0-9])/g, '$1-$2')
    .replace(/([0-9])([A-Z])/g, '$1-$2')
    .toLowerCase();

const registry = readFileSync(join(APP, 'core', 'config', 'tabler-icons.ts'), 'utf8');
const KNOWN_ICONS = new Set([...registry.matchAll(/\b(Icon[A-Za-z0-9]+)\b/g)].map((m) => toKebab(m[1])));

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (IGNORED.some((ignored) => path.startsWith(ignored))) continue;
    if (entry.isDirectory()) yield* files(path);
    else if (/\.(html|ts)$/.test(entry.name) && !entry.name.endsWith('.spec.ts')) yield path;
  }
}

/** The file's templates: the whole .html, or the `template: \`...\`` blocks of a .ts. */
function templatesOf(path, text) {
  if (path.endsWith('.html')) return [{ text, offset: 0 }];
  return [...text.matchAll(/template:\s*`([\s\S]*?)`/g)].map((m) => ({ text: m[1], offset: m.index + m[0].indexOf('`') + 1 }));
}

/** Full opening tag: honors ">" inside quoted values (e.g. [disabled]="a >= b"). */
const tagRe = (names) => new RegExp(`<(?:${names})\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'g');

const lineAt = (text, index) => text.slice(0, index).split('\n').length;
const has = (tag, attr) => new RegExp(`(^|\\s)(\\[?(attr\\.)?${attr}\\]?)\\s*=`).test(tag);
const classOf = (tag) => (tag.match(/\sclass="([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean);

const problems = [];

for (const path of files(APP)) {
  const source = readFileSync(path, 'utf8');
  const where = (index) => `${relative(ROOT, path).split(sep).join('/')}:${lineAt(source, index)}`;
  const report = (rule, index, message) => problems.push(`${where(index)}  [${rule}] ${message}`);

  for (const { text, offset } of templatesOf(path, source)) {
    for (const m of text.matchAll(tagRe('button'))) {
      if (!has(m[0], 'type')) report('button-type', offset + m.index, 'missing type="button" (or "submit")');
    }

    for (const m of text.matchAll(tagRe('img'))) {
      if (!has(m[0], 'alt')) report('img-alt', offset + m.index, 'missing alt (alt="" if decorative)');
    }

    for (const m of text.matchAll(tagRe('button|a'))) {
      const tag = m[0];
      const iconOnly = classOf(tag).includes('ui-icon-btn') || /\smat-icon-button\b/.test(tag);
      if (iconOnly && !has(tag, 'aria-label')) report('icon-label', offset + m.index, 'icon-only button without aria-label');
    }

    for (const m of text.matchAll(tagRe('i-tabler'))) {
      const tag = m[0];
      const name = tag.match(/\sname="([^"]+)"/)?.[1];
      if (name && !KNOWN_ICONS.has(name)) report('icon-known', offset + m.index, `icon "${name}" not registered in tabler-icons.ts`);
      const sized = (c) => ICON_SIZES.has(c.replace(/!$/, '')) || /^size-[\d.]+!$/.test(c); // size-4! wins too
      if (!classOf(tag).some(sized)) {
        report('icon-size', offset + m.index, `missing size (${[...ICON_SIZES].join(', ')})`);
      }
    }

    for (const m of text.matchAll(/-\[#[0-9a-fA-F]{3,8}\]|style="[^"]*#[0-9a-fA-F]{3,8}/g)) {
      report('no-hex-color', offset + m.index, `loose color "${m[0]}": use a token (bg-surface-muted, text-ink…)`);
    }

    for (const m of text.matchAll(/\sstyle="[^"]*"/g)) {
      report('no-inline-style', offset + m.index, 'style attribute: use Tailwind classes');
    }
  }

  // Menu and quick action icons (plain text, not a template).
  if (/core[\\/]navigation[\\/](menu-items|quick-actions)\.ts$/.test(path)) {
    for (const m of source.matchAll(/\bicon:\s*'([^']+)'/g)) {
      if (!KNOWN_ICONS.has(m[1])) report('icon-known', m.index, `icon "${m[1]}" not registered in tabler-icons.ts`);
    }
  }
}

if (problems.length) {
  console.error(`\n✗ Markup: ${problems.length} problem(s)\n`);
  for (const p of problems) console.error(`  • ${p}`);
  console.error('');
  process.exit(1);
}
console.log('✓ Markup: buttons with type, images with alt, icons registered and sized, no loose colors');

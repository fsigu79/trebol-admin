#!/usr/bin/env node
/**
 * Revisa el maquetado de las plantillas (.html y `template:` en .ts) con reglas que evitan errores reales:
 *
 * - button-type:   todo <button> declara type ("button" o "submit"); sin él, dentro de un <form> envía
 *                  el formulario (y sin [formGroup] recarga la página).
 * - img-alt:       toda <img> tiene alt (vacío si es decorativa).
 * - icon-label:    los botones o enlaces solo con icono (ui-icon-btn, mat-icon-button) tienen aria-label.
 * - icon-known:    <i-tabler name="..."> usa un icono registrado en core/config/tabler-icons.ts
 *                  (si no, no se dibuja nada y no hay error).
 * - icon-size:     <i-tabler> lleva una clase icon-14|16|18|20|24|32 (o size-N! con "!"): las utilidades
 *                  normales de Tailwind no lo redimensionan, su estilo propio gana.
 * - no-hex-color:  sin colores sueltos (bg-[#f5f5f5], style="color:#..."): se usan los tokens de globals.css.
 * - no-inline-style: sin atributo style="...": clases de Tailwind o tokens.
 *
 * Fuera de revisión: modules/showcase (páginas de referencia de la plantilla).
 * Uso: node scripts/check-ui.mjs   (sale con código 1 si hay problemas)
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

/** Las plantillas del archivo: todo el .html, o los `template: \`...\`` de un .ts. */
function templatesOf(path, text) {
  if (path.endsWith('.html')) return [{ text, offset: 0 }];
  return [...text.matchAll(/template:\s*`([\s\S]*?)`/g)].map((m) => ({ text: m[1], offset: m.index + m[0].indexOf('`') + 1 }));
}

/** Etiqueta de apertura completa: respeta ">" dentro de valores entre comillas (p. ej. [disabled]="a >= b"). */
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
      if (!has(m[0], 'type')) report('button-type', offset + m.index, 'falta type="button" (o "submit")');
    }

    for (const m of text.matchAll(tagRe('img'))) {
      if (!has(m[0], 'alt')) report('img-alt', offset + m.index, 'falta alt (alt="" si es decorativa)');
    }

    for (const m of text.matchAll(tagRe('button|a'))) {
      const tag = m[0];
      const iconOnly = classOf(tag).includes('ui-icon-btn') || /\smat-icon-button\b/.test(tag);
      if (iconOnly && !has(tag, 'aria-label')) report('icon-label', offset + m.index, 'botón de solo icono sin aria-label');
    }

    for (const m of text.matchAll(tagRe('i-tabler'))) {
      const tag = m[0];
      const name = tag.match(/\sname="([^"]+)"/)?.[1];
      if (name && !KNOWN_ICONS.has(name)) report('icon-known', offset + m.index, `icono "${name}" no registrado en tabler-icons.ts`);
      const sized = (c) => ICON_SIZES.has(c.replace(/!$/, '')) || /^size-[\d.]+!$/.test(c); // size-4! también gana
      if (!classOf(tag).some(sized)) {
        report('icon-size', offset + m.index, `falta el tamaño (${[...ICON_SIZES].join(', ')})`);
      }
    }

    for (const m of text.matchAll(/-\[#[0-9a-fA-F]{3,8}\]|style="[^"]*#[0-9a-fA-F]{3,8}/g)) {
      report('no-hex-color', offset + m.index, `color suelto "${m[0]}": usa un token (bg-surface-muted, text-ink…)`);
    }

    for (const m of text.matchAll(/\sstyle="[^"]*"/g)) {
      report('no-inline-style', offset + m.index, 'atributo style: usa clases de Tailwind');
    }
  }

  // Iconos del menú y de las acciones rápidas (texto, no plantilla).
  if (/core[\\/]navigation[\\/](menu-items|quick-actions)\.ts$/.test(path)) {
    for (const m of source.matchAll(/\bicon:\s*'([^']+)'/g)) {
      if (!KNOWN_ICONS.has(m[1])) report('icon-known', m.index, `icono "${m[1]}" no registrado en tabler-icons.ts`);
    }
  }
}

if (problems.length) {
  console.error(`\n✗ Maquetado: ${problems.length} problema(s)\n`);
  for (const p of problems) console.error(`  • ${p}`);
  console.error('');
  process.exit(1);
}
console.log('✓ Maquetado: botones con type, imágenes con alt, iconos registrados y con tamaño, sin colores sueltos');

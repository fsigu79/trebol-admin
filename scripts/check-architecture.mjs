#!/usr/bin/env node
/**
 * Verifica la regla de dependencias de la arquitectura hexagonal:
 *
 *   presentation ──► application ──► domain ◄── infrastructure
 *
 * - domain y application: TypeScript puro (sin Angular, RxJS, ni capas externas).
 * - presentation: habla con casos de uso; nunca importa adaptadores (infrastructure).
 * - infrastructure: no importa presentation.
 * - entre módulos solo se importa la API pública del otro (modules/<m>/public-api.ts),
 *   que decide qué expone (p. ej. el formulario de categoría para el editor de productos).
 * - core y shared no dependen de modules.
 *
 * Uso: node scripts/check-architecture.mjs   (sale con código 1 si hay violaciones)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const APP = join(ROOT, 'src', 'app');
const ALIASES = {
  '@core/': join(APP, 'core'),
  '@shared/': join(APP, 'shared'),
  '@modules/': join(APP, 'modules'),
  '@env/': join(ROOT, 'src', 'environments'),
};
const LAYERS = ['domain', 'application', 'infrastructure', 'presentation'];
const FRAMEWORK = [/^@angular\//, /^rxjs(\/|$)/, /^@ngx-/, /^ngx-/, /^ng-/, /^angular-/];

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );

/** Ubica un archivo: área (core | shared | modules), módulo y capa. */
function locate(file) {
  const parts = relative(APP, file).split(sep);
  if (parts[0] === 'modules') {
    return { area: 'modules', module: parts[1], layer: LAYERS.find((l) => parts[2] === l) ?? null };
  }
  if (parts[0] === 'core' || parts[0] === 'shared') {
    return { area: parts[0], module: null, layer: LAYERS.find((l) => parts[1] === l) ?? null };
  }
  return { area: 'root', module: null, layer: null };
}

/** La ruta con su extensión .ts (los imports la omiten). */
const withExtension = (path) => (path.endsWith('.ts') ? path : `${path}.ts`);

/** Devuelve la ruta absoluta del import, o null si es un paquete npm. */
function resolveSpecifier(spec, fromFile) {
  for (const [alias, target] of Object.entries(ALIASES)) {
    if (spec.startsWith(alias)) return join(target, spec.slice(alias.length));
  }
  if (spec.startsWith('.')) return resolve(dirname(fromFile), spec);
  return null;
}

const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const violations = [];

for (const file of walk(APP)) {
  const source = locate(file);
  const isSpec = file.endsWith('.spec.ts');
  const text = readFileSync(file, 'utf8');

  for (const match of text.matchAll(IMPORT_RE)) {
    const spec = match[1] ?? match[2];
    const report = (rule) =>
      violations.push(`${relative(ROOT, file).split(sep).join('/')}\n    importa '${spec}'\n    ✗ ${rule}`);

    const target = resolveSpecifier(spec, file);
    const isPure = source.layer === 'domain' || source.layer === 'application';

    if (!target) {
      // Paquete npm. Los specs pueden usar utilidades de test.
      if (isPure && !isSpec && FRAMEWORK.some((re) => re.test(spec))) {
        report(`${source.layer} debe ser TypeScript puro (sin Angular, RxJS ni librerías de UI)`);
      }
      continue;
    }

    const dest = target.startsWith(APP) ? locate(target) : { area: 'env', module: null, layer: null };

    if (isPure && dest.area === 'env') {
      report(`${source.layer} no lee environment; recibe la configuración por un puerto`);
    }
    if ((source.area === 'core' || source.area === 'shared') && dest.area === 'modules') {
      report(`${source.area} no puede depender de modules`);
    }
    if (source.layer === 'domain' && dest.layer && dest.layer !== 'domain') {
      report(`domain solo puede importar domain (importa ${dest.layer})`);
    }
    if (source.layer === 'domain' && dest.area === 'core') {
      report('domain no puede depender de core');
    }
    if (source.layer === 'application' && (dest.layer === 'infrastructure' || dest.layer === 'presentation')) {
      report(`application no puede importar ${dest.layer}`);
    }
    if (source.layer === 'application' && dest.area === 'core') {
      report('application no puede depender de core (Angular); usa un puerto');
    }
    if (source.layer === 'presentation' && dest.layer === 'infrastructure') {
      report('presentation usa casos de uso, no adaptadores (registra los providers en <modulo>.routes.ts)');
    }
    if (source.layer === 'infrastructure' && dest.layer === 'presentation') {
      report('infrastructure no puede importar presentation');
    }
    if (
      source.area === 'modules' &&
      dest.area === 'modules' &&
      source.module !== dest.module &&
      !/[\\/]public-api\.ts$/.test(withExtension(target))
    ) {
      report(`entre módulos solo se usa su API pública: '@modules/${dest.module}/public-api'`);
    }
  }
}

if (violations.length) {
  console.error(`\n✗ Arquitectura: ${violations.length} violación(es)\n`);
  for (const v of violations) console.error(`  • ${v}\n`);
  process.exit(1);
}
console.log('✓ Arquitectura hexagonal: sin violaciones en la regla de dependencias');

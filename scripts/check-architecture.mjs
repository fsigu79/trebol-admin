#!/usr/bin/env node
/**
 * Checks the dependency rule of the hexagonal architecture:
 *
 *   presentation ──► application ──► domain ◄── infrastructure
 *
 * - domain and application: pure TypeScript (no Angular, RxJS or outer layers).
 * - presentation: talks to use cases; never imports adapters (infrastructure).
 * - infrastructure: does not import presentation.
 * - across modules, only the other module's public API is imported (modules/<m>/public-api.ts),
 *   which decides what it exposes (e.g. the category form for the product editor).
 * - core and shared don't depend on modules.
 *
 * Usage: node scripts/check-architecture.mjs   (exits with code 1 if there are violations)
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

/** Locates a file: area (core | shared | modules), module and layer. */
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

/** The path with its .ts extension (imports omit it). */
const withExtension = (path) => (path.endsWith('.ts') ? path : `${path}.ts`);

/** Returns the import's absolute path, or null if it's an npm package. */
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
      violations.push(`${relative(ROOT, file).split(sep).join('/')}\n    imports '${spec}'\n    ✗ ${rule}`);

    const target = resolveSpecifier(spec, file);
    const isPure = source.layer === 'domain' || source.layer === 'application';

    if (!target) {
      // npm package. Specs may use test utilities.
      if (isPure && !isSpec && FRAMEWORK.some((re) => re.test(spec))) {
        report(`${source.layer} must be pure TypeScript (no Angular, RxJS or UI libraries)`);
      }
      continue;
    }

    const dest = target.startsWith(APP) ? locate(target) : { area: 'env', module: null, layer: null };

    if (isPure && dest.area === 'env') {
      report(`${source.layer} doesn't read environment; it receives configuration through a port`);
    }
    if ((source.area === 'core' || source.area === 'shared') && dest.area === 'modules') {
      report(`${source.area} can't depend on modules`);
    }
    if (source.layer === 'domain' && dest.layer && dest.layer !== 'domain') {
      report(`domain can only import domain (imports ${dest.layer})`);
    }
    if (source.layer === 'domain' && dest.area === 'core') {
      report("domain can't depend on core");
    }
    if (source.layer === 'application' && (dest.layer === 'infrastructure' || dest.layer === 'presentation')) {
      report(`application can't import ${dest.layer}`);
    }
    if (source.layer === 'application' && dest.area === 'core') {
      report("application can't depend on core (Angular); use a port");
    }
    if (source.layer === 'presentation' && dest.layer === 'infrastructure') {
      report('presentation uses use cases, not adapters (register the providers in <module>.routes.ts)');
    }
    if (source.layer === 'infrastructure' && dest.layer === 'presentation') {
      report("infrastructure can't import presentation");
    }
    if (
      source.area === 'modules' &&
      dest.area === 'modules' &&
      source.module !== dest.module &&
      !/[\\/]public-api\.ts$/.test(withExtension(target))
    ) {
      report(`across modules only the public API is used: '@modules/${dest.module}/public-api'`);
    }
  }
}

if (violations.length) {
  console.error(`\n✗ Architecture: ${violations.length} violation(s)\n`);
  for (const v of violations) console.error(`  • ${v}\n`);
  process.exit(1);
}
console.log('✓ Hexagonal architecture: no dependency rule violations');

#!/usr/bin/env node
/**
 * Lanza `ng test` normalizando la letra de unidad en Windows.
 * Si la terminal abre el proyecto como `c:\...` (minúscula), Vitest carga dos copias
 * de sí mismo y falla con "Vitest failed to find the runner".
 */
import { spawnSync } from 'node:child_process';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const { status } = spawnSync('npx', ['ng', 'test', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
  shell: true,
});
process.exit(status ?? 1);

#!/usr/bin/env node
/**
 * Runs `ng test` normalizing the drive letter on Windows.
 * If the terminal opens the project as `c:\...` (lowercase), Vitest loads two copies
 * of itself and fails with "Vitest failed to find the runner".
 */
import { spawnSync } from 'node:child_process';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const { status } = spawnSync('npx', ['ng', 'test', ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
  shell: true,
});
process.exit(status ?? 1);

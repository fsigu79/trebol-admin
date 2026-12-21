import { NavigationError } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { STALE_DEPLOY_RELOAD_KEY, isStaleChunkError, reloadOnStaleDeploy } from './stale-deploy';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
const chunkError = new TypeError(
  'Failed to fetch dynamically imported module: https://trebol-admin.vercel.app/chunk-REELNFET.js',
);

describe('stale deploy', () => {
  it('recognizes missing lazy chunks and nothing else', () => {
    expect(isStaleChunkError(chunkError)).toBe(true);
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleChunkError(new Error('Http failure response'))).toBe(false);
    expect(isStaleChunkError(undefined)).toBe(false);
  });

  it('loads the destination again once; a second failure right after does not loop', () => {
    const storage = memoryStorage();
    const go = vi.fn();
    let time = 100_000;
    const event = new NavigationError(1, '/products/p1', chunkError);

    reloadOnStaleDeploy(event, storage, go, () => time);
    expect(go).toHaveBeenCalledWith('/products/p1');
    expect(storage.getItem(STALE_DEPLOY_RELOAD_KEY)).toBe('100000');

    time += 2_000;
    reloadOnStaleDeploy(event, storage, go, () => time);
    expect(go).toHaveBeenCalledTimes(1);

    time += 20_000;
    reloadOnStaleDeploy(event, storage, go, () => time);
    expect(go).toHaveBeenCalledTimes(2);
  });

  it('other navigation errors are left alone', () => {
    const go = vi.fn();
    reloadOnStaleDeploy(new NavigationError(1, '/x', new Error('boom')), memoryStorage(), go);
    expect(go).not.toHaveBeenCalled();
  });
});

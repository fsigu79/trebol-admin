import { NavigationError } from '@angular/router';

/**
 * After a new deploy, a tab opened before it still asks for the old lazy chunks, which no longer
 * exist (Vercel answers them with index.html). Navigating then fails with "Failed to fetch
 * dynamically imported module". Loading that URL again fetches the new version.
 */
const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

/** Last reload, to avoid a loop if the chunk is really broken. */
export const STALE_DEPLOY_RELOAD_KEY = 'trebol-admin:stale-deploy-reload';
const RETRY_AFTER_MS = 10_000;

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return CHUNK_ERROR.test(message);
}

/**
 * For `withNavigationErrorHandler`: on a stale chunk, loads the destination URL in full
 * (once every few seconds at most). Other errors go on as usual.
 */
export function reloadOnStaleDeploy(
  event: NavigationError,
  storage: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage,
  go: (url: string) => void = (url) => location.assign(url),
  now: () => number = Date.now,
): void {
  if (!isStaleChunkError(event.error)) return;
  const last = Number(storage.getItem(STALE_DEPLOY_RELOAD_KEY) ?? 0);
  if (now() - last < RETRY_AFTER_MS) return;
  storage.setItem(STALE_DEPLOY_RELOAD_KEY, String(now()));
  go(event.url);
}

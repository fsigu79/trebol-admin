import { DomainError } from './domain-error';

/** Ids in the new order after moving the item from `from` to `to` (indexes within the list). */
export function moveItem(ids: readonly string[], from: number, to: number): string[] {
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length) {
    throw new DomainError("Can't move the item outside the list", 'MOVE_OUT_OF_RANGE');
  }
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

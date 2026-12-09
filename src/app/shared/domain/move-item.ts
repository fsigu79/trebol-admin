import { DomainError } from './domain-error';

/** Ids en el nuevo orden tras mover el elemento de `from` a `to` (índices dentro de la lista). */
export function moveItem(ids: readonly string[], from: number, to: number): string[] {
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length) {
    throw new DomainError('No se puede mover el elemento fuera de la lista', 'MOVE_OUT_OF_RANGE');
  }
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

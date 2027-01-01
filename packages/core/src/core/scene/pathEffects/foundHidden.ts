/**
 * Which of a path effect's sources were hidden before it hid them. The effect
 * names them by node id, and only those it still reads count, so a retarget
 * of its `dependsOn` needs no matching write to its data. An effect saved
 * before 2026-12-31 names them by position in its sources instead.
 */
import { sameList } from '@weasel-js/registry';
import type { PathEffect } from './effects';
import type { NodeId } from '@weasel-js/routing';

/** Those of `sources` that `effect` found hidden. */
export function foundHiddenIn(effect: PathEffect, sources: readonly NodeId[]): NodeId[] {
  const found: readonly (string | number)[] = effect.foundHidden ?? [];
  return found.length === 0 ? [] : sources.filter((id, at) => found.includes(id) || found.includes(at));
}

/** `effect` recording `found` as the sources it found hidden; `effect` itself where it records just those. */
export function withFoundHidden(effect: PathEffect, found: readonly NodeId[]): PathEffect {
  if (sameList(effect.foundHidden ?? [], found)) return effect;
  const { foundHidden: _held, ...bare } = effect;
  return (found.length === 0 ? bare : { ...bare, foundHidden: [...found] }) as PathEffect;
}

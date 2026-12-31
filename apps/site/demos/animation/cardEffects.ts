import { useEffect, type RefObject } from 'react';
import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

export interface CardEffect { scale: number; alpha: number }

/** Drops a card's entry from `effects` once the scene no longer holds the card. */
export function usePruneCardEffects(
  scene: { subscribe(fn: () => void): () => void; get(id: NodeId): unknown },
  effects: RefObject<Map<string, CardEffect>>,
): void {
  useEffect(() => scene.subscribe(() => {
    for (const id of effects.current.keys()) {
      if (!scene.get(asNodeId(id))) effects.current.delete(id);
    }
  }), [scene, effects]);
}

/** Applies `write` to the card's entry if it still has one, so a tween outliving its card leaves nothing behind. */
export function updateCardEffect(
  effects: Map<string, CardEffect>,
  id: string,
  write: (e: CardEffect) => void,
): void {
  const e = effects.get(id);
  if (e) write(e);
}

import { useCallback, type RefObject } from 'react';
import { useKeyState } from '@weasel-js/core';
import type { Input } from './physics';

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const JUMP = ['Space', 'KeyW', 'ArrowUp'];
const OWNED = [...LEFT, ...RIGHT, ...JUMP];

/** Reads one simulation step's input from keys typed while focus is inside `target`, so the page still scrolls
 *  with focus anywhere else. Call it once per step: the jump press is taken by the step that reads it. */
export function usePlatformerInput(target: RefObject<HTMLElement | null>): () => Input {
  const keys = useKeyState({ target, preventDefault: OWNED });
  return useCallback(
    () => ({
      left: keys.isDown(LEFT),
      right: keys.isDown(RIGHT),
      jumpHeld: keys.isDown(JUMP),
      jumpPressed: keys.take(JUMP),
    }),
    [keys],
  );
}

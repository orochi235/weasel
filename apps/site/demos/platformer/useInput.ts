import { useCallback, type RefObject } from 'react';
import { useKeyState } from '@weasel-js/core';
import type { Input } from './physics';

// Codes name a key's place, not its letter: on a French keyboard these are Q, D, and Z.
const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const JUMP = ['Space', 'KeyW', 'ArrowUp'];
const OWNED = [...LEFT, ...RIGHT, ...JUMP];

const NONE: Input = { left: false, right: false, jumpHeld: false, jumpPressed: false };

/** Reads one simulation step's input from keys typed while focus is inside `target`, so the page still scrolls
 *  with focus anywhere else. `target` holds the canvas and no other control, whose keys it would take. Call it once per step: the jump press is taken by the step that reads it. A key held in a
 *  chord with Ctrl, Alt or Meta is a shortcut, and moves nothing. */
export function usePlatformerInput(target: RefObject<HTMLElement | null>): () => Input {
  const keys = useKeyState({ target, preventDefault: OWNED });
  return useCallback(
    () => {
      // Taken in a chord too, so the press is spent rather than fired once the modifier is up.
      const jumpPressed = keys.take(JUMP);
      const { ctrl, alt, meta } = keys.modifiers();
      if (ctrl || alt || meta) return NONE;
      return { left: keys.isDown(LEFT), right: keys.isDown(RIGHT), jumpHeld: keys.isDown(JUMP), jumpPressed };
    },
    [keys],
  );
}

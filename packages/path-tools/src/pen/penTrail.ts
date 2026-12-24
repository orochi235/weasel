/** The pen's rubber band and close hint, trailing the `pointer` dep while a path is in progress. */
import { snapMods, type ModifierState, type PointSnap } from '@weasel-js/core';
import { matchModifiers } from '@weasel-js/gestures';
import type { ActionDeps } from '@weasel-js/routing';
import { createPointerFollower } from '@weasel-js/editing';
import { canFinishByClick, FINISH_CLICK_MODS } from './penScratch';
import { NO_KEYS, placeAt } from './penTargets';
import type { PenScratch } from './usePenTool';

export interface PenTrail {
  /** Repaint after a scratch change. */
  refresh(): void;
  /** The same, following `deps`' pointer from here on. */
  update(deps: ActionDeps): void;
  stop(): void;
}

/** Whether a click with `keys` held finishes the path open, wherever it lands. */
const clickFinishes = (s: PenScratch, keys: ModifierState): boolean => canFinishByClick(s)
  && matchModifiers({ altKey: keys.alt, ctrlKey: keys.ctrl, metaKey: keys.meta, shiftKey: keys.shift }, FINISH_CLICK_MODS);

/** Keeps `s.cursor` and `s.closeHintActive` on where a press at the pointer
 *  would land (`placeAt`), the hint off while a click would finish the path
 *  open instead, snapped through `snaps` about the last anchor with the
 *  modifiers held, and calls `repaint` after each change, a modifier's included. `closePx` is read on every move. */
export function createPenTrail(s: PenScratch, snaps: PointSnap, closePx: () => number, repaint: () => void): PenTrail {
  // The deps last followed through.
  let followed: ActionDeps | undefined;
  const follower = createPointerFollower(() => track());
  const track = (): void => {
    if (!s.current) {
      follower.unfollow();
      followed = undefined;
    }
    const at = follower.pointer()?.get() ?? null;
    const view = at && followed?.rootView?.viewFor?.(at.viewId);
    const deps = view && followed ? { ...followed, view } : followed;
    const keys = follower.held()?.get() ?? NO_KEYS;
    // A handle drag snaps through its own session, and hides the rubber band.
    let snapped = false;
    const landing = at && s.draggingHandleAt === null
      ? placeAt(s, deps ?? {}, at.world.x, at.world.y, closePx(), (p) => {
        snapped = true;
        return snaps.trail(followed?.snap, p, at.viewId, s.current?.anchors.at(-1), snapMods({ modifiers: keys }));
      })
      : null;
    if (!snapped) snaps.stop();
    s.cursor = !at ? null : landing ? { x: landing.x, y: landing.y } : { ...at.world };
    s.closeHintActive = landing !== null && landing.closes && !clickFinishes(s, keys);
    repaint();
  };
  return {
    refresh: track,
    update(deps) {
      followed = deps;
      follower.follow(deps.pointer, deps.heldModifiers);
      track();
    },
    stop() {
      follower.unfollow();
      followed = undefined;
      snaps.stop();
      repaint();
    },
  };
}

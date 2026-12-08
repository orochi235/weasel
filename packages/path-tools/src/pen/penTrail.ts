/** The pen's rubber band and close hint, trailing the `pointer` dep while a path is in progress. */
import type { PointSnap } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { createPointerFollower } from '@weasel-js/editing';
import { placeAt } from './penTargets';
import type { PenScratch } from './usePenTool';

export interface PenTrail {
  /** Repaint after a scratch change. */
  refresh(): void;
  /** The same, following `deps`' pointer from here on. */
  update(deps: ActionDeps): void;
  stop(): void;
}

/** Keeps `s.cursor` and `s.closeHintActive` on where a press at the pointer
 *  would land (`placeAt`), snapped through `snaps` about the last anchor, and
 *  calls `repaint` after each change. `closePx` is read on every move. */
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
    // A handle drag snaps through its own session, and hides the rubber band.
    let snapped = false;
    const landing = at && s.draggingHandleAt === null
      ? placeAt(s, deps ?? {}, at.world.x, at.world.y, closePx(), (p) => {
        snapped = true;
        return snaps.trail(followed?.snap, p, s.current?.anchors.at(-1));
      })
      : null;
    if (!snapped) snaps.stop();
    s.cursor = !at ? null : landing ? { x: landing.x, y: landing.y } : { ...at.world };
    s.closeHintActive = landing?.closes ?? false;
    repaint();
  };
  return {
    refresh: track,
    update(deps) {
      followed = deps;
      follower.follow(deps.pointer);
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

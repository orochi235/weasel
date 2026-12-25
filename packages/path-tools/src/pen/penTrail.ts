/** The pen's rubber band and close hint, trailing the `pointer` dep while a path is in progress. */
import { snapMods, type PointSnap } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { createPointerFollower } from '@weasel-js/editing';
import { keysMatch } from '../shared/keysMatch';
import { canFinishByClick, FINISH_CLICK_MODS } from './penScratch';
import { draftFrame, intoDraft, NO_KEYS, placeAt, snapInPlane } from './penTargets';
import { PEN_CLOSE_HIT_PX } from './penPreviewLayer';
import type { PenScratch } from './usePenTool';

export interface PenTrail {
  /** Repaint after a scratch change. */
  refresh(): void;
  /** The same, following `deps`' pointer from here on. */
  update(deps: ActionDeps): void;
  stop(): void;
  /** How near the first anchor, in screen px, a press closes the subpath. */
  closePx(): number;
  /** Set that reach, aiming the hint of a path in progress again. */
  reach(px: number): void;
}

/** Keeps `s.cursor` and `s.closeHintActive` on where a press at the pointer
 *  would land (`placeAt`), the hint off while a click would finish the path
 *  open instead, snapped through `snaps` about the last anchor with the
 *  modifiers held, and calls `repaint` after each change, a modifier's included. */
export function createPenTrail(s: PenScratch, snaps: PointSnap, repaint: () => void): PenTrail {
  let closePx = PEN_CLOSE_HIT_PX;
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
    // The pointer is in its view's camera world; the draft, and so the cursor, in the draft's plane.
    const frame = draftFrame(deps ?? {}, s.plane);
    // A handle drag snaps through its own session, and hides the rubber band.
    let snapped = false;
    const landing = at && s.draggingHandleAt === null
      ? placeAt(s, deps ?? {}, frame, at.world, closePx, (p) => {
        snapped = true;
        const snap = snapInPlane(followed?.snap, deps?.view, s.plane);
        return snaps.trail(snap, p, at.viewId, s.current?.anchors.at(-1), snapMods({ modifiers: keys }));
      })
      : null;
    if (!snapped) snaps.stop();
    s.cursor = !at ? null : landing ? { x: landing.x, y: landing.y } : intoDraft(frame, at.world);
    s.closeHintActive = landing !== null && landing.closes && !(canFinishByClick(s) && keysMatch(keys, FINISH_CLICK_MODS));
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
    closePx: () => closePx,
    reach(px) {
      closePx = px;
      if (s.current) track();
    },
  };
}

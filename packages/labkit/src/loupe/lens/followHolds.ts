import type { PoseHold, RectPose } from '@weasel-js/core';
import { watchMoves } from '../watchMoves';
import type { LensAttachment } from './LensOverlay';
import { aimAt, lensIdsOf, settingsOf } from './lensScene';
import type { LensScene, LoupePoint } from './lensTypes';

const samePose = (a: RectPose, b: RectPose): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** The Follow holds an api keeps: each held lens's pose override, published again as its aim, size or camera moves. */
export function createFollowHolds<C>(
  scene: LensScene<C>,
  attachmentOf: () => LensAttachment | undefined,
  frameOf: () => HTMLElement | null,
  toScene: (client: LoupePoint, frame: HTMLElement) => LoupePoint | null,
) {
  // Each held lens, and the aim it was held under: the hold is on the node that aim moves. The pointer is kept in
  // client px, so a camera move re-projects a pointer that has not moved.
  const holds = new Map<
    string,
    {
      hold: PoseHold<RectPose>;
      aim: string | undefined;
      client: LoupePoint;
      /** The pose this hold last published, and on which node. */
      set?: { id: string; pose: RectPose };
    }
  >();
  let disposed = false;
  // Subscribed only while a lens is held, so an api a host drops leaves no listener on a scene that outlives it.
  let unsubscribe: (() => void) | null = null;
  let watchedAttachment: LensAttachment | undefined;
  let offAttachment: (() => void) | undefined;
  let watchedFrame: HTMLElement | null = null;
  let offFrame: (() => void) | undefined;
  const release = (lensId: string) => {
    const held = holds.get(lensId);
    holds.delete(lensId);
    if (holds.size === 0) {
      unsubscribe?.();
      unsubscribe = null;
      offAttachment?.();
      offAttachment = undefined;
      watchedAttachment = undefined;
      offFrame?.();
      offFrame = undefined;
      watchedFrame = null;
    }
    held?.hold.drop();
  };
  // An undo, a redo or a write from outside the actions can also change a held lens's aim, a new factor or a body's
  // previewed resize the size of the patch a held reticle marks, and the host's camera where a still pointer lands.
  const refresh = () => {
    for (const [lensId, { aim }] of [...holds]) {
      if (settingsOf(scene, lensId)?.aim !== aim) release(lensId);
      else hold(lensId);
    }
  };
  const watchAttachment = () => {
    const attachment = attachmentOf();
    if (watchedAttachment === attachment) return;
    offAttachment?.();
    watchedAttachment = attachment;
    offAttachment = attachment?.subscribe(refresh);
  };
  const watchFrame = () => {
    const frame = frameOf();
    if (watchedFrame === frame) return;
    offFrame?.();
    watchedFrame = frame;
    offFrame = frame ? watchMoves(frame, refresh) : undefined;
  };
  const watch = () => {
    if (unsubscribe !== null) return;
    const offScene = scene.subscribe(refresh);
    const offOverrides = scene.overrides.subscribe(refresh);
    unsubscribe = () => {
      offScene();
      offOverrides();
    };
    watchAttachment();
  };
  const hold = (lensId: string) => {
    const held = holds.get(lensId);
    const frame = frameOf();
    const at = held && frame && toScene(held.client, frame);
    if (!held || !at) return;
    const ids = held.aim === 'glass' ? lensIdsOf(scene, `${lensId}:body`) : null;
    const bodyBase = ids && held.hold.others().get(ids.body);
    const aimed = aimAt(scene, lensId, at, bodyBase || undefined);
    if (!aimed) return;
    // Against this hold's own pose, not the folded one: another writer's matching pose would leave it unpublished.
    if (held.set?.id === aimed.id && samePose(held.set.pose, aimed.pose)) return;
    held.set = aimed;
    held.hold.set([[aimed.id as never, aimed.pose]]);
  };
  const api = {
    follow(lensId: string, client: LoupePoint) {
      const frame = frameOf();
      const at = !disposed && frame ? toScene(client, frame) : null;
      if (at === null || aimAt(scene, lensId, at) === null) return;
      const held = holds.get(lensId);
      if (held) {
        held.client = client;
        if (held.set && !scene.overrides.has(held.set.id as never)) held.set = undefined;
      } else
        holds.set(lensId, {
          hold: scene.overrides.hold(),
          aim: settingsOf(scene, lensId)?.aim,
          client,
        });
      watch();
      watchFrame();
      hold(lensId);
    },
    rememberFollow(lensId: string) {
      const captured = holds.get(lensId);
      if (!captured) return undefined;
      const { client, aim } = captured;
      return () => {
        if (holds.get(lensId) === captured && settingsOf(scene, lensId)?.aim === aim)
          api.follow(lensId, client);
      };
    },
    release,
    refreshRefs() {
      if (unsubscribe === null) return;
      watchAttachment();
      watchFrame();
      refresh();
    },
    heldPose: (lensId: string) => holds.get(lensId)?.set ?? null,
    dispose() {
      disposed = true;
      for (const lensId of [...holds.keys()]) release(lensId);
    },
  };
  return api;
}

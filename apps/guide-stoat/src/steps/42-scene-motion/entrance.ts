import { useEffect, useState } from 'react';
import type { Animator } from '@weasel-js/animator';
import { documentPose, tweenPose, useSceneAdapter, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { StoatLayer, StoatData } from '../36-large/model';
import { ID } from '../40-export/document';

/** What eases in when the example opens, in the order it lands: each page's content. */
const ARRIVALS: readonly NodeId[] = [ID.start, ID.group, ID.lane, ID.later];
/** How far below its place each one starts, in world units. */
const RISE = 60;
/** How long the first takes to land, in ms, and how much longer each after it takes. */
const FIRST_MS = 500;
const STEP_MS = 150;

/**
 * Eases each page's content up into place as the example mounts. Each move is a tween on the node's pose target whose
 * destination is the pose the document holds and whose `from` is only shown, so nothing is written to the document or
 * recorded. A destination is a place, not a distance, so a tween started again lands where the first would have.
 */
// --8<-- [start:use-entrance]
export function useEntrance(scene: Scene<StoatData, StoatLayer>, animator: Animator): void {
  const adapter = useSceneAdapter(scene);
  // Where each node belongs, read from the document once, as it opens.
  const [homes] = useState(() => ARRIVALS.flatMap((id) => {
    const node = scene.get(id);
    return node ? [{ id, home: documentPose(scene, node) }] : [];
  }));
  useEffect(() => {
    homes.forEach(({ id, home }, i) => {
      const below: RectPose = { ...home, y: home.y + RISE };
      tweenPose(animator, adapter, {
        id, to: home, from: below, ms: FIRST_MS + i * STEP_MS, easing: 'easeOutCubic', recordOp: false,
      });
    });
  }, [animator, adapter, homes]);
}
// --8<-- [end:use-entrance]

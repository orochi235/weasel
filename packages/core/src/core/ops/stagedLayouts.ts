import { createArrivalWindow, type ArrivalWindow } from '../scene/layout/arrivalWindow';
import { ownLayoutFrame } from '../scene/poseWrites/departedPoses';
import { resolveLayoutFrame, resized, runLayoutPass, sceneLayoutSource } from '../scene/layout/layoutPass';
import { hasCustomArrivals } from '../scene/layout/layoutWriters';
import { asNodeId, type Node, type Scene } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';

type StagedNode = Node<unknown, string, unknown>;
const defaultFrame = resolveLayoutFrame(undefined);

export function stagedLayouts(
  scene: Scene<unknown, string, unknown>,
  get: (id: string) => StagedNode | undefined,
  children: (id: string) => readonly string[],
) {
  let window: ArrivalWindow<unknown> | undefined;
  const custom = hasCustomArrivals(scene);
  const frame = ownLayoutFrame(scene) ?? defaultFrame;
  const notes = () => {
    if (window) return window;
    window = createArrivalWindow({
      nodes: { get, has: (id: NodeId) => get(id) !== undefined },
      layoutPass: (arrivals, changed, departures, before) => {
        if (custom) return null;
        return runLayoutPass({
          ...sceneLayoutSource(scene),
          get,
          node: get,
          childrenOf: (id) => children(id).map(asNodeId),
        }, (id) => get(id)?.layout ?? null, arrivals, changed, frame, departures, before);
      },
      recordsBareEdits: () => false,
      writePose: () => {},
      refuses: () => false,
      locksLifted: () => false,
    });
    window.layoutDeclared();
    window.open(true);
    return window;
  };
  return {
    change(id: NodeId | null, force = false) {
      if (id !== null && (force || custom || get(id)?.layout !== undefined)) notes().noteChange(id);
    },
    pose(node: StagedNode, to: unknown) {
      const container = custom ? node.kind === 'group' || (node.children?.length ?? 0) > 0 : node.layout !== undefined;
      if (container && resized(frame, node.id, node.pose, to)) notes().noteChange(node.id);
      if (node.parent !== null && (custom || get(node.parent)?.layout !== undefined)) notes().noteChange(node.parent);
    },
    move(id: NodeId, from: NodeId | null, to: NodeId | null) {
      if (from === to) return this.change(from);
      if (from !== null) notes().noteDeparture(id, from, to);
      if (to !== null) notes().noteArrival(id, to, from);
    },
    arranged(ids: readonly string[]) {
      window?.noteArranged(ids.map(asNodeId));
    },
    settle: () => window?.settle() ?? [],
  };
}

import { nodeGates, type NodeId, type SnapSource } from '@weasel-js/core';

/** How far a box's center pulls, in screen pixels: past the canvas's reach, as a center sits deep in its box. */
const CENTER_REACH_PX = 24;

/** Stoat's own snap source: each box's center, as a point a pointer may land on. Only the connect drag asks it, for
 *  its own gesture, so the box tool and the rulers never snap to a center. `boxAt`, when given, is the drop's own
 *  pick: a center is offered only where that pick answers its box, so a center under another box neither snaps nor
 *  shows its mark, and the drop links the box the mark said. */
export const boxCenters = (boxAt?: (at: { x: number; y: number }) => NodeId | null): SnapSource => ({
  id: 'stoat.centers',
  roles: ['pointer'],
  gestures: ['point'],
  reachPx: CENTER_REACH_PX,
  *collect(q) {
    const { scene, drawnBox } = q;
    if (!scene || !drawnBox) return;
    // The drop picks no hidden or locked box, nor one this view leaves undrawn in a collapsed group, so none is
    // offered. A flag on a group or a layer counts.
    const gates = nodeGates(scene);
    for (const node of scene.renderOrderNodes()) {
      if ((node.data as { role?: string } | undefined)?.role !== 'box' || q.exclude.includes(node.id)) continue;
      if (gates.hidden(node.id) || gates.locked(node.id) || q.drawnAs?.(node.id) === null) continue;
      const box = drawnBox(node.id);
      if (!box) continue;
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // A center out of reach on screen could never win, so it is not offered, nor picked at.
      const near = q.probes.filter((probe) => q.inReach(probe, at));
      if (near.length === 0 || (boxAt && boxAt(at) !== node.id)) continue;
      for (const probe of near) {
        // A locus with no directions is a point. The mark is drawn while the result lands on it.
        yield { probe: probe.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'center' } };
      }
    }
  },
});

/** Every box's center, with no pick to agree with: for a drag that has none of its own. */
export const BOX_CENTERS: SnapSource = boxCenters();

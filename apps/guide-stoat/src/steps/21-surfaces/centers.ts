import type { SnapSource } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

/** How far a box's center pulls, in screen pixels: past the canvas's reach, as a center sits deep in its box. */
const CENTER_REACH_PX = 24;

/** Stoat's own snap source: the center of each box a release there would link, as a point a pointer may land on.
 *  `boxAt` is the drop's own pick, so a hidden or locked box, one outside the entered group, and one whose center is
 *  under another box offer none. Only the connect drag asks the source, for its own gesture, so the box tool and the
 *  rulers never snap to a center. */
export const boxCenters = (boxAt: (at: { x: number; y: number }) => NodeId | null): SnapSource => ({
  id: 'stoat.centers',
  roles: ['pointer'],
  gestures: ['point'],
  reachPx: CENTER_REACH_PX,
  *collect(q) {
    const { scene, drawnBox } = q;
    if (!scene || !drawnBox) return;
    for (const node of scene.renderOrderNodes()) {
      if ((node.data as { role?: string } | undefined)?.role !== 'box' || q.exclude.includes(node.id)) continue;
      const box = drawnBox(node.id);
      if (!box) continue;
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // A center out of reach on screen could never win, so it is not offered, nor picked at.
      const near = q.probes.filter((probe) => q.inReach(probe, at));
      if (near.length === 0 || boxAt(at) !== node.id) continue;
      for (const probe of near) {
        // A locus with no directions is a point. The mark is drawn while the result lands on it.
        yield { probe: probe.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'center' } };
      }
    }
  },
});

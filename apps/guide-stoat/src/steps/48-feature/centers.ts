import { asNodeId, type SnapSource } from '@weasel-js/core';

/** How far a box's center pulls a dragged box's, in screen pixels: past the canvas's reach, as a center sits deep in
 *  its box. */
export const CENTER_REACH_PX = 24;
/** The probe a move puts at the middle of the box it drags. */
const CENTER_PROBE = 'box.center';

/** Stoat's snap source: the center of one dragged box lands on another box's center. Only a move of one box asks it,
 *  and only its center probe is answered, so an edge never jumps to a center. A move of several nodes puts that probe
 *  at the middle of their joint box, which is no box's center, so it is not answered. */
export const BOX_CENTERS: SnapSource = {
  id: 'stoat.centers',
  roles: ['box'],
  gestures: ['move'],
  reachPx: CENTER_REACH_PX,
  *collect(q) {
    const { scene, drawnBox } = q;
    const probe = q.probes.find((p) => p.id === CENTER_PROBE);
    if (!scene || !drawnBox || !probe || q.ids?.length !== 1) return;
    const dragged = scene.get(asNodeId(q.ids[0]!))?.data as { role?: string } | undefined;
    if (dragged?.role !== 'box') return;
    for (const node of scene.renderOrderNodes()) {
      if ((node.data as { role?: string } | undefined)?.role !== 'box' || q.exclude.includes(node.id)) continue;
      const box = drawnBox(node.id);
      if (!box) continue;
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // A center out of reach on screen could never win, so it is not offered.
      if (!q.inReach(probe, at)) continue;
      // A locus with no directions is a point. The mark is drawn while the result lands on it.
      yield { probe: probe.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'center' } };
    }
  },
};

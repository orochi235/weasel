import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, insertSite, isInsertPreviewDrawn,
  useDepRegistry, useDepSource,
  type InsertDep, type InsertExtrasCommon, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import type { BoxData, LabelData } from './model';
import { useStoatPrefs } from '../22-editing/prefs';

/** `box` is an insert kind of Stoat's own: declared, so an insert of it type-checks, and of no other undeclared kind. */
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}

/** Stoat's `insert` dep, as a component of Stoat's preset: the canvas renders it with the scene it draws, after the
 *  kit's `insert` preset's component, so it covers that one's dep. An insert of the kind `box` makes a box and its
 *  label on the boxes layer, on the page it was drawn on, as one undo entry; any other kind goes to the dep it
 *  covers. */
export function BoxInsert({ scene }: PresetComponentProps) {
  // The same store Stoat opened: the same storage, prefix, and schema.
  const prefs = useStoatPrefs();
  const deps = useDepRegistry();
  useDepSource('insert', (below): InsertDep => ({
    layer: () => 'boxes',
    // Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek: (bounds, extras, ends) => (extras.kind === 'box' ? null : below()?.peek?.(bounds, extras, ends) ?? null),
    commit(bounds, extras, ends, select) {
      if (extras.kind !== 'box') return below()?.commit(bounds, extras, ends, select) ?? null;
      // A box goes on the boxes layer and nowhere else, so a locked one takes none, which the scene would throw on,
      // and a hidden one takes none, which would record an edit nobody can see. Both are read now, at the release.
      const boxes = scene.layers.find((layer) => layer.id === 'boxes');
      if (boxes?.locked || boxes?.visible === false) return null;
      // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
      // the kit gathers the style params, the stroke's width among them, under `style`.
      const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
      // A locked layer takes no box, and the scene throws on one rather than decline it. A hidden one would take a box
      // out of sight. Read at the commit, so a layer locked or hidden partway through a drag counts.
      const boxes = scene.layers.find((layer) => layer.id === 'boxes');
      if (boxes?.locked || boxes?.visible === false) return null;
      const { x, y, width, height } = bounds;
      // A drag that drew no area, straight across or down, makes no box. Only a gesture's: one with no ends has no
      // drag to have drawn it. Declining puts back the selection the press cleared.
      if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
      // Where a new node lands: the container a replay pins, the one the first commit went into, else the group this
      // canvas has entered, if it takes one, else the page under the point the drag began at, as the insert action's
      // own session picks it. A pinned container that is gone or refuses the box takes nothing. It also answers the
      // way a world pose becomes a pose in that parent's frame. Off every page, the box lands at the top of the tree,
      // and the pose stays as it is.
      const site = insertSite(scene, {
        at: ends?.site ?? ends?.start ?? { x, y },
        into: deps.get('insertInto')?.get(), canDropInto: deps.get('canDropInto'),
        ...(ends?.parent !== undefined ? { parent: ends.parent } : {}),
      });
      if (site.refused) return null;
      const id = scene.mintId();
      // Painted in the preferences' colors, read as the box is made.
      const box: BoxData = {
        role: 'box',
        fill: { paint: { color: prefs.get('newBox.fill') } },
        stroke: { paint: { color: prefs.get('newBox.stroke') }, width: style?.strokeWidth ?? 2 },
      };
      const label: LabelData = { role: 'label', text: typeof text === 'string' ? text : 'Drawn' };
      const applied = scene.applyBatch([
        ops.insert({
          node: {
            id, kind: 'mark', layer: 'boxes', parent: site.parent,
            pose: site.local({ x, y, width, height }) as RectPose, data: box,
          },
        }),
        ops.insert({
          node: {
            id: asNodeId(`${id}-label`), kind: 'mark', layer: 'boxes', parent: id, pickable: false,
            pose: { x: 0, y: 0, width, height }, data: label,
          },
        }),
        // The press cleared the selection; this puts it in the entry, so an undo brings it back.
        ...createCommitSelectionOps(select, id, 'Draw box'),
      ], 'Draw box', defaultCommitAdapter(scene));
      return applied ? id : null;
    },
  }));
  return null;
}

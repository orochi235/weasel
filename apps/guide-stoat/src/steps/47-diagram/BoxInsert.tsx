import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, insertSite, isInsertPreviewDrawn,
  minSizeOf, type InsertDep, type InsertEnds, type InsertExtras, type InsertExtrasCommon, type PresetComponentProps,
  type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { Rect } from '@weasel-js/geom';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import { onBoxes, paintOf } from '../27-clipboard/BoxInsert';
import type { BoxData } from './model';
import { labelData } from '../26-text/label';
import { useStoatPrefs } from '../46-chart/prefs';

/** `box` is an insert kind of Stoat's own: declared, so an insert of it type-checks, and of no other undeclared kind. */
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}

/** Stoat's `insert` dep, as a component of Stoat's preset: the canvas renders it with the scene it draws, after the
 *  kit's `insert` preset's component, so it covers that one's dep. An insert of the kind `box` makes a box and its
 *  label on the boxes layer, in the entered group or on the page it was drawn on, as one undo entry; any other kind
 *  goes to the dep it covers, which is how a dropped image becomes a node, and ends up on the boxes layer too. A locked
 *  or hidden boxes layer takes no insert of any kind. A box lands where the kit's own inserts would: in the container
 *  a replay pins, or nowhere if that refuses it, and from a drag only if the drag drew some area. */
export function BoxInsert({ scene }: PresetComponentProps) {
  // The same store Stoat opened: the same storage, prefix, and schema.
  const prefs = useStoatPrefs();
  const deps = useDepRegistry();
  // Why a box, or any insert, may not land, or null where it may: the one test the commit makes, which a stencil
  // carry's preview asks too, so the carry shows the refusal its release would meet. A locked layer takes no insert,
  // and the scene throws on one rather than decline it. A hidden one would take a node out of sight.
  const refusal = (): string | null => {
    const boxes = scene.layers.find((layer) => layer.id === 'boxes');
    if (boxes?.locked) return 'The boxes layer is locked';
    return boxes?.visible === false ? 'The boxes layer is hidden' : null;
  };
  useDepSource('stoat.boxLanding', () => () => refusal() ?? true);
  // What an insert of a box makes, minting nothing and inserting nothing: where it lands, its pose there, and its
  // data, or `null` where it is refused. Commit makes the box from it, and peek answers it, so a preview and a
  // release agree.
  const boxMade = (bounds: Rect, extras: InsertExtras, ends?: InsertEnds) => {
    // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
    // the kit gathers the style params, the stroke's width among them, under `style`.
    const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
    const { x, y, width, height } = bounds;
    // A drag that drew no area, straight across or down, makes no box. Only a gesture's: one with no ends has no
    // drag to have drawn it.
    if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
    // Where a new node lands: the container a replay pins, the one the first commit went into, else the group this
    // canvas has entered, if it takes one, else the page under the point the drag began at. A pinned container that
    // is gone or refuses the box takes nothing. It also answers the way a world pose becomes a pose in that parent's
    // frame. Off every page, the box lands at the top of the tree, and the pose stays as it is.
    const site = insertSite(scene, {
      at: ends?.site ?? ends?.start ?? { x, y },
      into: deps.get('insertInto')?.get(), canDropInto: deps.get('canDropInto'),
      ...(ends?.parent !== undefined ? { parent: ends.parent } : {}),
    });
    if (site.refused) return null;
    // --8<-- [start:new-box-data]
    // Painted in the colors the insert carries, as a stencil's does, and otherwise in the preferences' colors, read
    // as the box is made. A color the style sets to None paints nothing. The minimum the box was drawn to, if any, is
    // kept, so a resize holds to it as it does for the kit's own kinds. Drawn or dropped, it is a participant, with
    // the package's four ports.
    const minSize = minSizeOf(extras);
    const box: BoxData = {
      role: 'box',
      fill: paintOf(style?.fill, () => prefs.get('newBox.fill')),
      stroke: { ...paintOf(style?.stroke, () => prefs.get('newBox.stroke')), width: style?.strokeWidth ?? 2 },
      ...(minSize ? { minSize } : {}),
      diagram: {},
    };
    // --8<-- [end:new-box-data]
    const pose = site.local({ x, y, width, height }) as RectPose;
    return { site, layer: 'boxes', pose, box, text, x, y, width, height };
  };
  useDepSource('insert', (below): InsertDep => ({
    layer: () => 'boxes',
    // A box's answer is the box alone, posed where it lands, so a drop preview draws nothing where a release would be
    // refused. Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek(bounds, extras, ends) {
      if (refusal() !== null) return null;
      if (extras.kind !== 'box') {
        // On the boxes layer, where `onBoxes` leaves what the covered dep makes.
        const peeked = below()?.peek?.(bounds, extras, ends);
        return peeked ? { ...peeked, layer: 'boxes' } : null;
      }
      const made = boxMade(bounds, extras, ends);
      return made && { kind: 'mark', parent: made.site.parent, layer: made.layer, pose: made.pose, data: made.box };
    },
    commit(bounds, extras, ends, select) {
      if (refusal() !== null) return null;
      if (extras.kind !== 'box') return onBoxes(scene, extras.kind, () => below()?.commit(bounds, extras, ends, select) ?? null);
      const made = boxMade(bounds, extras, ends);
      if (!made) return null;
      const { site, box, text, x, y, width, height } = made;
      const id = scene.mintId();
      const label = labelData(typeof text === 'string' ? text : 'Drawn');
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

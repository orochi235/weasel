import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertSite, useDepRegistry, useDepSource,
  type InsertDep, type InsertExtrasCommon, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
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
 *  label on the boxes layer, in the group entered or on the page it was drawn on, as one undo entry; any other kind
 *  goes to the dep it covers, which is how a dropped image becomes a node. */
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
      // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
      // the kit gathers the style params, the stroke's width among them, under `style`.
      const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
      const id = scene.mintId();
      const { x, y, width, height } = bounds;
      // A drag that spans no area makes nothing to draw, as the kit's dep declines one. A box placed with no gesture
      // (no ends) is its caller's to size.
      if (ends && (width === 0 || height === 0)) return null;
      // Where a new node lands: the container a replay pinned (`ends.parent`), which refuses the box when it is gone
      // or no longer admits it; else the group the canvas has entered, read at the commit, unless it refuses the box;
      // else the page under the point the drag began at. `local` makes a world pose one in that parent's frame. Off
      // every page and in no group, it lands at the top of the tree, and the pose stays as it is.
      const site = insertSite(scene, {
        at: ends?.site ?? ends?.start ?? { x, y },
        into: deps.get('insertInto')?.get(), canDropInto: deps.get('canDropInto'),
        ...(ends?.parent !== undefined ? { parent: ends.parent } : {}),
      });
      if (site.refused) return null;
      // --8<-- [start:new-box-data]
      // Painted in the colors the insert carries, as a stencil's does, and otherwise in the preferences' colors, read
      // as the box is made. A color the insert sets to `null` is None, and paints nothing. Drawn or dropped, it is a
      // participant, with the package's four ports.
      const fill = style?.fill === undefined ? { color: prefs.get('newBox.fill') } : style.fill;
      const stroke = style?.stroke === undefined ? { color: prefs.get('newBox.stroke') } : style.stroke;
      const box: BoxData = {
        role: 'box',
        fill: fill === null ? {} : { paint: fill },
        stroke: { ...(stroke === null ? {} : { paint: stroke }), width: style?.strokeWidth ?? 2 },
        diagram: {},
      };
      // --8<-- [end:new-box-data]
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

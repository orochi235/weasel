import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, insertSite, isInsertPreviewDrawn,
  minSizeOf, type InsertDep, type InsertExtrasCommon, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { Paint } from '@weasel-js/paint';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import type { BoxData } from './model';
import { labelData } from './label';
import { useStoatPrefs } from '../22-editing/prefs';

/** `box` is an insert kind of Stoat's own: declared, so an insert of it type-checks, and of no other undeclared kind. */
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}

/** A paint the insert's style names: `null` paints none of it, and a missing one is the preference's color. */
const paintOf = (styled: Paint | null | undefined, preferred: () => string): { paint?: Paint } =>
  styled === null ? {} : { paint: styled ?? { color: preferred() } };

/** Stoat's `insert` dep, as a component of Stoat's preset: the canvas renders it with the scene it draws, after the
 *  kit's `insert` preset's component, so it covers that one's dep. An insert of the kind `box` makes a box and its
 *  label, in the entered group or on the page it was drawn on, as one undo entry; any other kind goes to the dep it
 *  covers, which is how a dropped image becomes a node. */
export function BoxInsert({ scene }: PresetComponentProps) {
  // The same store Stoat opened: the same storage, prefix, and schema.
  const prefs = useStoatPrefs();
  const deps = useDepRegistry();
  // Where a new box lands, read at each call so a group left, deleted, or locked mid-drag is not drawn into: the
  // group this canvas has entered, if it takes one, else the page under `at`, with the way a world pose becomes a
  // pose in that parent's frame. Off every page it lands at the top of the tree, on the boxes layer, since the layer a
  // top-level site answers can be the backdrop's.
  const siteFor = (at?: { x: number; y: number }, parent?: string | null) => {
    const site = insertSite(scene, {
      at, into: deps.get('insertInto')?.get(), canDropInto: deps.get('canDropInto'),
      ...(parent !== undefined ? { parent } : {}),
    });
    return { site, layer: site.parent === null ? 'boxes' : site.layer };
  };
  useDepSource('insert', (below): InsertDep => ({
    layer: () => siteFor().layer,
    // Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek: (bounds, extras, ends) => (extras.kind === 'box' ? null : below()?.peek?.(bounds, extras, ends) ?? null),
    commit(bounds, extras, ends, select) {
      if (extras.kind !== 'box') return below()?.commit(bounds, extras, ends, select) ?? null;
      // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
      // the kit gathers the style params, the stroke's width among them, under `style`.
      const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
      const { x, y, width, height } = bounds;
      // A drag that drew no area, straight across or down, makes no box. Only a gesture's: one with no ends has no
      // drag to have drawn it.
      if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
      const { site, layer } = siteFor(ends?.site ?? ends?.start ?? { x, y }, ends?.parent);
      // A replay pins the parent its first commit landed in: gone, or refusing the box, it takes none.
      if (site.refused) return null;
      // A locked layer takes no box, and a hidden one would take it out of sight: null tells the insert it was
      // refused, and the selection the press cleared comes back. Read at the commit, so a layer locked or hidden
      // partway through a drag counts.
      const on = scene.layers.find((l) => l.id === layer);
      if (on?.locked || on?.visible === false) return null;
      const id = scene.mintId();
      const pose = site.local({ x, y, width, height }) as RectPose;
      // Painted in the colors the insert carries, as a stencil's does, and otherwise in the preferences' colors, read
      // as the box is made. A color the style sets to None paints nothing. The minimum the box was drawn to, if any, is
      // kept, so a resize holds to it as it does for the kit's own kinds.
      const minSize = minSizeOf(extras);
      const box: BoxData = {
        role: 'box',
        fill: paintOf(style?.fill, () => prefs.get('newBox.fill')),
        stroke: { ...paintOf(style?.stroke, () => prefs.get('newBox.stroke')), width: style?.strokeWidth ?? 2 },
        ...(minSize ? { minSize } : {}),
      };
      const label = labelData(typeof text === 'string' ? text : 'Drawn');
      const applied = scene.applyBatch([
        ops.insert({ node: { id, kind: 'mark', layer, parent: site.parent, pose, data: box } }),
        ops.insert({
          node: {
            id: asNodeId(`${id}-label`), kind: 'mark', layer, parent: id, pickable: false,
            pose: { x: 0, y: 0, width: pose.width, height: pose.height }, data: label,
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

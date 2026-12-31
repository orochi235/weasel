import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, insertSite, isInsertPreviewDrawn,
  minSizeOf, type InsertDep, type InsertEnds, type InsertExtras, type InsertExtrasCommon, type PresetComponentProps,
  type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { Rect } from '@weasel-js/geom';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import type { BoxData } from '../27-clipboard/model';
import { labelData } from '../26-text/label';
import { onBoxes } from '../27-clipboard/BoxInsert';
import { useStoatPrefs } from './prefs';

/** `box` is an insert kind of Stoat's own: declared, so an insert of it type-checks, and of no other undeclared kind. */
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}

/** Why a box may not land on `layer`, or null where it may: not on a locked one, where it could not be edited, nor on
 *  a hidden one, where an entry would add a box nobody sees until the layer is shown. */
export function boxRefusal(scene: PresetComponentProps['scene'], layer: string): string | null {
  const on = scene.layers.find((l) => l.id === layer);
  if (on?.locked) return `The ${layer} layer is locked`;
  return on?.visible === false ? `The ${layer} layer is hidden` : null;
}

/** Whether a box may land on `layer`: where {@link boxRefusal} gives no reason. */
export function takesBox(scene: PresetComponentProps['scene'], layer: string): boolean {
  return boxRefusal(scene, layer) === null;
}

/** A new box's fill and stroke: the insert's style where it names one, `null` painting none, and the colors given
 *  for what it leaves out. */
export function boxPaint(
  style: InsertStyle | undefined, colors: { fill: string; stroke: string },
): Pick<BoxData, 'fill' | 'stroke'> {
  const paint = (key: 'fill' | 'stroke') => {
    const given = style?.[key];
    if (given === null) return {};
    return { paint: given ?? { color: colors[key] } };
  };
  return { fill: paint('fill'), stroke: { ...paint('stroke'), width: style?.strokeWidth ?? 2 } };
}

/** Stoat's `insert` dep, as a component of Stoat's preset: the canvas renders it with the scene it draws, after the
 *  kit's `insert` preset's component, so it covers that one's dep. An insert of the kind `box` makes a box and its
 *  label, in the entered group or on the page it was drawn on, as one undo entry; any other kind goes to the dep it
 *  covers, which is how a dropped image becomes a node, and ends up on the boxes layer too. A locked or hidden layer
 *  where the insert would land takes no insert of any kind. */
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
  // The answer the commit gives, at the box's middle, which a stencil carry's preview asks so it shows the refusal its
  // release would meet.
  useDepSource('stoat.boxLanding', () => (at) => boxRefusal(scene, siteFor(at).layer) ?? true);
  // What an insert of a box makes, minting nothing and inserting nothing: where it lands, its pose there, and its
  // data, or `null` where it is refused. Commit makes the box from it, and peek answers it, so a preview and a
  // release agree.
  const boxMade = (bounds: Rect, extras: InsertExtras, ends?: InsertEnds) => {
    const { x, y, width, height } = bounds;
    const { site, layer } = siteFor(ends?.site ?? ends?.start ?? { x, y }, ends?.parent);
    // A locked or hidden layer takes no insert of any kind: null tells the insert it was refused, and the selection
    // the press cleared comes back.
    if (!takesBox(scene, layer)) return null;
    // A replay pins the parent its first commit landed in: gone, or refusing the box, it takes none.
    if (site.refused) return null;
    // A drag whose preview draws nothing, a box of no width or no height, makes no box.
    if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
    // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
    // the kit gathers the style params, the stroke's width among them, under `style`.
    const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
    const pose = site.local({ x, y, width, height }) as RectPose;
    // Painted in the colors the insert carries, as a stencil's does, and otherwise in the preferences' colors, read
    // as the box is made. A color the style sets to None paints nothing. The minimum the box was drawn to, if any, is
    // kept, so a resize holds to it as it does for the kit's own kinds.
    const minSize = minSizeOf(extras);
    const box: BoxData = {
      role: 'box', ...boxPaint(style, { fill: prefs.get('newBox.fill'), stroke: prefs.get('newBox.stroke') }),
      ...(minSize ? { minSize } : {}),
    };
    return { site, layer, pose, box, text };
  };
  useDepSource('insert', (below): InsertDep => ({
    // Where an insert at `at` would land.
    layer: (at) => siteFor(at).layer,
    // A box's answer is the box alone, posed where it lands, so a drop preview draws nothing where a release would be
    // refused. Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek(bounds, extras, ends) {
      if (extras.kind !== 'box') return below()?.peek?.(bounds, extras, ends) ?? null;
      const made = boxMade(bounds, extras, ends);
      return made && { kind: 'mark', parent: made.site.parent, layer: made.layer, pose: made.pose, data: made.box };
    },
    commit(bounds, extras, ends, select) {
      const { x, y } = bounds;
      const { site, layer } = siteFor(ends?.site ?? ends?.start ?? { x, y }, ends?.parent);
      // A locked or hidden layer takes no insert of any kind: null tells the insert it was refused, and the selection
      // the press cleared comes back.
      if (!takesBox(scene, layer)) return null;
      // Another kind goes to the covered dep, and a node it puts at the top of the tree moves to the boxes layer.
      if (extras.kind !== 'box') return onBoxes(scene, extras.kind, () => below()?.commit(bounds, extras, ends, select) ?? null);
      const made = boxMade(bounds, extras, ends);
      if (!made) return null;
      const { pose, box, text } = made;
      const id = scene.mintId();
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

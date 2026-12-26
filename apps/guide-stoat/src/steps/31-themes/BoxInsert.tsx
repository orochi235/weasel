import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertSite, minSizeOf, useDepRegistry, useDepSource,
  type InsertDep, type InsertEnds, type InsertExtras, type Rect,
  type InsertExtrasCommon, type Paint, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import type { BoxData } from '../27-clipboard/model';
import { labelData } from '../26-text/label';
import { useStoatPrefs } from './prefs';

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
  const siteFor = (at?: { x: number; y: number }) => {
    const site = insertSite(scene, { at, into: deps.get('insertInto')?.get(), canDropInto: deps.get('canDropInto') });
    return { site, layer: site.parent === null ? 'boxes' : site.layer };
  };
  // What an insert of a box makes, minting nothing and inserting nothing: where it lands, its pose there, and its
  // data, or `null` where it is refused. Commit makes the box from it, and peek answers it, so a preview and a
  // release agree.
  const boxMade = (bounds: Rect, extras: InsertExtras, ends?: InsertEnds) => {
    // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
    // the kit gathers the style params, the stroke's width among them, under `style`.
    const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
    const { x, y, width, height } = bounds;
    const { site, layer } = siteFor(ends?.site ?? ends?.start ?? { x, y });
    // A locked layer takes no box: null tells the insert it was refused, and the selection the press cleared comes
    // back.
    if (scene.layers.find((l) => l.id === layer)?.locked) return null;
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
    return { site, layer, pose, box, text, x, y, width, height };
  };
  useDepSource('insert', (below): InsertDep => ({
    layer: () => siteFor().layer,
    // A box's answer is the box alone, posed where it lands, so a drop preview draws nothing where a release would be
    // refused. Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek(bounds, extras, ends) {
      if (extras.kind !== 'box') return below()?.peek?.(bounds, extras, ends) ?? null;
      const made = boxMade(bounds, extras, ends);
      return made && { kind: 'mark', parent: made.site.parent, layer: made.layer, pose: made.pose, data: made.box };
    },
    commit(bounds, extras, ends, select) {
      if (extras.kind !== 'box') return below()?.commit(bounds, extras, ends, select) ?? null;
      const made = boxMade(bounds, extras, ends);
      if (!made) return null;
      const { site, layer, pose, box, text } = made;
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

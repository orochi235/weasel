import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, insertSite, isInsertPreviewDrawn,
  minSizeOf, type InsertDep, type InsertExtrasCommon, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { Paint } from '@weasel-js/paint';
import * as ops from '@weasel-js/core/ops';
import type { InsertStyle } from '@weasel-js/editing';
import type { BoxData, LabelData } from '../18-picking/model';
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
 *  label as one undo entry, in the group the reader has entered or else on the boxes layer; any other kind goes to
 *  the dep it covers. */
export function BoxInsert({ scene }: PresetComponentProps) {
  // The same store Stoat opened: the same storage, prefix, and schema.
  const prefs = useStoatPrefs();
  const registry = useDepRegistry();
  // Read at each call, so a group left, deleted, or locked mid-drag is not drawn into.
  const siteFor = (at?: { x: number; y: number }, parent?: string | null) => {
    const site = insertSite(scene, {
      at, into: registry.get('insertInto')?.get(), canDropInto: registry.get('canDropInto'),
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
      const { x, y, width, height } = bounds;
      // A drag whose preview draws nothing, a box of no width or no height, makes no box.
      if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
      const { site, layer } = siteFor(ends?.site ?? ends?.start ?? { x, y }, ends?.parent);
      // A replay pins the parent its first commit landed in: gone, or refusing the box, it takes none.
      if (site.refused) return null;
      // A locked layer takes no box: null tells the drag its insert was refused.
      if (scene.layers.find((l) => l.id === layer)?.locked) return null;
      const id = scene.mintId();
      const pose = site.local({ x, y, width, height }) as RectPose;
      // --8<-- [start:insert-params]
      // The box tool's options arrive as params of the insert: a kind of Stoat's own carries every param through, and
      // the kit gathers the style params, the stroke's width among them, under `style`.
      const { label: text, style } = extras as { label?: unknown; style?: InsertStyle };
      // Painted in the colors the insert carries, which the box tool reads from the preferences as the drag ends, so
      // a rerun keeps them; an insert that names none takes the preferences' colors now, and one set to None, none.
      // The minimum it was drawn to is kept, so a resize holds to it.
      const minSize = minSizeOf(extras);
      const box: BoxData = {
        role: 'box',
        fill: paintOf(style?.fill, () => prefs.get('newBox.fill')),
        stroke: { ...paintOf(style?.stroke, () => prefs.get('newBox.stroke')), width: style?.strokeWidth ?? 2 },
        ...(minSize ? { minSize } : {}),
      };
      const label: LabelData = { role: 'label', text: typeof text === 'string' ? text : 'Drawn' };
      // --8<-- [end:insert-params]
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

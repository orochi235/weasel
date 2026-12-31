import {
  asNodeId, createCommitSelectionOps, defaultCommitAdapter, insertPreviewExtent, isInsertPreviewDrawn, type InsertDep,
  type InsertExtrasCommon, type Scene,
} from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import * as ops from '@weasel-js/core/ops';
import type { BoxData, StoatData, LabelData, StoatLayer } from '../09-actions/model';

/** `box` is an insert kind of Stoat's own: declared, so an insert of it type-checks, and of no other undeclared kind. */
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}

/** What a drawn box is painted in. */
const DRAWN: BoxData = { role: 'box', fill: { paint: { color: '#fcbba1' } }, stroke: { paint: { color: '#de2d26' }, width: 2 } };

/** Stoat's `insert` dep. Rendered as a child of a canvas, it covers the kit's `insert` there. An insert of the kind
 *  `box` makes a box and its label on the boxes layer as one undo entry; any other kind goes to the dep it covers. */
export function BoxInsert({ scene }: { scene: Scene<StoatData, StoatLayer> }) {
  useDepSource('insert', (below): InsertDep => ({
    layer: () => 'boxes',
    // Another kind's node is the covered dep's answer: the Group action asks it for a group's data.
    peek: (bounds, extras, ends) => (extras.kind === 'box' ? null : below()?.peek?.(bounds, extras, ends) ?? null),
    commit(bounds, extras, ends, select) {
      if (extras.kind !== 'box') return below()?.commit(bounds, extras, ends, select) ?? null;
      // A drag whose preview draws nothing, a box of no width or no height, makes no box.
      if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
      if (!scene.layers.some((layer) => layer.id === 'boxes' && !layer.locked)) return null;
      const id = scene.mintId();
      const { x, y, width, height } = bounds;
      const label: LabelData = { role: 'label', text: 'Drawn' };
      const applied = scene.applyBatch([
        ops.insert({ node: { id, kind: 'mark', layer: 'boxes', parent: null, pose: { x, y, width, height }, data: DRAWN } }),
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

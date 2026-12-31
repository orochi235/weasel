import '@weasel-js/routing';
import { defaultCommitAdapter, type Scene } from '@weasel-js/core';
import { ActionDisabledReason, defineAction, type DepName, type NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { paintWithColor } from '@weasel-js/paint';
import { icon } from '../../icons.gen';
import type { StoatData } from './model';

declare module '@weasel-js/routing' {
  interface DepSchema {
    /** The color Stoat paints with, as `#rrggbb`: app state, published by `useDepSource`. */
    'stoat.color'?: string;
  }
}

// An augmentation that stops merging still compiles; this line fails when the key is missing.
const _merged: DepName = 'stoat.color';
void _merged;

/** The `scene` dep erases the scene's types; an action that knows its app's data casts it back. */
type PaintedScene = Scene<StoatData, string, unknown>;

/** The unlocked boxes among `ids`: what Paint fills. A lock on a box, its group, or its layer counts. */
function boxesIn(scene: PaintedScene, ids: readonly NodeId[]): NodeId[] {
  return ids.filter((id) => scene.get(id)?.data?.role === 'box' && !scene.isLocked(id));
}

/** Fills the boxes among the operands with the app's current color, as one undo entry. It holds no state of its
 *  own: the scene, the operands, and the color are all deps, read fresh on each run. */
export const paintAction = defineAction({
  id: 'stoat.paint',
  label: 'Paint',
  icon: icon('ui:droplet'),
  requires: ['scene', 'operands', 'stoat.color'],
  enabled: (deps) => {
    const scene = deps?.scene as PaintedScene | undefined;
    const ids = deps?.operands?.get() ?? [];
    if (!scene || ids.length === 0) return ActionDisabledReason.SelectionRequired;
    return boxesIn(scene, ids).length > 0 || ActionDisabledReason.NotApplicable;
  },
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene as PaintedScene | undefined;
      const color = deps['stoat.color'];
      if (!scene || !deps.operands || !color) return;
      const changes = boxesIn(scene, deps.operands.get()).flatMap((id) => {
        const data = scene.get(id)!.data;
        // The color alone changes: the fill keeps the opacity it had, unless the color carries an alpha of its own.
        if (data?.role !== 'box') return [];
        const fill = { ...data.fill, paint: paintWithColor(data.fill.paint, color) };
        return [ops.setData({ id, from: data, to: { ...data, fill } })];
      });
      if (changes.length === 0) return;
      scene.applyBatch(changes, 'Paint', defaultCommitAdapter(scene));
    },
  },
});

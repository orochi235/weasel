// --8<-- [start:declare-dep]
import '@weasel-js/routing';
import { defaultCommitAdapter, type Scene } from '@weasel-js/core';
import { ActionDisabledReason, defineAction, type DepName, type NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { icon } from '../../icons.gen';
import type { StoatData } from '../09-actions/model';

declare module '@weasel-js/routing' {
  interface DepSchema {
    /** The color Stoat paints with, as `#rrggbb`: app state, published by `useDepSource`. */
    'stoat.color'?: string;
  }
}

// An augmentation that stops merging still compiles; this line fails when the key is missing.
const _merged: DepName = 'stoat.color';
void _merged;
// --8<-- [end:declare-dep]

// --8<-- [start:painted-scene]
/** The `scene` dep erases the scene's types; an action that knows its app's data casts it back. */
type PaintedScene = Scene<StoatData, string, unknown>;
// --8<-- [end:painted-scene]

// --8<-- [start:boxes-in]
/** The unlocked boxes among `ids`: what Paint fills. */
function boxesIn(scene: PaintedScene, ids: readonly NodeId[]): NodeId[] {
  return ids.filter((id) => scene.get(id)?.data.role === 'box' && !scene.isLocked(id));
}

/** Fills the boxes among the operands with the app's current color, as one undo entry. It holds no state of its
 *  own: the scene, the operands, and the color are all deps, read fresh on each run. */
// --8<-- [start:paint-action]
export const paintAction = defineAction({
  id: 'stoat.paint',
  label: 'Paint',
  icon: icon('ui:droplet'),
  requires: ['scene', 'operands', 'stoat.color'],
  // --8<-- [end:paint-action]
  enabled: (deps) => {
    const scene = deps?.scene as PaintedScene | undefined;
    const ids = deps?.operands?.get() ?? [];
    if (!scene || ids.length === 0) return ActionDisabledReason.SelectionRequired;
    return boxesIn(scene, ids).length > 0 || ActionDisabledReason.NotApplicable;
  },
  invoker: {
    timing: 'immediate',
    // --8<-- [start:paint-run]
    run: (deps) => {
      const scene = deps.scene as PaintedScene | undefined;
      const color = deps['stoat.color'];
      if (!scene || !deps.operands || !color) return;
      const changes = boxesIn(scene, deps.operands.get()).flatMap((id) => {
        const data = scene.get(id)!.data;
        return data.role === 'box' ? [ops.setData({ id, from: data, to: { ...data, fill: { paint: { color } } } })] : [];
      });
      if (changes.length === 0) return;
      scene.applyBatch(changes, 'Paint', defaultCommitAdapter(scene));
    },
    // --8<-- [end:paint-run]
  },
});
// --8<-- [end:boxes-in]

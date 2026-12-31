/** Duplicating a group whose children are not stored in its frame moves the children, as dragging it does. */
import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { makeBooleanGroup } from '../pathfinder/booleanGroupAction';
import { duplicateSelection } from './duplicate';

const box = (x: number, y: number): RectPose => ({ x, y, width: 4, height: 10 });

describe('duplicateSelection where the group is not its children’s frame', () => {
  it('offsets the children of a boolean group', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const parts = [box(0, 0), box(6, 0)].map((pose) => scene.add({ kind: 'mark', layer: 'main', data: {}, pose }));
    let selected: string[] = [makeBooleanGroup(scene as never, parts)!];
    const operands = { get: () => selected, set: (next: string[]) => { selected = next; } };
    const [copy] = duplicateSelection({ scene, operands } as never, 12, 5)!;
    const poses = scene.childrenOf(copy as NodeId).map((id) => scene.get(id)!.pose);
    expect(poses).toMatchObject([{ x: 12, y: 5 }, { x: 18, y: 5 }]);
  });
});

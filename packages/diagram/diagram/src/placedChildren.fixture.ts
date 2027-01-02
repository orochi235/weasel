import type { RectPose, Scene } from '@weasel-js/core';

type BoxScene = Scene<unknown, 'main', RectPose>;

/** A shape `k` standing where its first child does: at `first` until that child is removed, moved out, or put
 *  second, then at `second`. The children draw nothing the diagram passes read, so only `k` is ever in the way. */
export const placedByFirstChild = (first: RectPose, second: RectPose) => [
  {
    id: 'k' as never, kind: 'group' as const, layer: 'main' as const, pose: first, data: { diagram: {} },
    dependsOn: 'children' as const,
    derivePose: (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]) => deps[0]?.pose ?? null,
  },
  { id: 'first' as never, kind: 'mark' as const, layer: 'main' as const, pose: first, data: {}, parent: 'k' as never },
  { id: 'second' as never, kind: 'mark' as const, layer: 'main' as const, pose: second, data: {}, parent: 'k' as never },
];

/** The edits that put `second` first, by name. */
export const CHILD_EDITS: readonly (readonly [string, (scene: BoxScene) => void])[] = [
  ['reordered', (scene) => scene.reorder('first' as never, 1)],
  ['removed', (scene) => scene.remove('first' as never)],
  ['moved out', (scene) => scene.move('first' as never, null)],
];

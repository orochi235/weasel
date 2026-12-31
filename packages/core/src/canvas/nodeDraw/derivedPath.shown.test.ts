import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, boundsOfPath, type Path } from '@weasel-js/geom';
import { documentOf } from '../../core/scene/saving/documentOf';
import { nodeAsShown } from '../../core/scene/nodeState/nodeAsShown';
import { createScene } from '../../core/scene/scene';
import type { RectPose } from '../../core/scene/types';
import { drawnBoundsScene, sceneDerivedPathOf } from './derivedPath';

type Data = { gap: number };
const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

/** A node drawn its data's `gap` past its dependency at 100: stored as 1, previewed as 50. */
function previewed() {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const dep = scene.add({ kind: 'mark', layer: 'main', pose: box(100), data: { gap: 0 } });
  const id = scene.add({
    kind: 'mark', layer: 'main', pose: box(0), data: { gap: 1 }, dependsOn: [dep],
    derivePath: (node, [d]): Path => {
      const x = d!.pose.x + (node.data as Data).gap;
      return { kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L]), coords: new Float32Array([x, 0, x + 1, 1]), fillRule: 'nonzero' };
    },
  });
  scene.overrides.set(id, { data: () => ({ gap: 50 }) });
  const stored = scene.get(id)!;
  return { scene, id, stored, shown: nodeAsShown(scene.overrides, stored) };
}

const leftOf = (path: Path | null): number => boundsOfPath(path!).x;

describe('a derived path while its node previews data', () => {
  it('is the shown one, whether handed the stored node or the shown one', () => {
    const { scene, id, stored, shown } = previewed();
    const pathOf = sceneDerivedPathOf(scene);
    expect(leftOf(pathOf(shown))).toBe(150);
    expect(leftOf(pathOf(stored))).toBe(150);
    expect(leftOf(drawnBoundsScene(scene).derivedPathOf!(id, stored.pose) as Path | null)).toBe(150);
  });

  it('is the stored one in the document reading, whichever it is handed', () => {
    const { scene, stored, shown } = previewed();
    const pathOf = sceneDerivedPathOf(documentOf(scene));
    expect(leftOf(pathOf(stored))).toBe(101);
    expect(leftOf(pathOf(shown))).toBe(101);
  });
});

import { expect, it } from 'vitest';
import { boxWithColor } from './edits';
import { ID, createFirstScene } from './document';

it("recolors a box's fill and keeps the opacity it had", () => {
  const scene = createFirstScene();
  const data = scene.get(ID.start)!.data as { fill: object };
  scene.batch('Fade', () => scene.update(ID.start, { data: { ...data, fill: { paint: { color: '#9ecae1', opacity: 0.5 } } } as never }));
  expect(boxWithColor(scene, ID.start, '#ffeda0')).toMatchObject({ fill: { paint: { color: '#ffeda0', opacity: 0.5 } } });
});

it('gives an opaque fill the new color alone', () => {
  const scene = createFirstScene();
  expect((boxWithColor(scene, ID.start, '#ffeda0') as { fill: unknown }).fill).toEqual({ paint: { color: '#ffeda0' } });
});
